#!/usr/bin/env python3
"""Post new dlonem.com news to Discord. Run by .github/workflows/discord-news.yml on GitHub's servers after every push
that changes news/feed.xml (22 Dec 2026).

Who gets what
  den           every post; mod releases ping Mod Updates, app releases ping App Updates
  supernatural  posts about Supernatural, and the AGOT compatibility patch; releases ping Mod Updates
  long-night    posts about The Long Night & Azor Ahai, and the AGOT compatibility patch; releases ping Mod Updates
  (people pick those roles themselves, under Channels & Roles)

Where the text comes from: news/feed.xml (headline and text) and news/latest.json (which page a post is about, and what it
is about). Both are written by claude-tools/build_news.py from news_data.py, so publishing news is the same as before.

What counts as new: a post whose headline was not in the feed before the push. Addresses alone cannot decide it:
  - a second post for the same product on the same day takes over the plain address, and the older post gets a longer one;
  - on the first post of a new year, every older post moves from /news/ to /news/<year>/.
  A corrected headline keeps its address, so it is not posted again. Nothing older than 14 days is ever posted (deleting a
  post lets an old one back into the 30-post feed), and more than 5 at once stops the run, because that means the feed
  was rebuilt, not that five things happened.

Before posting it asks Discord which server the webhook belongs to, and stops if that is not the server it should be, so
a webhook pasted into the wrong secret cannot post in the wrong place. It also waits until dlonem.com serves the new feed.

Secrets (repo Settings > Secrets and variables > Actions): DISCORD_WEBHOOK_DEN, DISCORD_WEBHOOK_SUPERNATURAL,
DISCORD_WEBHOOK_LONG_NIGHT. A missing one skips that server. The address is a password: this script never prints it.

By hand (Actions tab > Discord news > Run workflow): "check" tests the three webhooks without posting anything; "latest"
posts the newest matching item now.

Usage: WEBHOOK=... BEFORE=<sha> [WHAT=check|latest] python .github/discord_news.py den|supernatural|long-night
"""
import datetime, email.utils, json, os, pathlib, re, subprocess, sys, time, urllib.error, urllib.request
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://dlonem.com"
UA = "DlonemNews (https://dlonem.com, 1.0)"
MAX_AGE_DAYS = 14
MAX_POSTS = 5

# "ping": which kind of release pings which role. People pick these roles themselves under Channels & Roles, so nobody
# is pinged who did not ask. Posts about the studio or the site ping nobody.
SERVERS = {
    "den":          {"name": "Dlonem's Den", "guild": "560235552117620740", "about": None,
                     "ping": {"mod": "1542340513976418404", "app": "1542340423488376892"}},   # Mod Updates, App Updates
    "supernatural": {"name": "Supernatural", "guild": "1026221181046624346", "about": {"spn", "patch"},
                     "ping": {"mod": "1584985195453481100"}},   # Mod Updates
    "long-night":   {"name": "The Long Night", "guild": "1538252159039316021", "about": {"tln", "patch"},
                     "ping": {"mod": "1539091384882040983"}},   # Mod Updates
}

# headline prefix: (key, page, icon, colour, kind). Same names as PRODUCTS in claude-tools/news_data.py.
PRODUCTS = {
    "The Long Night & Azor Ahai": ("tln", "/mods/the-long-night/", "long-night.png", 0x6FA8DC, "mod"),
    "Supernatural":               ("spn", "/mods/supernatural/", "spn.png", 0xA3202C, "mod"),
    "Compatibility Patch":        ("patch", "/mods/", "spn.png", 0xA3202C, "mod"),
    "THC Break Buddy":            ("thc", "/apps/thc-break-buddy/", "thc.png", 0x10B981, "app"),
    "Caffeine Break Buddy":       ("caffeine", "/apps/caffeine-break-buddy/", "caffeine.png", 0xD97706, "app"),
    "Nicotine Break Buddy":       ("nicotine", "/apps/nicotine-break-buddy/", "nicotine.png", 0x38BDF8, "app"),
    "Tiny Dragon Hoard":          ("tdh", "/apps/tiny-dragon-hoard/", "dragon.png", 0xF59E0B, "app"),
    "The Gray Company":           ("grey", "/community/the-gray-company/", "grey.png", 0x94A3B8, None),
    "Dlonem":                     ("site", "/about/", "dlonem.png", 0x6D5DF6, None),
}


# ---- reading the feed ----

def parse_feed(xml):
    """The posts in a feed, newest first: title, text, address, the part of the address that names the post, date."""
    out = []
    for it in ET.fromstring(xml.encode("utf-8")).iter("item"):
        get = lambda tag: (it.findtext(tag) or "").strip()
        guid = get("guid")
        out.append({"title": get("title"), "body": get("description"), "url": guid, "frag": guid.partition("#")[2],
                    "date": email.utils.parsedate_to_datetime(get("pubDate"))})
    return out


def new_posts(old, new, now):
    """The posts that were not there before the push, oldest first."""
    was = {p["frag"]: p["title"] for p in old}
    old_titles = set(was.values())
    at = {p["title"]: p["frag"] for p in new}
    out = []
    for p in new:
        if p["title"] in old_titles or (now - p["date"]).days > MAX_AGE_DAYS:
            continue
        before = was.get(p["frag"])
        if before is not None and at.get(before, p["frag"]) == p["frag"]:
            continue      # same address and the old headline is gone: a corrected headline, not a new post
        out.append(p)
    return out[::-1]


def product_of(title):
    for name in sorted(PRODUCTS, key=len, reverse=True):
        if title.startswith(name + ":") or title.startswith(name + " "):
            return PRODUCTS[name]
    return PRODUCTS["Dlonem"]


def with_details(post, latest):
    """Adds what the post is about and which page to link, from news/latest.json when the post is in it."""
    key, page, icon, colour, kind = product_of(post["title"])
    post = dict(post, key=key, page=page, icon=icon, colour=colour, kind=kind, about={key}, link=post["url"])
    for e in latest.get("posts", []):
        if f'{e["p"]}{" " + e["v"] if e["v"] else ""}: {e["t"]}' == post["title"]:
            post["about"] = {key} | set(e.get("i", []))
            if e["u"].startswith("/"):
                post["link"] = SITE + e["u"]
            break
    return post


def for_server(post, server):
    about = SERVERS[server]["about"]
    return about is None or bool(about & post["about"])


# ---- writing the message ----

def tagged(url, server):
    """The same address with a note of where the click came from, so Google Analytics shows it as Discord."""
    base, _, frag = url.partition("#")
    base += ("&" if "?" in base else "?") + f"utm_source=discord&utm_medium=social&utm_campaign=news&utm_content={server}"
    return base + ("#" + frag if frag else "")


def shorten(text, limit=350):
    """Whole sentences up to the limit."""
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= limit:
        return text
    cut = text[:limit + 1]
    end = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    return cut[:end + 1] if end > 80 else cut[:cut.rfind(" ")].rstrip(",;:") + "\u2026"


def share_card(post, root=ROOT):
    """The share picture of the page the post is about, or None when that page only has the general Dlonem card."""
    for url in (post["link"], SITE + post["page"]):
        path = url.replace(SITE, "").partition("#")[0].partition("?")[0]
        f = root / path.strip("/") / "index.html"
        if path.startswith("/news/") or not f.is_file():
            continue
        m = re.search(r'<meta property="og:image" content="([^"]+)"', f.read_text(encoding="utf-8"))
        if m and not m.group(1).endswith("/og-card.jpg"):
            return m.group(1)
    return None


def message(post, server, root=ROOT):
    text = "" if post["body"] == post["title"].partition(": ")[2] else shorten(post["body"])
    title = re.sub(r"^Dlonem: ", "", post["title"])      # the poster is already called Dlonem News
    embed = {"title": title[:256], "url": tagged(post["link"], server), "color": post["colour"],
             "footer": {"text": "dlonem.com/news"}}
    if text:
        embed["description"] = text
    card = share_card(post, root)
    if card:
        embed["image"] = {"url": card}
    else:
        embed["thumbnail"] = {"url": f'{SITE}/assets/icons/news/{post["icon"]}'}
    msg = {"username": "Dlonem News", "avatar_url": f"{SITE}/assets/icons/news/den.png", "embeds": [embed],
           "allowed_mentions": {"parse": []}}
    role = SERVERS[server]["ping"].get(post["kind"])
    if role:
        msg["content"] = f"<@&{role}>"
        msg["allowed_mentions"] = {"parse": [], "roles": [role]}
    return msg


# ---- the network ----

def web(url, data=None, timeout=30):
    """(status, body). A connection problem is status 0, without the address in the text."""
    headers = {"User-Agent": UA}
    if data is not None:
        headers["Content-Type"] = "application/json"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=timeout) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")
    except Exception as e:
        return 0, type(e).__name__


def patient(call, sleep, tries=5):
    """Repeats a request that Discord asked us to slow down on (429) or could not take just now (5xx)."""
    for n in range(tries):
        status, body = call()
        if status != 429 and status < 500 or n == tries - 1:
            return status, body
        wait = 2 ** (n + 1)
        try:
            wait = float(json.loads(body).get("retry_after", wait))
        except Exception:
            pass
        sleep(min(max(wait, 1), 60))


def webhook_problem(hook, server, get, sleep):
    """None when the webhook works and belongs to the right server, otherwise what is wrong, in plain words."""
    want = SERVERS[server]
    if not re.fullmatch(r"https://(?:(?:ptb|canary)\.)?discord(?:app)?\.com/api/(?:v\d+/)?webhooks/\d+/[\w-]+", hook):
        return "the secret is not a Discord webhook address (it should start with https://discord.com/api/webhooks/)"
    status, body = patient(lambda: get(hook), sleep)
    if status in (401, 403, 404):
        return f"Discord does not know this webhook any more ({status}). Copy its address again from Server Settings > Integrations"
    if status != 200:
        return f"Discord could not be asked about the webhook (answer {status}). Re-run this job later"
    if str(json.loads(body).get("guild_id")) != want["guild"]:
        return f'this webhook belongs to another server, not {want["name"]}. Two secrets are probably swapped'
    return None


def wait_live(posts, get, sleep, tries=30, pause=20):
    """True once dlonem.com serves a feed that has these posts (up to 10 minutes)."""
    for n in range(tries):
        status, body = get(f"{SITE}/news/feed.xml?t={int(time.time())}")
        if status == 200:
            try:
                if {p["title"] for p in posts} <= {p["title"] for p in parse_feed(body)}:
                    return True
            except ET.ParseError:
                pass
        if n < tries - 1:
            sleep(pause)
    return False


def old_feed(before, git=subprocess.run):
    """news/feed.xml as it was before the push, or None when there is no earlier version to compare with."""
    if not re.fullmatch(r"[0-9a-f]{7,64}", before or "") or set(before) == {"0"}:
        return None
    r = git(["git", "show", f"{before}:news/feed.xml"], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    return r.stdout if r.returncode == 0 else None


# ---- the run ----

def main(server, hook, before="", what="", get=web, git=subprocess.run, sleep=time.sleep, now=None, root=ROOT, out=print):
    now = now or datetime.datetime.now(datetime.timezone.utc)
    name = SERVERS[server]["name"]
    hook = (hook or "").strip()
    if not hook:
        out(f"::notice::No webhook set for {name}, so nothing goes there.")
        return 0
    if what == "check":
        bad = webhook_problem(hook, server, get, sleep)
        out(f"::error::{name}: {bad}." if bad else f"{name}: the webhook works and belongs to the right server. Nothing was posted.")
        return 1 if bad else 0

    feed = parse_feed((root / "news" / "feed.xml").read_text(encoding="utf-8"))
    latest = json.loads((root / "news" / "latest.json").read_text(encoding="utf-8"))
    if what == "latest":
        posts = [p for p in (with_details(p, latest) for p in feed) if for_server(p, server)][:1]
    else:
        old = old_feed(before, git)
        if old is None:
            out("::warning::No earlier version of the feed to compare with, so nothing was posted.")
            return 0
        fresh = new_posts(parse_feed(old), feed, now)
        if len(fresh) > MAX_POSTS:
            out(f"::error::{len(fresh)} posts look new at once, which means the feed was rebuilt. Nothing was posted.")
            return 1
        posts = [p for p in (with_details(p, latest) for p in fresh) if for_server(p, server)]
    if not posts:
        out(f"No new posts for {name}.")
        return 0

    bad = webhook_problem(hook, server, get, sleep)
    if bad:
        out(f"::error::{name}: {bad}. Nothing was posted.")
        return 1
    if not wait_live(posts, get, sleep):
        out(f"::error::dlonem.com did not show the new post within 10 minutes, so nothing was posted. Re-run this job once it does.")
        return 1
    for n, p in enumerate(posts):
        body = json.dumps(message(p, server, root)).encode("utf-8")
        status, text = patient(lambda: get(hook + "?wait=true", body), sleep)
        if status not in (200, 204):
            try:
                why = str(json.loads(text).get("message", ""))[:120]
            except Exception:
                why = "no connection" if status == 0 else ""
            out(f'::error::{name}: Discord answered {status} {why} for "{p["title"]}". Look in the channel before re-running this job.')
            return 1
        out(f'{name}: posted "{p["title"]}".')
        if n < len(posts) - 1:
            sleep(2)
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in SERVERS:
        sys.exit("Usage: discord_news.py " + "|".join(SERVERS))
    sys.exit(main(sys.argv[1], os.environ.get("WEBHOOK"), os.environ.get("BEFORE", ""), os.environ.get("WHAT", "")))
