#!/usr/bin/env python3
"""Tell IndexNow which dlonem.com pages a push changed. IndexNow passes it to Bing, and through Bing to Yahoo and
DuckDuckGo, and to the other IndexNow search engines. Google does not use IndexNow.

Run by .github/workflows/indexnow.yml on GitHub's servers after every push that changes sitemap.xml.

Why here and not in the feed.dlonem.com Worker (18 Dec 2026): the Worker's request was refused with 429 every hour
from Cloudflare's servers, while the same site and key sent from a home connection was accepted (202). This sends only
what changed, once, right after it changed, which is what IndexNow asks for.

What it sends: every address whose <lastmod> changed, every new address, and every removed address (so the search
engines drop it), compared with sitemap.xml in the commit before the push. A run started by hand from the Actions tab
has no "before", so it sends every address once. Before sending, it waits until dlonem.com serves the new sitemap
(GitHub Pages takes a minute or two), so the search engines do not fetch the old pages.

Answers: 200 or 202 means accepted. 429 or a server error gets a warning in the run, not a failure: it is the search
engines' queue, and the next push tries again. Anything else (a wrong key, an address not on the site) fails the run,
because that one is ours to fix.

Usage: python .github/indexnow.py [BEFORE_SHA]
"""
import json, os, pathlib, re, subprocess, sys, time, urllib.error, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://dlonem.com"
ENDPOINT = "https://api.indexnow.org/indexnow"
UA = "dlonem.com IndexNow (+https://dlonem.com/)"


def parse(xml):
    """{address: lastmod} for every dlonem.com address in a sitemap."""
    out = {}
    for block in re.findall(r"<url>(.*?)</url>", xml or "", re.S):
        loc = re.search(r"<loc>\s*([^<\s]+)\s*</loc>", block)
        mod = re.search(r"<lastmod>\s*([^<\s]+)\s*</lastmod>", block)
        if loc and loc.group(1).startswith(SITE + "/"):
            out[loc.group(1)] = mod.group(1) if mod else ""
    return out


def key(root=ROOT):
    """The IndexNow key: the one .txt file at the site root whose name is its own content (32 hex characters)."""
    keys = [p.stem for p in root.glob("*.txt")
            if re.fullmatch(r"[0-9a-f]{32}", p.stem) and p.read_text(encoding="utf-8").strip() == p.stem]
    if len(keys) != 1:
        raise SystemExit(f"::error::expected one IndexNow key file at the site root, found {len(keys)}")
    return keys[0]


def old_sitemap(before, git=subprocess.run):
    """sitemap.xml as it was before the push, or None when there is no earlier commit to compare with."""
    if not before or set(before) == {"0"}:
        return None
    r = git(["git", "show", f"{before}:sitemap.xml"], cwd=ROOT, capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else None


def changed(old, new):
    """Addresses to send: new or changed lastmod, plus removed ones. Everything when there is nothing to compare with."""
    if old is None:
        return sorted(new)
    return sorted([u for u in new if old.get(u) != new[u]] + [u for u in old if u not in new])


def fetch(url, data=None, timeout=20):
    headers = {"User-Agent": UA}
    if data is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
    req = urllib.request.Request(url, data=data, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")


def wait_live(new, get=fetch, sleep=time.sleep, tries=30, pause=20):
    """True once dlonem.com serves a sitemap with the same addresses and dates as the pushed one (up to 10 minutes)."""
    for _ in range(tries):
        try:
            status, body = get(f"{SITE}/sitemap.xml?t={int(time.time())}")
            if status == 200 and parse(body) == new:
                return True
        except Exception:
            pass
        sleep(pause)
    return False


def summary(lines):
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a", encoding="utf-8") as f:
            f.write("\n".join(lines) + "\n")


def main(argv, get=fetch, git=subprocess.run, sleep=time.sleep, out=print):
    before = argv[1] if len(argv) > 1 else ""
    new = parse((ROOT / "sitemap.xml").read_text(encoding="utf-8"))
    old_xml = old_sitemap(before, git)
    urls = changed(parse(old_xml) if old_xml is not None else None, new)
    if not urls:
        out("No address changed in sitemap.xml; nothing to send.")
        summary(["IndexNow: nothing changed in sitemap.xml."])
        return 0
    k = key()
    if not wait_live(new, get=get, sleep=sleep):
        out("::warning::dlonem.com still served the old sitemap after 10 minutes; sending anyway.")
    body = json.dumps({"host": "dlonem.com", "key": k, "keyLocation": f"{SITE}/{k}.txt", "urlList": urls[:10000]}).encode("utf-8")
    status, text = get(ENDPOINT, data=body)
    summary([f"IndexNow answered **{status}** for {len(urls)} address(es):", ""] + [f"- {u}" for u in urls[:200]])
    if status in (200, 202):
        out(f"IndexNow accepted {len(urls)} address(es) ({status}).")
        return 0
    if status == 429 or status >= 500:
        out(f"::warning::IndexNow answered {status} (busy or refusing for now); the next push will try again.")
        return 0
    out(f"::error::IndexNow answered {status}: {text[:200]}")
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
