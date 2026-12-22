/* Dlonem — the live parts of the site. Loaded on every page by site.js.
   Everything this touches is already written into the page, so a page works
   and reads true with no JavaScript, an ad blocker, or the Worker down. This
   only swaps in fresher values:

   <b data-live="spn.subs" data-fmt="h">11,600+</b>
       Steam/YouTube numbers from feed.dlonem.com/stats (a Cloudflare Worker
       that reads Steam's public API and the YouTube Data API).
       data-fmt:  h = rounded DOWN to the hundred, with "+"   (11,652 -> 11,600+)
                  x = exact                                  (1,579)
                  k = rounded DOWN to the thousand, as K     (427,856 -> 427K)
                  m = rounded DOWN to a tenth of a million   (6,409,403 -> 6.4M+)
       Rounding only ever goes down, so a figure stays true as it grows.
   <span data-live-date="spn.updated">4 October 2026</span>
       When the Workshop item was last updated (Steam), as a date.

   <p data-discord="hvZGMeJhB7" hidden></p>
       "191 online · 1,054 members", from Discord's public invite information
       (the figures Discord shows on the invite). data-suffix adds words after.
   <b data-discord-total>1,700+</b>
       All five servers added up.
   <img data-discord-icon="hvZGMeJhB7" data-size="256">
       The server's CURRENT icon, so changing it in Discord changes the site.
       The nav menus use this too.
       The Game Center is the exception: its icon follows the calendar below
       (tgcCostume), because Discord cannot change an icon by date.
   <img data-tgc-icon>
       The Game Center's icon by the calendar, with nothing asked of Discord.

   <div data-yt-live hidden></div>
       While the channel is live: the stream itself, playable on the page, with
       its title and description. Otherwise the next scheduled stream, in the
       visitor's own time zone. From feed.dlonem.com/live.
   While live, every page also gets a red dot on the logo, linking to it.

   <div class="modlog" data-modlog="spn"> / <span data-modver="spn">
       The mod's newest Steam change note and version (feed.dlonem.com/modlog).
   <div data-wf-news hidden>
       The newest WoW Forever headlines from Wowhead (feed.dlonem.com/forever).
   <div class="ck3-news" data-ck3-news> / <b data-ck3-version>
       Crusader Kings III's newest updates and current version, from Paradox's
       own Steam announcements (feed.dlonem.com/ck3news).
   <span data-agot-note> / <img data-ws-icon="2856525601">
       The CK3 version A Game of Thrones is built for against the current one,
       and a mod's current Workshop picture (feed.dlonem.com/workshop).
   <div data-shorts-for="hunter" hidden>
       The channel's newest WoW Forever Shorts that name that class.
   <span data-countdown="2026-11-04">
       "in 26 days" / "tomorrow" / "today" / "out now".

   Every value is written with textContent; links are built only from an
   11-character YouTube id or Discord's numeric ids; nothing is sent with
   cookies. */
(function () {
  'use strict';
  if (!window.fetch || !document.querySelector || window.__dlonemLive) return;
  window.__dlonemLive = true;

  var FEED = 'https://feed.dlonem.com/';
  var SERVERS = ['T6ZpuQBgWH', 'hvZGMeJhB7', 'StACe9hVtT', 'PTJzPQbqG7', 'Efvd2B97xx'];
  var YTID = /^[A-Za-z0-9_-]{11}$/;
  var TZ = 'America/New_York';   /* the studio's dates, same as the news feed */

  function getJSON(url, ms) {
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 6000);
    return fetch(url, { signal: ctl ? ctl.signal : undefined, credentials: 'omit' })
      .then(function (r) { clearTimeout(t); return r.ok ? r.json() : null; })
      .catch(function () { clearTimeout(t); return null; });
  }
  function all(sel) { return [].slice.call(document.querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function isCount(n) { return typeof n === 'number' && isFinite(n) && n >= 0 && n < 1e10 && Math.floor(n) === n; }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmt(n, how) {
    if (how === 'x') return commas(n);
    if (how === 'k') return commas(Math.floor(n / 1000)) + 'K';
    if (how === 'm') return (Math.floor(n / 1e5) / 10).toFixed(1) + 'M+';
    return commas(Math.floor(n / 100) * 100) + '+';
  }
  /* what the page already says, as a number: "11,600+" 11600, "427K" 427000, "6.4M+" 6400000 */
  function shown(s) {
    var m = String(s).replace(/,/g, '').match(/([\d.]+)\s*([KM])?/);
    if (!m) return null;
    var v = parseFloat(m[1]);
    return m[2] === 'K' ? v * 1e3 : m[2] === 'M' ? v * 1e6 : v;
  }
  /* A live value replaces the written one only if it is a real count and not
     wildly below it: a glitch that reports 0 or a tiny number never shows. */
  function put(e, n) {
    if (!isCount(n) || n < 1) return;
    var was = shown(e.textContent);
    if (was && n < was * 0.5) return;
    var text = fmt(n, e.getAttribute('data-fmt') || 'h');
    if (text !== e.textContent) e.textContent = text;
  }
  /* "4 October 2026" -> its time, without relying on the browser's date parser
     (Safari does not read that form) */
  var MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
             'september', 'october', 'november', 'december'];
  function written(s) {
    var m = String(s).trim().toLowerCase().match(/^(\d{1,2}) ([a-z]+) (\d{4})$/);
    var mo = m ? MON.indexOf(m[2]) : -1;
    return mo < 0 ? NaN : Date.UTC(+m[3], mo, +m[1], 12);
  }
  function day(d) {
    try {
      return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }).format(d);
    } catch (e) { return null; }
  }
  /* when the Worker read its answer (never a time in the future), and that time as "7:52 PM Eastern" */
  var COUNT_FRESH = 2 * 3600e3;   /* a player count older than this is not shown */
  function readAt(d) {
    var t = d && typeof d.fetched === 'string' ? Date.parse(d.fetched) : NaN;
    return isFinite(t) && t <= Date.now() + 3e5 ? t : NaN;
  }
  function clock(t) {
    try {
      return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).format(new Date(t)) + ' Eastern';
    } catch (e) { return null; }
  }

  /* ---------------------------------------------------------------- numbers */
  var nums = all('[data-live]'), dates = all('[data-live-date]');
  if (nums.length || dates.length) {
    getJSON(FEED + 'stats').then(function (d) {
      if (!d || !d.ok) return;
      var s = d.steam || {}, y = d.youtube || {};
      var both = function (k) {
        var a = s.spn && s.spn[k], b = s.tln && s.tln[k];
        return isCount(a) && isCount(b) ? a + b : null;
      };
      var V = {
        'spn.subs': s.spn && s.spn.subs, 'spn.visitors': s.spn && s.spn.visitors, 'spn.favs': s.spn && s.spn.favs,
        'tln.subs': s.tln && s.tln.subs, 'tln.visitors': s.tln && s.tln.visitors, 'tln.favs': s.tln && s.tln.favs,
        'patch.subs': s.patch && s.patch.subs,
        'mods.subs': both('subs'), 'mods.visitors': both('visitors'), 'mods.favs': both('favs'),
        'yt.subs': y.subs, 'yt.views': y.views, 'yt.videos': y.videos,
        'yt.top': y.top && y.top.views, 'yt.showcase': y.showcase && y.showcase.views
      };
      nums.forEach(function (e) {
        var k = e.getAttribute('data-live');
        if (Object.prototype.hasOwnProperty.call(V, k)) put(e, V[k]);
      });
      var D = { 'spn.updated': s.spn && s.spn.updated, 'tln.updated': s.tln && s.tln.updated,
                'patch.updated': s.patch && s.patch.updated };
      dates.forEach(function (e) {
        var t = D[e.getAttribute('data-live-date')];
        if (!isCount(t)) return;
        var when = new Date(t * 1000);
        var was = written(e.textContent);
        /* only ever moves forward, and never into the future */
        if (when.getTime() > Date.now() + 864e5) return;
        if (isFinite(was) && when.getTime() < was - 2 * 864e5) return;
        var text = day(when);
        if (text && text !== e.textContent) e.textContent = text;
      });
    });
  }

  /* ---------------------------------------------------------------- Discord */
  var dc = all('[data-discord]'), tot = all('[data-discord-total]');
  var icons = all('img[data-discord-icon]').filter(function (i) { return !(i.closest && i.closest('.nav-menu')); });
  var needsCounts = dc.length || tot.length;
  var discordP = null;
  /* feed.dlonem.com/discord asks Discord once every ten minutes for everyone.
     If it cannot, a page that shows counts asks Discord itself. */
  function discord() {
    if (discordP) return discordP;
    discordP = getJSON(FEED + 'discord').then(function (d) {
      /* Discord often answers the Worker for only some servers (it limits how
         fast Cloudflare's shared servers can ask), so any server missing from
         the Worker's answer is asked for directly - but only on a page that
         shows server cards or counts; a page with just the nav menu keeps the
         Worker's answer and its own icons for the rest. */
      var have = (d && d.ok && d.servers) ? d.servers : {};
      var missing = SERVERS.filter(function (c) { return !have[c]; });
      if (!missing.length || !(needsCounts || icons.length)) return have;
      return Promise.all(missing.map(function (c) {
        return getJSON('https://discord.com/api/v9/invites/' + c + '?with_counts=true', 5000).then(function (x) {
          if (!x || !x.guild) return null;
          var m = x.approximate_member_count, o = x.approximate_presence_count;
          if (!isCount(m) || m < 1) return null;
          return [c, { id: String(x.guild.id || ''), icon: x.guild.icon || null, members: m,
                       online: isCount(o) && o <= m ? o : null }];
        });
      })).then(function (rows) {
        rows.forEach(function (r) { if (r) have[r[0]] = r[1]; });
        return have;
      });
    });
    return discordP;
  }
  function iconURL(s, size) {
    if (!s || !/^\d{5,25}$/.test(s.id || '') || !/^(a_)?[0-9a-f]{32}$/.test(s.icon || '')) return null;
    return 'https://cdn.discordapp.com/icons/' + s.id + '/' + s.icon +
      (s.icon.indexOf('a_') === 0 ? '.gif' : '.png') + '?size=' + size;
  }
  function applyIcons(by, list) {
    list.forEach(function (img) {
      if (img.getAttribute('data-discord-icon') === TGC) return;   /* the calendar dresses this one */
      var s = by[img.getAttribute('data-discord-icon')];
      var size = parseInt(img.getAttribute('data-size'), 10) || 128;
      var url = iconURL(s, size);
      if (!url || img.getAttribute('data-live-src') === url) return;
      var probe = new Image();
      probe.onload = function () {
        img.setAttribute('data-live-src', url);
        if (img.hasAttribute('data-src')) img.setAttribute('data-src', url);   /* a menu not opened yet */
        else img.src = url;
        img.removeAttribute('srcset');
        var alt = img.getAttribute('data-alt-live');
        if (alt != null) img.alt = alt;
      };
      probe.src = url;
    });
  }

  /* ------------------------------------------- The Game Center's costumes
     Which holiday icon is up on a given day, in the visitor's own time zone.
     [picture, the holiday, days before, days after]; the first match wins, so
     April Fools' takes its three days even when Easter's fortnight overlaps.
     The rest of the year it is the plain controller already in the page.
     To look at another day: dlonem.com/tgc/?day=2027-10-31 */
  var TGC = 'hvZGMeJhB7', DAY = 864e5;
  function easter(y) {   /* the Gregorian calendar's own rule (Meeus/Jones/Butcher) */
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, g = Math.floor((8 * b + 13) / 25);
    var h = (19 * a + b - (b >> 2) - g + 15) % 30;
    var l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - c % 4) % 7;
    var k = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * k + 114;
    return Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1);
  }
  function thanksgiving(y) {   /* the fourth Thursday of November */
    return Date.UTC(y, 10, 22 + (11 - new Date(Date.UTC(y, 10, 1)).getUTCDay()) % 7);
  }
  function tgcCostume(y, m, d) {
    var today = Date.UTC(y, m - 1, d), on = '';
    [['april-fools', Date.UTC(y, 3, 1), 1, 1],
     ['valentines', Date.UTC(y, 1, 14), 7, 7],
     ['easter', easter(y), 7, 7],
     ['fourth-of-july', Date.UTC(y, 6, 4), 4, 4],
     ['halloween', Date.UTC(y, 9, 31), 14, 2],
     ['thanksgiving', thanksgiving(y), 14, 2],
     ['christmas', Date.UTC(y, 11, 25), 20, 3],
     ['new-year', Date.UTC(y, 0, 1), 3, 6],          /* up to 7 January */
     ['new-year', Date.UTC(y + 1, 0, 1), 3, 6]       /* from 29 December, when Christmas comes down */
    ].forEach(function (c) {
      if (!on && today >= c[1] - c[2] * DAY && today <= c[1] + c[3] * DAY) on = c[0];
    });
    return on;
  }
  (function () {
    var q = /[?&]day=(\d{4})-(\d\d)-(\d\d)/.exec(location.search), now = new Date();
    var on = q ? tgcCostume(+q[1], +q[2], +q[3]) : tgcCostume(now.getFullYear(), now.getMonth() + 1, now.getDate());
    if (!on) return;
    var url = '/assets/img/tgc/' + on + '.webp';
    all('img[data-discord-icon="' + TGC + '"], img[data-tgc-icon]').forEach(function (img) {
      if (img.hasAttribute('data-src')) { img.setAttribute('data-src', url); return; }   /* a menu not opened yet */
      var probe = new Image();
      probe.onload = function () { img.src = url; };
      probe.src = url;
    });
    all('[data-tgc-costume="' + on + '"]').forEach(function (li) {
      li.classList.add('on');
      li.appendChild(el('b', null, 'Up right now'));
    });
  })();
  function applyCounts(by) {
    dc.forEach(function (p) {
      var r = by[p.getAttribute('data-discord')];
      if (!r || !isCount(r.members) || r.members < 1) return;
      p.textContent = '';
      if (isCount(r.online) && r.online > 0) {
        p.appendChild(el('i', 'dc-dot'));
        p.appendChild(el('b', null, commas(r.online) + ' online'));
        p.appendChild(document.createTextNode(' · '));
      }
      p.appendChild(el('b', null, commas(r.members) + (r.members === 1 ? ' member' : ' members')));
      var suf = p.getAttribute('data-suffix');
      if (suf) p.appendChild(document.createTextNode(' ' + suf));
      p.hidden = false;
    });
    if (tot.length) {
      /* only when every server answered, and each server counted once */
      var seen = {}, sum = 0, ok = true;
      SERVERS.forEach(function (c) {
        var r = by[c];
        if (!r || !isCount(r.members)) { ok = false; return; }
        if (r.id && seen[r.id]) return;
        if (r.id) seen[r.id] = 1;
        sum += r.members;
      });
      if (ok) tot.forEach(function (e) { put(e, sum); });
    }
  }
  if (needsCounts || icons.length) {
    discord().then(function (by) { applyCounts(by); applyIcons(by, icons); });
  }
  /* the nav menus: only asked for when someone opens or points at one */
  var navIcons = all('.nav-menu img[data-discord-icon]');
  if (navIcons.length) {
    var hooked = false;
    var wake = function () {
      if (hooked) return;
      hooked = true;
      discord().then(function (by) { applyIcons(by, navIcons); });
    };
    navIcons.forEach(function (img) {
      var item = img.closest ? img.closest('.nav-item') : null;
      if (!item) return;
      ['pointerenter', 'focusin', 'click', 'touchstart'].forEach(function (ev) {
        item.addEventListener(ev, wake, { passive: true });
      });
    });
  }

  /* ---------------------------------------------------------------- app versions */
  /* <span data-app-ver="ios.thc">1.0.51</span> and <span data-app-date="ios.thc">7 October 2026</span>,
     from Apple's public lookup through feed.dlonem.com/apps. A version only
     ever moves up and a date only forward. */
  var appVer = all('[data-app-ver]'), appDate = all('[data-app-date]');
  function newer(a, b) {   /* is version a at least version b? */
    var x = String(a).split('.'), y = String(b).split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var p = parseInt(x[i] || '0', 10), q = parseInt(y[i] || '0', 10);
      if (p !== q) return p > q;
    }
    return true;
  }
  /* Apple turns away Cloudflare's servers (seen 8 Oct 2026), so when the Worker
     has no answer the page asks Apple's public lookup itself. Only the app
     pages that show a version do this. */
  var APPLE = { thc: '6795227377' };
  /* one request per app per page: the version line and the App Store guard share it */
  var appleLookups = {};
  function appleLookup(id) {
    return appleLookups[id] || (appleLookups[id] = getJSON('https://itunes.apple.com/lookup?country=us&id=' + id, 6000));
  }
  function appleDirect() {
    var keys = Object.keys(APPLE), ios = {};
    return Promise.all(keys.map(function (k) {
      return appleLookup(APPLE[k]).then(function (j) {
        var a = j && j.results && j.results[0];
        if (!a || String(a.trackId) !== APPLE[k] || !/^\d+(\.\d+){1,3}$/.test(String(a.version || ''))) return;
        var t = Date.parse(a.currentVersionReleaseDate || '');
        if (isFinite(t)) ios[k] = { version: String(a.version), released: new Date(t).toISOString() };
      });
    })).then(function () { return Object.keys(ios).length ? { ok: true, ios: ios } : null; });
  }
  /* Android: <p class="app-ver"><span><!--latest:thc:android-->Version <b>1.0.54</b> on Android, updated 7 December 2026<!--/latest-->
     is stamped by build_news.py from the newest news post. feed.dlonem.com/apps also reads each app's Google Play
     listing (its version and "Updated on" day); a newer version there replaces the stamped one, never an older one,
     and a date never moves backwards or into the future. */
  var droid = all('p.app-ver > span').map(function (sp) {
    var c = sp.firstChild, m = c && c.nodeType === 8 && /^latest:([a-z]{2,12}):android$/.exec(c.nodeValue);
    var b = m && c.nextSibling && c.nextSibling.nextSibling, tail = b && b.nextSibling;
    return m && b && b.nodeName === 'B' && tail && tail.nodeType === 3 && /^ on Android, updated \d{1,2} [A-Za-z]+ \d{4}$/.test(tail.nodeValue)
      ? { key: m[1], b: b, tail: tail } : null;
  }).filter(Boolean);
  function androidLines(by) {
    droid.forEach(function (x) {
      var a = by[x.key];
      if (!a || !/^\d+(\.\d+){1,3}$/.test(String(a.version)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(a.updated))) return;
      var p = a.updated.split('-'), when = Date.UTC(+p[0], +p[1] - 1, +p[2], 12), mon = MON[+p[1] - 1];
      var was = written(x.tail.nodeValue.replace(/^ on Android, updated /, ''));
      if (!mon || !isFinite(when) || when > Date.now() + 2 * 864e5 || (isFinite(was) && when < was)) return;
      if (!newer(a.version, x.b.textContent.trim())) return;
      x.b.textContent = a.version;
      x.tail.nodeValue = ' on Android, updated ' + (+p[2]) + ' ' + mon.charAt(0).toUpperCase() + mon.slice(1) + ' ' + p[0];
    });
  }
  if (appVer.length || appDate.length || droid.length) {
    getJSON(FEED + 'apps').then(function (d) {
      if (d && d.ok && d.android && typeof d.android === 'object') androidLines(d.android);
      if (!appVer.length && !appDate.length) return null;
      return d && d.ok && d.ios && Object.keys(d.ios).length ? d : appleDirect();   /* no iOS answer: ask Apple from here */
    }).then(function (d) {
      if (!d || !d.ok || !d.ios) return;
      appVer.forEach(function (e) {
        var k = String(e.getAttribute('data-app-ver')).replace(/^ios\./, ''), a = d.ios[k];
        if (a && /^\d+(\.\d+){1,3}$/.test(a.version) && newer(a.version, e.textContent)) e.textContent = a.version;
      });
      appDate.forEach(function (e) {
        var k = String(e.getAttribute('data-app-date')).replace(/^ios\./, ''), a = d.ios[k];
        var t = a && Date.parse(a.released), was = written(e.textContent);
        if (!isFinite(t) || t > Date.now() + 864e5 || (isFinite(was) && t < was - 2 * 864e5)) return;
        var text = day(new Date(t));
        if (text) e.textContent = text;
      });
    });
  }

  /* ---------------------------------------------------------------- App Store guard */
  /* Apple sometimes takes an app off the store (THC Break Buddy, November 2026). Its
     public lookup then answers resultCount 0: a definite "not listed", which is
     different from a lookup that fails. Only that answer greys out the app's App
     Store links and says so; a failed or slow lookup leaves them exactly as written.
     The answer is kept for 30 minutes in this tab (sessionStorage). The menus call
     window.DlonemAppStore(panel) when they open, so a page without an App Store link
     in its own content never asks Apple anything. */
  var storeAnswers = {};
  function appleListed(id) {
    if (storeAnswers[id]) return storeAnswers[id];
    var key = 'dl-as-' + id, kept = null;
    try { kept = JSON.parse(sessionStorage.getItem(key) || 'null'); } catch (e) { kept = null; }
    if (kept && typeof kept.ok === 'boolean' && Date.now() - kept.at < 18e5) {
      storeAnswers[id] = Promise.resolve(kept.ok);
      return storeAnswers[id];
    }
    storeAnswers[id] = appleLookup(id).then(function (j) {
      if (!j || typeof j.resultCount !== 'number') return null;          /* no answer: change nothing */
      var ok = j.resultCount > 0 && j.results && j.results.some(function (a) { return String(a.trackId) === id; });
      try { sessionStorage.setItem(key, JSON.stringify({ ok: ok, at: Date.now() })); } catch (e) {}
      return ok;
    });
    return storeAnswers[id];
  }
  var OFF = 'Not on the App Store right now';
  function storeOff(a) {
    if (a.classList.contains('store-off')) return;
    a.classList.add('store-off');
    a.setAttribute('aria-disabled', 'true');
    a.setAttribute('data-href', a.getAttribute('href'));
    a.removeAttribute('href');
    a.setAttribute('title', OFF);
    if (a.hasAttribute('aria-label')) a.setAttribute('aria-label', a.getAttribute('aria-label').replace(/(Get it|Download) on the App Store/, OFF));
    if (a.classList.contains('btn') || a.classList.contains('store')) a.textContent = OFF;
    else if (a.classList.contains('nm-store')) a.textContent = a.textContent + ' (not listed)';
    else a.parentNode.insertBefore(document.createTextNode(' (not on the App Store right now)'), a.nextSibling);
  }
  function appStoreGuard(root) {
    var byId = {};
    [].slice.call((root || document).querySelectorAll('a[href*="apps.apple.com/"]')).forEach(function (a) {
      var m = /\/id(\d{5,12})(?:[?#/]|$)/.exec(a.getAttribute('href') || '');
      if (m) (byId[m[1]] = byId[m[1]] || []).push(a);
    });
    Object.keys(byId).forEach(function (id) {
      appleListed(id).then(function (ok) {
        if (ok !== false) return;
        byId[id].forEach(storeOff);
        if (id === APPLE.thc) all('[data-app-ver="ios.thc"]').forEach(function (b) {
          var line = b.parentNode;
          if (line && !line.getAttribute('data-off')) { line.setAttribute('data-off', '1'); line.textContent = 'iOS: not on the App Store right now'; }
        });
      });
    });
  }
  window.DlonemAppStore = appStoreGuard;
  var mainEl = document.querySelector('main');
  if (mainEl) appStoreGuard(mainEl);

  /* ---------------------------------------------------------------- newest uploads */
  /* <div class="vidrail" data-yt-newest>: the channel's newest full video and
     newest Short go to the front of the hand-picked rail, tagged "New". */
  var rail = document.querySelector('[data-yt-newest]');
  if (rail) {
    getJSON(FEED + 'videos').then(function (d) {
      if (!d || !d.ok || !d.items) return;
      var have = [].map.call(rail.querySelectorAll('a[href]'), function (a) { return a.href; }).join(' ');
      var fresh = d.items.filter(function (v) {
        return v && YTID.test(String(v.id || '')) && have.indexOf(v.id) === -1;
      });
      /* the newest full video and the newest Short, so a run of Shorts never
         pushes the long videos out */
      var picks = [];
      [false, true].forEach(function (isShort) {
        for (var i = 0; i < fresh.length; i++) if (!!fresh[i].short === isShort) { picks.push(fresh[i]); break; }
      });
      picks.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
      var want = picks.length;
      picks.forEach(function (v, i) {
        var a = el('a', 'vcard is-new');
        a.href = v.short ? 'https://www.youtube.com/shorts/' + v.id : 'https://youtu.be/' + v.id;
        a.rel = 'noopener';
        a.style.order = String(i - want);   /* ahead of the daily shuffle */
        var th = el('span', 'vcard-thumb');
        var img = el('img');
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.width = 480;
        img.height = 360;
        img.onerror = function () { th.remove(); };
        img.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg';
        th.appendChild(img);
        var body = el('span', 'vcard-body');
        body.appendChild(el('span', 'vcard-tag', v.short ? 'New Short' : 'New upload'));
        body.appendChild(el('span', 'vcard-title', String(v.title || '').slice(0, 140)));
        a.appendChild(th);
        a.appendChild(body);
        rail.insertBefore(a, rail.firstChild);
      });
      if (picks.length) { rail.scrollLeft = 0; try { window.dispatchEvent(new Event('resize')); } catch (e) {} }
    });
  }

  /* ---------------------------------------------------------------- Steam change notes */
  /* <div class="modlog" data-modlog="spn"> holds the newest change note as
     written at the last site update (title link, <time>, .ml-sum), and
     <span data-modver="spn">2.37</span> the version. feed.dlonem.com/modlog reads
     each mod's Steam Change Notes page; a newer note replaces them. They only
     ever move forward, and links must point at the Steam change notes. */
  var logs = all('[data-modlog]'), vers = all('[data-modver]');
  function isoDay(d) {
    try {
      var p = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TZ }).format(d);
      return /^\d{4}-\d{2}-\d{2}$/.test(p) ? p : null;
    } catch (e) { return null; }
  }
  /* "2.37" > "2.35a" > "2.35"; "1.1.3a" > "1.1.3" */
  function newerVer(a, b) {
    var pa = String(a).match(/^(\d+(?:\.\d+)*)([a-z]?)$/i), pb = String(b).match(/^(\d+(?:\.\d+)*)([a-z]?)$/i);
    if (!pa || !pb) return false;
    var x = pa[1].split('.'), y = pb[1].split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var u = +(x[i] || 0), v = +(y[i] || 0);
      if (u !== v) return u > v;
    }
    return pa[2].toLowerCase() > pb[2].toLowerCase();
  }
  if (logs.length || vers.length) {
    getJSON(FEED + 'modlog').then(function (d) {
      if (!d || !d.ok || !d.mods) return;
      var newest = function (key) {
        var n = (d.mods[key] || [])[0];
        if (!n || typeof n.title !== 'string' || typeof n.url !== 'string') return null;
        if (n.url.indexOf('https://steamcommunity.com/sharedfiles/filedetails/changelog/') !== 0) return null;
        var t = Date.parse(n.date || '');
        if (!isFinite(t) || t > Date.now() + 864e5) return null;
        return { title: n.title.slice(0, 120), summary: String(n.summary || '').slice(0, 400), url: n.url, t: t };
      };
      logs.forEach(function (box) {
        var n = newest(box.getAttribute('data-modlog'));
        if (!n || !n.title) return;
        var tm = box.querySelector('time');
        var was = tm ? Date.parse(tm.getAttribute('datetime') || '') : NaN;
        if (isFinite(was) && n.t < was) return;
        var a = box.querySelector('.ml-title a');
        if (a) { a.textContent = n.title; a.href = n.url; }
        if (tm) {
          var iso = isoDay(new Date(n.t)), txt = day(new Date(n.t));
          if (iso) tm.setAttribute('datetime', iso);
          if (txt) tm.textContent = txt;
        }
        var sum = box.querySelector('.ml-sum');
        if (sum) { sum.textContent = n.summary; sum.hidden = !n.summary; }
      });
      vers.forEach(function (e) {
        var n = newest(e.getAttribute('data-modver'));
        /* Steam titles read "2.39a: Hotfix" or "1.1.3 — The Player Reports": the
           version ends at a space, a colon or the end */
        var m = n && n.title.match(/^v?(\d+(?:\.\d+){1,3}[a-z]?)(?=[\s:]|$)/i);
        if (m && newerVer(m[1], e.textContent.trim())) e.textContent = m[1];
      });
    });
  }

  /* ---------------------------------------------------------------- WoW Forever headlines */
  /* <div data-wf-news hidden>: the newest WoW Forever headlines from Wowhead
     (feed.dlonem.com/forever), shown only when they load. Wowhead links only. */
  var wfn = all('[data-wf-news]');
  if (wfn.length) {
    getJSON(FEED + 'forever').then(function (d) {
      if (!d || !d.ok || !d.items) return;
      var items = d.items.filter(function (it) {
        return it && typeof it.link === 'string' && it.link.indexOf('https://www.wowhead.com/') === 0 && it.title;
      }).slice(0, 5);
      if (!items.length) return;
      wfn.forEach(function (box) {
        var ol = box.querySelector('ol') || box.appendChild(el('ol', 'wf-news-list'));
        ol.textContent = '';
        items.forEach(function (it) {
          var li = el('li');
          var dt = new Date(it.date);
          if (!isNaN(dt.getTime())) {
            var tm = el('time', null, day(dt) || '');
            var iso = isoDay(dt);
            if (iso) tm.setAttribute('datetime', iso);
            li.appendChild(tm);
          }
          var a = el('a', null, String(it.title).slice(0, 160));
          a.href = it.link;
          a.rel = 'noopener';
          /* Wowhead's own picture for the article, when the feed carries one
             (only from wow.zamimg.com); the headline reads fine without it */
          if (typeof it.image === 'string' && /^https:\/\/wow\.zamimg\.com\/[^\s"<>]+$/.test(it.image)) {
            var th = el('a', 'wf-news-pic');
            th.href = it.link;
            th.rel = 'noopener';
            th.tabIndex = -1;
            th.setAttribute('aria-hidden', 'true');
            var im = el('img');
            im.alt = '';
            im.loading = 'lazy';
            im.decoding = 'async';
            im.referrerPolicy = 'no-referrer';
            im.width = 160;
            im.height = 90;
            im.onerror = function () { th.remove(); };
            im.src = it.image;
            th.appendChild(im);
            li.appendChild(th);
            li.classList.add('has-pic');
          }
          li.appendChild(a);
          ol.appendChild(li);
        });
        box.hidden = false;
      });
    });
  }

  /* ---------------------------------------------------------------- CK3 updates */
  /* <div class="ck3-news" data-ck3-news> holds CK3's newest updates as written at
     the last site update (an <ol> of <li><time><a>), and <b data-ck3-version> the
     current version. feed.dlonem.com/ck3news reads Paradox's Steam announcements;
     a newer list replaces the written one, never an older one. Links must point
     at CK3's news on the Steam store. */
  var ck3 = all('[data-ck3-news]'), ck3v = all('[data-ck3-version]');
  if (ck3.length || ck3v.length) {
    getJSON(FEED + 'ck3news').then(function (d) {
      if (!d || !d.ok || !Array.isArray(d.updates)) return;
      /* <p data-ck3-players-wrap hidden>: how many people are in CK3, with the time Steam counted them */
      var pAt = readAt(d), pWhen = isFinite(pAt) && Date.now() - pAt < COUNT_FRESH ? clock(pAt) : null;
      if (pWhen && isCount(d.players) && d.players > 0 && d.players < 1e8) {
        all('[data-ck3-players]').forEach(function (e) { e.textContent = commas(d.players); });
        all('[data-ck3-players-when]').forEach(function (e) { e.textContent = pWhen; });
        all('[data-ck3-players-wrap]').forEach(function (e) { e.hidden = false; });
      }
      var ups = d.updates.filter(function (u) {
        return u && typeof u.title === 'string' && typeof u.url === 'string' && isCount(u.date) &&
          /^https:\/\/store\.steampowered\.com\/news\/app\/1158310\/view\/\d+$/.test(u.url) && u.date * 1000 < Date.now() + 864e5;
      }).slice(0, 5);
      if (!ups.length) return;
      ck3.forEach(function (box) {
        var ol = box.querySelector('ol');
        if (!ol) return;
        var first = ol.querySelector('time');
        var was = first ? Date.parse(first.getAttribute('datetime') || '') : NaN;
        if (isFinite(was) && ups[0].date * 1000 < was) return;
        ol.textContent = '';
        ups.forEach(function (u) {
          var li = el('li', u.major ? 'is-major' : null);
          var dt = new Date(u.date * 1000);
          var tm = el('time', null, day(dt) || '');
          var iso = isoDay(dt);
          if (iso) tm.setAttribute('datetime', iso);
          li.appendChild(tm);
          var sp = el('span');
          var a = el('a', null, u.title.slice(0, 140));
          a.href = u.url;
          a.rel = 'noopener';
          sp.appendChild(a);
          if (u.major === true) sp.appendChild(el('span', 'ck3-tag', 'major update'));
          li.appendChild(sp);
          ol.appendChild(li);
        });
      });
      if (typeof d.current === 'string' && /^1\.\d{1,3}(\.\d{1,3}){0,2}$/.test(d.current)) {
        ck3v.forEach(function (e) { if (newerVer(d.current, e.textContent.trim())) e.textContent = d.current; });
      }
    });
  }

  /* ---------------------------------------------------------------- AGOT's CK3 version, mod pictures */
  /* <span data-agot-note> (or a <p>) holds one sentence written in two or three
     versions, each a <span data-agot-if="..."> with the others hidden:
       behind   A Game of Thrones is built for an older CK3 than the current one
       wait     AGOT has caught up, but the mod in data-agot-mod (its Workshop id)
                is not built for that update yet, or its page does not say
       current  AGOT is on the current major update (and so is that mod)
     Inside: <b data-agot-rel> AGOT's release, <b data-agot-ck3> the CK3 version
     AGOT's Workshop description says it is built for, <span data-agot-mm> that
     version's major update ("1.19"), <b data-agot-cur> CK3's current version,
     <span data-agot-updated> AGOT's last Workshop update, <span data-agot-read>
     the day it was read. All from one feed.dlonem.com/workshop answer: AGOT's own
     description and Paradox's own announcements. Checks: every version must look
     like a CK3 version; AGOT can't be built for a CK3 newer than the current one;
     AGOT's version never moves back from the written one and a date never moves
     backwards; anything missing leaves the written sentence as it is.
     <img data-ws-icon="<Workshop id>" data-size="256"> takes that mod's current
     Workshop picture once Steam's copy has loaded, so a new icon uploaded on
     Steam reaches the site within the hour. */
  var AGOT = '2962333032';
  var agotNotes = all('[data-agot-note]'), wsIcons = all('img[data-ws-icon]');
  var CKV = /^1\.\d{1,2}(\.\d{1,3}){0,2}$/, REL = /^\d{1,2}\.\d{1,3}(\.\d{1,3}){0,2}$/;
  var WSPIC = /^https:\/\/images\.steamusercontent\.com\/ugc\/\d+\/[0-9A-F]+\/$/i;
  function mm(v) { return String(v).split('.').slice(0, 2).join('.'); }
  function inside(n, sel) { return [].slice.call(n.querySelectorAll(sel)); }
  if (agotNotes.length || wsIcons.length) {
    getJSON(FEED + 'workshop').then(function (d) {
      if (!d || !d.ok || !d.items || typeof d.items !== 'object') return;
      wsIcons.forEach(function (img) {
        var it = d.items[img.getAttribute('data-ws-icon')], pv = it && it.preview;
        if (typeof pv !== 'string' || !WSPIC.test(pv)) return;
        var px = Math.min(Math.max(parseInt(img.getAttribute('data-size'), 10) || 256, 32), 512);
        var src = pv + '?imw=' + px + '&imh=' + px + '&ima=fit&impolicy=Letterbox&imcolor=%23000000&letterbox=true';
        if (img.getAttribute('src') === src) return;
        var probe = new Image();
        probe.onload = function () { if (probe.naturalWidth > 1) img.src = src; };
        probe.src = src;
      });
      var a = d.items[AGOT], cur = d.ck3 && d.ck3.current;
      if (!agotNotes.length || !a || a.gone || !CKV.test(String(a.ck3 || '')) || !CKV.test(String(cur || ''))) return;
      if (!newer(cur, a.ck3)) return;   /* built for a CK3 newer than the current one: something is off, keep the written text */
      var behind = !newer(mm(a.ck3), mm(cur));
      var readOn = isFinite(Date.parse(d.fetched)) ? day(new Date(d.fetched)) : null;
      agotNotes.forEach(function (n) {
        var w = n.querySelector('[data-agot-ck3]'), was = w ? w.textContent.trim() : '';
        if (CKV.test(was) && !newer(a.ck3, was)) return;   /* never back to an older AGOT */
        var state = behind ? 'behind' : 'current';
        var modId = n.getAttribute('data-agot-mod');
        if (!behind && modId && n.querySelector('[data-agot-if="wait"]')) {
          var mod = d.items[modId];
          if (!mod || !CKV.test(String(mod.ck3 || '')) || !newer(mm(mod.ck3), mm(a.ck3))) state = 'wait';
        }
        inside(n, '[data-agot-ck3]').forEach(function (e) { e.textContent = a.ck3; });
        inside(n, '[data-agot-mm]').forEach(function (e) { e.textContent = mm(a.ck3); });
        inside(n, '[data-agot-cur]').forEach(function (e) {
          var t = e.textContent.trim();
          if (!CKV.test(t) || newer(cur, t)) e.textContent = cur;
        });
        if (REL.test(String(a.release || ''))) inside(n, '[data-agot-rel]').forEach(function (e) { e.textContent = a.release; });
        if (isCount(a.updated)) inside(n, '[data-agot-updated]').forEach(function (e) {
          var t = written(e.textContent), when = a.updated * 1000, s = day(new Date(when));
          if (s && (!isFinite(t) || when >= t - 864e5)) e.textContent = s;
        });
        if (readOn) inside(n, '[data-agot-read]').forEach(function (e) { e.textContent = readOn; });
        inside(n, '[data-agot-if]').forEach(function (e) {
          if (e.getAttribute('data-agot-if') === state) e.removeAttribute('hidden'); else e.setAttribute('hidden', '');
        });
      });
    });
  }

  /* ---------------------------------------------------------------- Shorts by class */
  /* <div class="cls-shorts" data-shorts-for="hunter">: the channel's WoW Forever
     Shorts about that class. The ones written in stay; newer ones from
     feed.dlonem.com/shorts whose title names the class are added in front. */
  var CLASS_WORDS = {
    warrior: /\bwarriors?\b/i, paladin: /\bpaladins?\b/i, hunter: /\bhunters?\b/i,
    rogue: /\brogues?\b/i, priest: /\bpriests?\b/i, shaman: /\bshamans?\b/i,
    mage: /\bmages?\b/i, warlock: /\bwarlocks?\b|\blife tap\b/i, druid: /\bdruids?\b|\bferal\b/i
  };
  var clsBoxes = all('[data-shorts-for]');
  if (clsBoxes.length) {
    getJSON(FEED + 'shorts').then(function (d) {
      if (!d || !d.ok || !d.items) return;
      clsBoxes.forEach(function (box) {
        var re = CLASS_WORDS[box.getAttribute('data-shorts-for')];
        if (!re) return;
        var row = box.querySelector('.cls-shorts-row');
        if (!row) return;
        var have = [].map.call(row.querySelectorAll('a[href]'), function (a) { return a.href; }).join(' ');
        var add = d.items.filter(function (v) {
          return v && YTID.test(String(v.id || '')) && re.test(String(v.title || '')) && have.indexOf(v.id) === -1;
        }).slice(0, 2);
        add.reverse().forEach(function (v) {
          var a = el('a', 'cls-short');
          a.href = 'https://www.youtube.com/shorts/' + v.id;
          a.rel = 'noopener';
          var img = el('img');
          img.alt = '';
          img.loading = 'lazy';
          img.decoding = 'async';
          img.width = 1080;
          img.height = 1920;
          /* the Short's own vertical picture: YouTube's 4:3 one puts dimmed copies of the frame down both sides */
          var older = function () {
            if (img.src.indexOf('/oardefault.jpg') < 0) return false;
            img.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg';
            return true;
          };
          img.onerror = function () { if (!older()) a.remove(); };
          img.onload = function () { if (img.naturalWidth <= 120 && !older()) a.remove(); };   /* YouTube's placeholder for a video that is not public */
          img.src = 'https://i.ytimg.com/vi/' + v.id + '/oardefault.jpg';
          a.appendChild(img);
          a.appendChild(el('span', null, String(v.title).slice(0, 120)));
          row.insertBefore(a, row.firstChild);
        });
        /* keep the row short: newest three */
        var cards = row.querySelectorAll('.cls-short');
        for (var i = 3; i < cards.length; i++) cards[i].remove();
        if (row.children.length) box.hidden = false;
      });
    });
  }

  /* ---------------------------------------------------------------- unlisted Shorts */
  /* A Short written into a page that has since gone private: YouTube answers its
     thumbnail with a 120x90 placeholder instead of a 404, so the card would show
     a grey box. Drop the whole card when that happens. */
  all('a[href*="youtube.com/shorts/"] img[src^="https://i.ytimg.com/vi/"]').forEach(function (img) {
    var card = img.closest ? img.closest('a') : img.parentNode;
    var check = function () {
      if (!card || !(img.naturalWidth > 0 && img.naturalWidth <= 120)) return;
      if (img.src.indexOf('/oardefault.jpg') > -1) {   /* no vertical picture: try the 4:3 one before giving up */
        img.removeAttribute('srcset');
        img.src = img.src.replace('/oardefault.jpg', '/hqdefault.jpg');
        return;
      }
      card.remove();
    };
    if (img.complete) check();
    img.addEventListener('load', check);
  });

  /* ---------------------------------------------------------------- countdown */
  /* <span data-countdown="2026-11-04">release date</span>: adds "in 26 days",
     "tomorrow", "today", and once the day has passed, "out now". Counted on
     Pacific time, the clock Blizzard announces launches in, so nobody east or
     west of it sees "out now" early. */
  all('[data-countdown]').forEach(function (e) {
    var m = String(e.getAttribute('data-countdown')).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return;
    var today = null;
    try {
      today = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Los_Angeles' })
        .format(new Date()).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    } catch (err) { today = null; }
    if (!today) return;
    var a = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    var b = Date.UTC(+today[1], +today[2] - 1, +today[3]);
    var days = Math.round((a - b) / 864e5);
    var base = e.getAttribute('data-base') || e.textContent;
    e.setAttribute('data-base', base);
    e.textContent = days > 1 ? base + ' · in ' + days + ' days'
      : days === 1 ? base + ' · tomorrow'
      : days === 0 ? base + ' · today'
      : base + ' · out now';
  });

  /* ---------------------------------------------------------------- Steam prices and players */
  /* <td data-steam="1158310"> (or several ids, "364360,594570,1142710", added
     together; on the /games/ shelf a <strong> inside a card) holds Steam's US
     price as read on the day in <span data-steam-read>.
     feed.dlonem.com/prices has Steam's current price for every game listed in
     data/feed-config.json "steamApps"; a newer reading replaces the written one.
     The cell is rebuilt the way build_search_pages.py steam_text() writes it: the
     price, data-steam-suffix (" for all three"), Steam's own sale percentage (for
     several games, worked out from the totals and rounded down), and "under that
     G2A price" when the total is below data-g2a (cents). Every id in the cell
     must come back in US dollars or as free, or the written cell stays. The date
     moves only when every cell on the page was refreshed.
     <td data-steam-players="1158310" hidden> takes the number of people in the
     game right now. The column (its <th data-steam-players-head> and the sentence
     in <span data-steam-players-note>) stays hidden unless a count under two
     hours old arrives, and the time Steam counted is written beside it. */
  function money(c) { return '$' + Math.floor(c / 100) + '.' + ('0' + (c % 100)).slice(-2); }
  var steamCells = all('[data-steam]'), steamPl = all('[data-steam-players]');
  if (steamCells.length || steamPl.length) {
    getJSON(FEED + 'prices').then(function (d) {
      var at = readAt(d);
      if (!d || !d.ok || !d.apps || typeof d.apps !== 'object' || !isFinite(at)) return;
      function app(id) { return /^\d{1,9}$/.test(id) && Object.prototype.hasOwnProperty.call(d.apps, id) ? d.apps[id] : null; }
      /* a price or a count inside a shelf card (<li data-app>) is also written on the card, for js/shelf.js */
      function card(e) { return e.closest ? e.closest('[data-app]') : null; }
      var reads = all('[data-steam-read]'), was = reads.length ? written(reads[0].textContent) : NaN;
      if (isFinite(was) && at < was - 864e5) return;   /* older than the written reading */
      var done = 0;
      steamCells.forEach(function (td) {
        var total = 0, before = 0, paid = 0, off = 0, ok = true;
        (td.getAttribute('data-steam') || '').split(',').forEach(function (id) {
          var a = app(id);
          if (!a || typeof a !== 'object') { ok = false; return; }
          if (a.price === null) return;   /* free on Steam */
          if (a.currency !== 'USD' || !isCount(a.price) || !isCount(a.before) || !isCount(a.off) ||
              a.price > 99999 || a.before > 99999 || a.before < a.price || a.off > 100) { ok = false; return; }
          total += a.price; before += a.before; off = a.off; paid++;
        });
        if (!ok) return;
        var g2a = parseInt(td.getAttribute('data-g2a') || '', 10);
        td.textContent = (paid ? money(total) : 'Free') + (td.getAttribute('data-steam-suffix') || '');
        if (paid > 1) off = Math.floor((before - total) * 100 / before);
        if (paid && before > total && off > 0) {
          td.appendChild(document.createTextNode(' '));
          td.appendChild(el('span', 'steam-off', '-' + off + '%'));
        }
        if (paid && isFinite(g2a) && total < g2a) {
          td.appendChild(document.createTextNode(' '));
          td.appendChild(el('span', 'steam-win', 'under that G2A price'));
        }
        var c = card(td);
        if (c) {
          c.setAttribute('data-price', paid ? String(total) : '');
          c.setAttribute('data-before', paid ? String(before) : '');
          c.setAttribute('data-off', paid && before > total && off > 0 ? String(off) : '0');
        }
        done++;
      });
      var today = done && done === steamCells.length ? day(new Date(at)) : null;
      if (today) reads.forEach(function (e) { e.textContent = today; });
      var when = Date.now() - at < COUNT_FRESH ? clock(at) : null, shown = 0;
      if (when) {
        steamPl.forEach(function (td) {
          var a = app(td.getAttribute('data-steam-players') || '');
          if (!a || !isCount(a.players) || a.players >= 1e8) return;
          td.textContent = commas(a.players);
          var c = card(td);
          if (c) c.setAttribute('data-players', String(a.players));
          shown++;
        });
      }
      if (shown) {
        /* a table shows the whole column once one count came; a card shows its own count or nothing */
        steamPl.forEach(function (td) {
          var w = td.closest ? td.closest('[data-steam-players-wrap]') : null;
          if (!w) td.hidden = false; else if (td.textContent) w.hidden = false;
        });
        all('[data-steam-players-head], [data-steam-players-note]').forEach(function (e) { e.hidden = false; });
        all('[data-steam-players-when]').forEach(function (e) { e.textContent = when; });
      }
      if (done || shown) {
        try { document.dispatchEvent(new CustomEvent('steam:live', { detail: { when: shown ? when : null } })); } catch (e) {}
      }
    });
  }

  /* ---------------------------------------------------------------- GTA VI on PC */
  /* /games/gta-6-pc/ (the section marked data-gta6). Worked out here, from the
     visitor's own clock in New York time:
       [data-gta-days]         days since the console launch (19 Nov 2026); never
                               below the number written in the page
       [data-gta-bar]          the same count as a bar against GTA V's 574 days
       [data-gta-window-text]  where today falls against the reported window,
                               worded as build_search_pages.py gta_window_text()
       <li data-gta-until>     a date to watch that has gone by is marked passed
     From feed.dlonem.com/gta6 (three official places, each with the time it was
     last read):
       <ol data-gta-t2>        Take-Two's news releases that name the game
       <div data-gta-videos>   Rockstar's YouTube uploads that name it
                               Both lists only ever gain: a newer item is added to
                               what is written, nothing written is dropped.
       [data-gta-latest]       the newest of the two
       [data-gta-steam]        "No listing", or "Listed" with the game's Steam page,
                               and [data-gta-steam-checked] when Steam was asked
       [data-gta-alert]        shown when Steam lists the game, or when an official
                               title that names the game also says PC. The status
                               card then points at the notice; the written sections
                               stay as they are until they are checked by hand.
     Links: Take-Two items must point at its own news releases, videos must be
     YouTube ids, the Steam id digits. Anything else is left out. */
  var gta = document.querySelector('[data-gta6]');
  if (gta) {
    var G_LAUNCH = Date.UTC(2026, 10, 19), G_OPEN = Date.UTC(2027, 0, 1), G_CLOSE = Date.UTC(2027, 2, 31), G_LONGEST = 574;
    var gIso = isoDay(new Date()), gp = gIso ? gIso.split('-') : null;
    var gToday = gp ? Date.UTC(+gp[0], +gp[1] - 1, +gp[2]) : NaN;
    var gDays = Math.round((gToday - G_LAUNCH) / 864e5);
    if (isFinite(gDays) && gDays >= 0 && gDays < 5000) {
      var gKept = false;
      all('[data-gta-days]').forEach(function (e) {
        var was = parseInt(e.textContent.replace(/,/g, ''), 10);
        if (isFinite(was) && gDays < was) { gKept = true; return; }   /* a clock set in the past */
        e.textContent = commas(gDays);
      });
      if (!gKept) {
        all('[data-gta-bar]').forEach(function (e) { e.style.width = Math.max(1.2, Math.min(100, gDays / G_LONGEST * 100)).toFixed(1) + '%'; });
        var gLeft = Math.round((G_OPEN - gToday) / 864e5), gText;
        if (gToday < G_OPEN) gText = 'opens in ' + gLeft + ' day' + (gLeft === 1 ? '' : 's') + ', on 1 January 2027, and closes on 31 March';
        else if (gToday <= G_CLOSE) gText = 'is open: today is day ' + (Math.round((gToday - G_OPEN) / 864e5) + 1) + ' of 90, and it closes on 31 March 2027';
        else gText = 'closed on 31 March 2027';
        all('[data-gta-window-text]').forEach(function (e) { e.textContent = gText; });
        all('li[data-gta-until]').forEach(function (li) {
          var u = /^(\d{4})-(\d{2})-(\d{2})$/.exec(li.getAttribute('data-gta-until') || '');
          if (!u || gToday <= Date.UTC(+u[1], +u[2] - 1, +u[3]) || li.classList.contains('is-past')) return;
          li.classList.add('is-past');
          var t = li.querySelector('time');
          if (t) t.parentNode.insertBefore(el('em', 'gc-past', 'passed'), t.nextSibling);
        });
      }
    }
    getJSON(FEED + 'gta6').then(function (d) {
      if (!d || !d.ok) return;
      var now = Date.now(), live = false;
      var T2URL = /^https:\/\/ir\.take2games\.com\/news-releases\/news-release-details\/[a-z0-9-]+$/;
      var GNAME = /^(?:Grand Theft Auto|GTA)[\s:]*(?:VI|6)\b/i;
      function readOf(part) {
        var t = part && typeof part.checked === 'string' ? Date.parse(part.checked) : NaN;
        return isFinite(t) && t <= now + 3e5 ? t : NaN;
      }
      function good(part, ok) {
        if (!part || !Array.isArray(part.items) || !isFinite(readOf(part))) return [];
        return part.items.filter(function (i) {
          var t = i && typeof i.date === 'string' ? Date.parse(i.date) : NaN;
          return i && typeof i.title === 'string' && i.title.trim() && isFinite(t) && t <= now + 864e5 && ok(i);
        }).map(function (i) {
          return { title: i.title.trim().slice(0, 200), url: i.url, id: i.id, at: Date.parse(i.date), iso: isoDay(new Date(Date.parse(i.date))), pc: i.pc === true };
        }).filter(function (i) { return i.iso; });
      }
      var t2 = good(d.t2, function (i) { return T2URL.test(String(i.url)); });
      var vids = good(d.videos, function (i) { return YTID.test(String(i.id)); });
      function isoAt(iso) { var p = String(iso).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2], 12); }
      function byNewest(a, b) { return b.iso < a.iso ? -1 : b.iso > a.iso ? 1 : b.at - a.at; }

      /* Take-Two's releases: what is written, plus anything the feed has that is not there yet */
      var t2Box = gta.ownerDocument.querySelector('ol[data-gta-t2]'), t2All = [];
      if (t2Box) {
        inside(t2Box, 'li').forEach(function (li) {
          var a = li.querySelector('a'), tm = li.querySelector('time');
          var iso = tm ? tm.getAttribute('datetime') : '';
          if (a && T2URL.test(a.getAttribute('href') || '') && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
            t2All.push({ title: a.textContent, url: a.getAttribute('href'), iso: iso, at: isoAt(iso), src: 'Take-Two news release' });
          }
        });
        var t2Added = 0;
        t2.forEach(function (i) {
          if (t2All.some(function (w) { return w.url === i.url; })) return;
          t2All.push({ title: i.title, url: i.url, iso: i.iso, at: i.at, src: 'Take-Two news release', pc: i.pc });
          t2Added++;
        });
        t2All.sort(byNewest);
        if (t2Added) {
          t2Box.textContent = '';
          t2All.slice(0, 6).forEach(function (i) {
            var li = el('li'), tm = el('time', null, day(new Date(isoAt(i.iso)))), a = el('a', null, i.title);
            tm.setAttribute('datetime', i.iso);
            a.href = i.url; a.rel = 'noopener';
            li.appendChild(tm); li.appendChild(document.createTextNode(' ')); li.appendChild(a);
            t2Box.appendChild(li);
          });
        }
        if (t2.length) live = true;
      }

      /* Rockstar's uploads, the same way */
      var vBox = gta.ownerDocument.querySelector('[data-gta-videos]'), vAll = [];
      if (vBox) {
        inside(vBox, 'a.gv').forEach(function (a) {
          var m = /^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/.exec(a.getAttribute('href') || '');
          var iso = a.getAttribute('data-date') || '', t = a.querySelector('.gv-t');
          if (m && t && /^\d{4}-\d{2}-\d{2}$/.test(iso)) vAll.push({ id: m[1], title: t.textContent, iso: iso, at: isoAt(iso), src: 'Rockstar Games on YouTube' });
        });
        var vAdded = 0;
        vids.forEach(function (i) {
          if (vAll.some(function (w) { return w.id === i.id || w.title.toLowerCase() === i.title.toLowerCase(); })) return;
          vAll.push({ id: i.id, title: i.title, iso: i.iso, at: i.at, src: 'Rockstar Games on YouTube', pc: i.pc });
          vAdded++;
        });
        vAll.sort(byNewest);
        if (vAdded) {
          vBox.textContent = '';
          vAll.slice(0, 6).forEach(function (i) {
            var a = el('a', 'gv'), im = document.createElement('img'), tm = el('time', null, day(new Date(isoAt(i.iso))));
            a.href = 'https://www.youtube.com/watch?v=' + i.id; a.rel = 'noopener'; a.setAttribute('data-date', i.iso);
            im.alt = ''; im.width = 320; im.height = 180; im.loading = 'lazy'; im.decoding = 'async';
            im.addEventListener('error', function () { im.remove(); });
            im.src = 'https://i.ytimg.com/vi/' + i.id + '/mqdefault.jpg';
            tm.setAttribute('datetime', i.iso);
            a.appendChild(im); a.appendChild(el('span', 'gv-t', i.title)); a.appendChild(tm);
            vBox.appendChild(a);
          });
        }
        if (vids.length) live = true;
      }

      /* the newest official item of the two lists */
      var newest = t2All.concat(vAll).sort(byNewest)[0];
      if (newest) {
        all('[data-gta-latest]').forEach(function (a) {
          a.textContent = newest.title;
          a.href = newest.url || 'https://www.youtube.com/watch?v=' + newest.id;
        });
        all('[data-gta-latest-src]').forEach(function (e) { e.textContent = newest.src; });
        all('[data-gta-latest-date]').forEach(function (e) { e.textContent = day(new Date(isoAt(newest.iso))); });
      }

      /* Steam: is the game listed, and when was Steam asked */
      var st = d.steam, sAt = readOf(st), listed = null;
      if (st && isFinite(sAt) && (st.listed === true || st.listed === false)) {
        live = true;
        all('[data-gta-steam-checked]').forEach(function (e) {
          var was = written(e.textContent), txt = day(new Date(sAt)), ck = clock(sAt);
          if (txt && ck && (!isFinite(was) || sAt >= was - 864e5)) e.textContent = txt + ', ' + ck;
        });
        if (st.listed === true && /^\d{1,9}$/.test(String(st.id)) && typeof st.name === 'string' && GNAME.test(st.name)) {
          listed = { url: 'https://store.steampowered.com/app/' + st.id + '/', name: st.name.slice(0, 80) };
          all('[data-gta-steam]').forEach(function (e) { e.textContent = 'Listed'; });
          all('[data-gta-steam-no]').forEach(function (e) { e.hidden = true; });
          all('[data-gta-steam-yes]').forEach(function (a) { a.textContent = listed.name + ' has a Steam page.'; a.href = listed.url; a.hidden = false; });
        }
      }

      /* the notice: Steam lists it, or an official title that names the game says PC */
      var pcItem = t2All.concat(vAll).filter(function (i) { return i.pc === true; }).sort(byNewest)[0];
      if (listed || pcItem) {
        all('[data-gta-alert-if="steam"]').forEach(function (e) {
          if (!listed) return;
          var a = e.querySelector('[data-gta-alert-steam]');
          if (a) { a.textContent = listed.name; a.href = listed.url; e.hidden = false; }
        });
        all('[data-gta-alert-if="pc"]').forEach(function (e) {
          if (!pcItem) return;
          var a = e.querySelector('[data-gta-alert-pc]');
          if (a) { a.textContent = pcItem.title; a.href = pcItem.url || 'https://www.youtube.com/watch?v=' + pcItem.id; e.hidden = false; }
        });
        all('[data-gta-alert]').forEach(function (e) { e.hidden = false; });
        all('[data-gta-status]').forEach(function (e) { e.textContent = 'See the notice above'; });
        all('[data-gta-status-sub]').forEach(function (e) { e.hidden = true; });   /* it says nothing official names PC */
        all('[data-gta-status-card]').forEach(function (e) { e.classList.add('is-alert'); });
      }
      if (live) gta.classList.add('is-live');
    });
  }

  /* My own GTA VI videos on that page (<section data-gta-mine="xbox">, 17 Dec 2026). The page ships the videos mineWritten
     into it. feed.dlonem.com/uploads lists EVERY public upload whose title or tags name the game (read every six
     hours), and feed.dlonem.com/videos the last few uploads whose title names the game (every 15 minutes). When /uploads answers, the section
     shows exactly what is public on the channel; until it does, newer uploads are only added. Left out: a title that
     says PC (while the section says "xbox", everything here was recorded on Xbox Series X), anything already shown
     mineElsewhere on the page, and every unlisted or private video (neither feed lists them). Newest long video on top,
     the other long videos under it, Shorts in a row. Text nodes only. */
  var mine = document.querySelector('[data-gta-mine="xbox"]');
  var mineShorts = mine && mine.querySelector('[data-gta-mine-shorts]');
  if (mine && mineShorts) {
    var mineLongs = mine.querySelector('[data-gta-mine-longs]');
    var MINE_GTA = /\b(?:Grand Theft Auto|GTA)[\s:]*(?:VI|6)\b/i, MINE_PC = /\bPC\b/;
    var mineElsewhere = [].filter.call(document.querySelectorAll('[data-yt]'), function (x) { return !mine.contains(x); })
      .map(function (x) { return x.getAttribute('data-yt'); });
    var mineClean = function (t) { return String(t || '').replace(/\s*#shorts?\b/ig, '').replace(/\s+/g, ' ').trim().slice(0, 140); };
    var mineWritten = [].map.call(mine.querySelectorAll('[data-id]'), function (x) {
      return { id: x.getAttribute('data-id'), title: x.getAttribute('data-title') || '', short: x.getAttribute('data-kind') === 'short',
               at: x.getAttribute('data-date') || '', el: x };
    });
    /* a Short's vertical picture (oardefault) is portrait; a long video has none and YouTube sends a 120x90 stand-in */
    var minePortrait = function (id) {
      return new Promise(function (done) {
        var im = new Image(), t = setTimeout(function () { done(null); }, 5000);
        im.onload = function () { clearTimeout(t); done(im.naturalHeight > im.naturalWidth); };
        im.onerror = function () { clearTimeout(t); done(null); };
        im.src = 'https://i.ytimg.com/vi/' + id + '/oardefault.jpg';
      });
    };
    var mineShortCard = function (v) {
      var a = el('a', 'gs'), pic = el('span', 'gs-pic'), im = document.createElement('img');
      a.href = 'https://www.youtube.com/shorts/' + v.id; a.rel = 'noopener'; a.setAttribute('data-id', v.id);
      im.alt = ''; im.width = 1080; im.height = 1920; im.loading = 'lazy'; im.decoding = 'async';
      im.addEventListener('error', function () { if (im.src.indexOf('oardefault') > -1) im.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg'; else im.remove(); });
      im.src = 'https://i.ytimg.com/vi/' + v.id + '/oardefault.jpg';
      pic.appendChild(im); pic.appendChild(el('span', 'gs-badge', 'Short'));
      a.appendChild(pic); a.appendChild(el('span', 'gs-t', v.title));
      return a;
    };
    var mineLongCard = function (v) {
      var a = el('a', 'gv'), im = document.createElement('img');
      a.href = 'https://www.youtube.com/watch?v=' + v.id; a.rel = 'noopener'; a.setAttribute('data-id', v.id);
      im.alt = ''; im.width = 320; im.height = 180; im.loading = 'lazy'; im.decoding = 'async';
      im.addEventListener('error', function () { im.remove(); });
      im.src = 'https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg';
      a.appendChild(im); a.appendChild(el('span', 'gv-t', v.title));
      return a;
    };
    var mineFeatureCard = function (v) {
      var box = el('div', 'wf-video is-stacked'), a = el('a'), im = document.createElement('img'), body = el('div', 'wv-body');
      box.setAttribute('data-id', v.id); box.setAttribute('data-kind', 'long');
      a.href = 'https://www.youtube.com/watch?v=' + v.id; a.rel = 'noopener'; a.setAttribute('data-yt', v.id);
      a.setAttribute('aria-label', 'Play ' + v.title);
      im.alt = ''; im.width = 1280; im.height = 720; im.loading = 'lazy'; im.decoding = 'async';
      im.addEventListener('error', function () { if (im.src.indexOf('maxresdefault') > -1) im.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg'; else im.remove(); });
      im.src = 'https://i.ytimg.com/vi/' + v.id + '/maxresdefault.jpg';
      a.appendChild(im); body.appendChild(el('b', null, v.title));
      box.appendChild(a); box.appendChild(body);
      return box;
    };
    Promise.all([getJSON(FEED + 'uploads'), getJSON(FEED + 'videos')]).then(function (r) {
      var up = r[0], vi = r[1], seen = {}, list = [];
      var complete = !!(up && up.ok && up.topics && Array.isArray(up.topics.gta6));
      /* byTags: /uploads already matched the title or the tags; /videos only has the title, so it must name the game */
      var take = function (v, short, at, byTags) {
        if (!v || !YTID.test(String(v.id || '')) || seen[v.id]) return;
        var t = mineClean(v.title);
        if (!t || (!byTags && !MINE_GTA.test(t)) || MINE_PC.test(t) || mineElsewhere.indexOf(v.id) > -1) return;
        seen[v.id] = true;
        list.push({ id: v.id, title: t, short: short, at: String(at || '') });
      };
      if (complete) up.topics.gta6.forEach(function (v) {
        var s = typeof v.seconds === 'number' && isFinite(v.seconds) ? v.seconds : null;
        take(v, s === null ? null : (s > 180 ? false : null), v.published, true);   /* over 3 minutes is never a Short */
      });
      if (vi && vi.ok && vi.items) vi.items.forEach(function (v) {
        if (seen[v.id]) { list.forEach(function (x) { if (x.id === v.id && x.short === null) x.short = !!v.short; }); return; }
        take(v, !!v.short, v.date);
      });
      if (!complete || !list.length) {
        /* the videos written into the page, each from the publish time written on it (data-date), so the page can go up
           before a scheduled video is public. Also when /uploads answers with nothing: an empty answer never blanks it. */
        var mineNow = Date.now();
        mineWritten.forEach(function (w) {
          /* already listed by the feed: keep the written card, with its line and chapters */
          if (seen[w.id]) { list.forEach(function (x) { if (x.id === w.id) { x.el = w.el; if (x.short === null) x.short = w.short; } }); return; }
          if (Date.parse(w.at) > mineNow) return;
          seen[w.id] = true;
          list.push({ id: w.id, title: w.title, short: w.short, at: w.at, el: w.el });
        });
      } else {
        list.forEach(function (x) { mineWritten.forEach(function (w) { if (w.id === x.id) { x.el = w.el; if (x.short === null) x.short = w.short; } }); });
      }
      Promise.all(list.map(function (x) { return x.short === null ? minePortrait(x.id) : Promise.resolve(x.short); })).then(function (kinds) {
        list.forEach(function (x, i) { x.short = kinds[i] === true; });
        list.sort(function (p, q) { return String(q.at).localeCompare(String(p.at)); });
        var longs = list.filter(function (x) { return !x.short; }), shorts = list.filter(function (x) { return x.short; });
        var top = mine.querySelector('.wf-video[data-id]');
        if (longs.length) {
          var f = longs[0].el && longs[0].el.classList.contains('wf-video') ? longs[0].el : mineFeatureCard(longs[0]);
          if (top && top !== f) top.parentNode.replaceChild(f, top);
          else if (!top) mineShorts.parentNode.insertBefore(f, mineShorts);
        } else if (top) {
          top.parentNode.removeChild(top);
        }
        if (mineLongs) {
          mineLongs.textContent = '';
          longs.slice(1, 7).forEach(function (x) { mineLongs.appendChild(mineLongCard(x)); });
          mineLongs.hidden = longs.length < 2;
        }
        mineShorts.textContent = '';
        shorts.slice(0, 12).forEach(function (x) { mineShorts.appendChild(x.el && x.el.classList.contains('gs') ? x.el : mineShortCard(x)); });
        mineShorts.hidden = !shorts.length;
        /* nothing out yet: no empty section, and no contents link pointing at it */
        var mineNone = !longs.length && !shorts.length;
        mine.style.display = mineNone ? 'none' : '';
        [].forEach.call(document.querySelectorAll('a[href="#' + mine.id + '"]'), function (a) {
          var li = a.closest ? a.closest('li') : null;
          (li || a).style.display = mineNone ? 'none' : '';
        });
      });
    });
  }

  /* ---------------------------------------------------------------- YouTube live */
  getJSON(FEED + 'live').then(function (d) {
    if (!d || !d.ok || !d.video || !YTID.test(String(d.video.id || ''))) return;
    var v = d.video, isLive = d.state === 'live';
    var watch = 'https://www.youtube.com/watch?v=' + v.id;
    var title = String(v.title || 'Live on YouTube').slice(0, 160);
    var start = v.start ? new Date(v.start) : null;
    if (!isLive) {
      if (d.state !== 'upcoming' || !start || isNaN(start.getTime())) return;
      if (start.getTime() < Date.now() - 3600e3) return;
      if (start.getTime() > Date.now() + 14 * 864e5) return;   /* announced once it is within two weeks */
    }
    /* a slot with data-match="ck3|crusader kings" only shows a stream whose title matches */
    var slots = all('[data-yt-live]').filter(function (box) {
      var m = box.getAttribute('data-match');
      if (!m) return true;
      try { return new RegExp(m, 'i').test(title); } catch (e) { return false; }
    });

    if (isLive) {
      /* the logo on every page: a red ring and a LIVE tag, the way YouTube marks
         a live channel. The logo itself becomes a link to the stream on YouTube;
         the word "Dlonem" next to it still goes home. */
      var brand = document.querySelector('.nav .brand');
      var logo = brand && brand.querySelector('img');
      var bar = brand && brand.parentNode;
      if (logo && bar && !bar.querySelector('.brand-live')) {
        brand.classList.add('is-live');
        var ring = el('a', 'brand-live');
        ring.href = watch;
        ring.rel = 'noopener';
        ring.title = 'Live now on YouTube: ' + title;
        ring.setAttribute('aria-label', 'Dlonem is live on YouTube: ' + title);
        ring.appendChild(el('span', 'bl-tag', 'LIVE'));
        bar.appendChild(ring);
        var place = function () {
          var a = logo.getBoundingClientRect(), b = bar.getBoundingClientRect();
          ring.style.left = (a.left - b.left) + 'px';
          ring.style.top = (a.top - b.top) + 'px';
          ring.style.width = a.width + 'px';
          ring.style.height = a.height + 'px';
        };
        place();
        addEventListener('resize', place);
        addEventListener('load', place);
        /* a late web-font swap or the bar re-wrapping moves the logo without a resize */
        if ('ResizeObserver' in window) new ResizeObserver(place).observe(bar);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
      }
      slots.forEach(function (box) {
        box.textContent = '';
        box.className = 'yt-live is-live ytl-big';
        if (!document.getElementById('live')) box.id = 'live';
        var player = el('div', 'ytl-player');
        var play = el('button', 'ytl-play');
        play.type = 'button';
        play.setAttribute('aria-label', 'Watch the live stream here: ' + title);
        var img = el('img');
        img.alt = '';
        img.decoding = 'async';
        img.onerror = function () {
          if (img.src.indexOf('hqdefault_live') > -1) img.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg';
          else img.remove();
        };
        img.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault_live.jpg';
        play.appendChild(img);
        play.appendChild(el('span', 'ytl-btn', 'Watch here'));
        /* the click loads YouTube's player and the viewer starts it with the player's own
           play button: YouTube adds no view for an embedded video that plays on its own */
        play.addEventListener('click', function () {
          var f = document.createElement('iframe');
          f.src = 'https://www.youtube-nocookie.com/embed/' + v.id + '?rel=0';
          f.title = title;
          f.allow = 'encrypted-media; picture-in-picture; fullscreen';
          f.setAttribute('allowfullscreen', '');
          f.referrerPolicy = 'strict-origin-when-cross-origin';
          player.textContent = '';
          player.appendChild(f);
        });
        player.appendChild(play);
        var info = el('div', 'ytl-info');
        info.appendChild(el('span', 'yt-live-tag', 'Live now'));
        info.appendChild(el('h2', 'ytl-title', title));
        var desc = String(v.description || '').trim();
        if (desc) info.appendChild(el('p', 'ytl-desc', desc.slice(0, 600)));
        var row = el('div', 'ytl-actions');
        var a = el('a', 'btn btn-solid ytl-go', 'Watch on YouTube');
        a.href = watch;
        a.rel = 'noopener';
        row.appendChild(a);
        info.appendChild(row);
        box.appendChild(player);
        box.appendChild(info);
        box.hidden = false;
      });
      return;
    }

    var when = '';
    try {
      when = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric',
        hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(start);
    } catch (e) { when = start.toUTCString(); }
    /* "today" / "tomorrow" / "in 3 days", by the visitor's own calendar */
    var now = new Date();
    var days = Math.round((new Date(start.getFullYear(), start.getMonth(), start.getDate()) -
      new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    if (days === 0) when += ' · today';
    else if (days === 1) when += ' · tomorrow';
    else if (days > 1) when += ' · in ' + days + ' days';
    slots.forEach(function (box) {
      box.textContent = '';
      box.className = 'yt-live is-next has-thumb';
      var a = el('a', 'yt-live-in');
      a.href = watch;
      a.rel = 'noopener';
      /* the stream's own thumbnail: the full-size one, else the standard one,
         else the card goes back to the plain text row */
      var th = el('span', 'yt-live-thumb');
      var img = el('img');
      img.alt = '';
      img.decoding = 'async';
      var plain = function () { th.remove(); box.classList.remove('has-thumb'); };
      img.onerror = function () {
        if (img.src.indexOf('maxresdefault') > -1) img.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg';
        else plain();
      };
      img.onload = function () { if (img.naturalWidth <= 120) plain(); };   /* YouTube's grey placeholder */
      img.src = 'https://i.ytimg.com/vi/' + v.id + '/maxresdefault.jpg';
      th.appendChild(img);
      a.appendChild(th);
      var body = el('span', 'yt-live-body');
      body.appendChild(el('span', 'yt-live-tag', 'Next live stream'));
      var txt = el('span', 'yt-live-txt');
      txt.appendChild(el('b', null, title));
      txt.appendChild(el('span', 'yt-live-when', when));
      body.appendChild(txt);
      body.appendChild(el('span', 'yt-live-go', 'Get notified on YouTube'));
      a.appendChild(body);
      box.appendChild(a);
      box.hidden = false;
    });
  });
})();
