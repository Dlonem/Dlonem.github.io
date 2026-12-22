/* site.js — mobile menu + scroll reveal.
   Both are progressive enhancements. The <html class="js"> hook is set from
   here, so if this file fails to load nothing is ever left hidden. */
(function () {
  'use strict';
  var root = document.documentElement;
  /* '.js' is already set inline in <head> so the header never paints in its
     no-JS shape (that repaint was a 0.127 layout shift). '.js-ready' is set
     HERE, and only here, so the reveal animations can never hide content
     unless this file actually ran. */
  root.classList.add('js');
  root.classList.add('js-ready');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- stat pool ----------------
     .stats-pool holds more tiles than it shows; style.css shows the first
     six. Shuffling the order here, before anything else runs, changes which
     six a visit gets. live.js fills hidden tiles too, so every tile is
     current whenever it comes up. */
  [].slice.call(document.querySelectorAll('.stats-pool')).forEach(function (box) {
    var t = [].slice.call(box.children), i, j, x;
    for (i = t.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); x = t[i]; t[i] = t[j]; t[j] = x; }
    t.forEach(function (e) { box.appendChild(e); });
  });
  /* below this width the nav is the Menu drawer; must match the
     max-width:1040px queries in style.css */
  var BP = 1040;

  /* ---------------- mobile menu ---------------- */
  var header = document.querySelector('.nav');
  var list = header && header.querySelector('.nav-inner nav');
  if (header && list) {
    if (!list.id) list.id = 'site-menu';

    /* ---------------- site search ----------------
       Built here rather than in every page's markup, for the same reason the
       menu button is: one file to change instead of twenty, and no chance of
       the nav drifting apart between pages. search.js and the index are only
       fetched when someone actually searches. */
    var sBtn = document.createElement('button');
    sBtn.className = 'nav-search';
    sBtn.type = 'button';
    sBtn.setAttribute('aria-label', 'Search this site');
    sBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>' +
      '<span class="nav-search-t">Search</span>';
    list.parentNode.insertBefore(sBtn, list);

    var sLoaded = false;
    var openSearch = function () {
      if (window.DlonemSearch) { window.DlonemSearch.open(); return; }
      if (sLoaded) return;                 // already in flight
      sLoaded = true;
      var s = document.createElement('script');
      s.src = '/js/search.js?v=11';
      s.onerror = function () { sLoaded = false; };
      document.head.appendChild(s);        // search.js opens itself once parsed
    };
    sBtn.addEventListener('click', openSearch);

    /* "/" and ctrl/cmd-K are what people already press on a docs site. */
    document.addEventListener('keydown', function (e) {
      var t = e.target, tag = t && t.tagName;
      var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' ||
                   (t && t.isContentEditable);
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault(); openSearch(); return;
      }
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault(); openSearch();
      }
    });

    var btn = document.createElement('button');
    btn.className = 'nav-toggle';
    btn.type = 'button';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', list.id);
    btn.setAttribute('aria-label', 'Menu');
    btn.innerHTML = '<span class="bars" aria-hidden="true"><i></i><i></i><i></i></span><span>Menu</span>';
    list.parentNode.insertBefore(btn, list);

    /* (17 Dec 2026) The open menu floats under the bar. On iPhones an AdSense ad near the top of the page was drawn
       on top of it and covered the links. While it is open the header grows by the menu's height, so the page, and
       anything Google put in it, starts below the menu. The bar itself does not move. */
    var room = function () {
      header.style.paddingBottom = '';
      if (!header.classList.contains('is-open') || innerWidth > BP) return;
      /* only the room the menu still needs below whatever the header already holds (Google sometimes puts an ad in it).
         Layout positions, not on-screen ones: the menu slides down 8px as it opens, and that slide must not count. */
      var bar = list.offsetParent || list.parentNode;
      var need = bar.offsetTop + list.offsetTop + list.offsetHeight - header.clientHeight;
      if (need > 0) header.style.paddingBottom = Math.ceil(need) + 'px';
    };
    if (window.ResizeObserver) {
      var watch = new ResizeObserver(room);
      watch.observe(list);     /* a sub-list opening inside it */
      watch.observe(header);   /* something landing in the header */
    }
    var open = function (state) {
      header.classList.toggle('is-open', state);
      btn.setAttribute('aria-expanded', state ? 'true' : 'false');
      room();
    };
    btn.addEventListener('click', function () {
      open(btn.getAttribute('aria-expanded') !== 'true');
    });
    // a tap on any link closes it
    list.addEventListener('click', function (e) {
      if (e.target.closest('a')) open(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('is-open')) { open(false); btn.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (header.classList.contains('is-open') && !header.contains(e.target)) open(false);
    });
    // reopening at desktop width must not leave the menu stuck
    addEventListener('resize', function () {
      if (innerWidth > BP) open(false); else room();
    });

    /* ---------------- menus ----------------
       Apps, Mods, Games and Community each open a short menu, so someone who knows
       where they are going gets there in one move. The word itself still links
       to the hub page. The small arrow beside it opens the menu; on a desktop
       with a mouse, resting the pointer on the item opens it too. In the phone
       drawer the arrow expands the same list in place.

       Built here from this ONE list, like the search button, so the 30-odd
       navs can never drift apart. Edit a menu here and nowhere else. Icons are
       only fetched the first time a menu opens. */
    var I = '/assets/icons/news/';
    /* store chips: tagged the same way as the /thc/ smart links, so Play
       Console shows installs that came from this menu as source "menu" */
    var PLAY = function (id) {
      return 'https://play.google.com/store/apps/details?id=com.dlonem.' + id + '&referrer=' +
        encodeURIComponent('utm_source=menu&utm_medium=smartlink&utm_campaign=dlonem');
    };
    var APPSTORE_THC = 'https://apps.apple.com/app/thc-break-buddy/id6795227377';
    var MENUS = {
      apps: { items: [
        { t: 'THC Break Buddy', d: 'Tolerance break tracker', u: '/apps/thc-break-buddy/', i: I + 'thc.png',
          x: [['Android', PLAY('thcbreakbuddy'), 'Get it on Google Play'], ['iOS', APPSTORE_THC, 'Get it on the App Store']] },
        { t: 'Caffeine Break Buddy', d: 'Caffeine tracker and timeline', u: '/apps/caffeine-break-buddy/', i: I + 'caffeine.png',
          x: [['Android', PLAY('caffeinebreakbuddy'), 'Get it on Google Play']] },
        { t: 'Nicotine Break Buddy', d: 'Quit cigarettes, vapes and pouches', u: '/apps/nicotine-break-buddy/', i: I + 'nicotine.png',
          x: [['Android', PLAY('nicotinebreakbuddy'), 'Get it on Google Play']] },
        { t: 'Tiny Dragon Hoard', d: 'A cozy fantasy flight game', u: '/apps/tiny-dragon-hoard/', i: I + 'dragon.png',
          x: [['Android', PLAY('tinydragonhoard'), 'Get it on Google Play']] }
      ], foot: ['Guides to taking a break', '/apps/#guides'] },
      mods: { items: [
        { t: 'The Long Night & Azor Ahai', d: 'Submod for A Game of Thrones', u: '/mods/the-long-night/', i: I + 'long-night.png',
          x: [['Wiki', '/mods/the-long-night/wiki/'], ['Download', '/mods/the-long-night/download/']] },
        { t: 'Supernatural', d: 'Vampires, werewolves, witches', u: '/mods/supernatural/', i: I + 'spn.png',
          x: [['Wiki', '/mods/supernatural/wiki/'], ['Download', '/mods/supernatural/download/']] },
        { t: 'Compatibility Patch', d: 'Run both together with AGOT', u: '/mods/#the-compatibility-patch', i: I + 'patch.png' }
      ], foot: ['Mods not working? Start here', '/ck3-mod-help/'] },
      games: { items: [
        { t: 'Recommended games', d: 'What I play, and buying keys safely', u: '/games/', i: I + 'games.png',
          x: [['Heavy rotation', '/games/#in-heavy-rotation'], ['Steam prices', '/games/#steam-prices-now'], ['Buying keys', '/games/#buying-keys-without-getting-burned']] },
        { t: 'GTA 6 on PC', d: 'What is confirmed, and what is not', u: '/games/gta-6-pc/', i: I + 'menu-gta-6.png',
          x: [['My GTA 6 videos', '/games/gta-6-pc/#my-gta-6-videos']] },
        { t: 'Battle for Middle-earth', d: 'Install all three games today', u: '/games/battle-for-middle-earth/', i: I + 'menu-bfme.png',
          x: [['Fixes', '/games/battle-for-middle-earth/#fixes'], ['Play with a friend', '/games/battle-for-middle-earth/#play-with-a-friend']] },
        { t: 'World of Warcraft: Forever', d: 'Guides from my own runs', u: '/wow-forever/', i: I + 'menu-wow-forever.png',
          x: [['Dungeons', '/wow-forever/dungeons/'], ['Add-ons', '/wow-forever/addons/']] },
        { t: 'The Gray Company', d: 'Our WoW Forever guild', u: '/community/the-gray-company/', i: I + 'grey.png', dc: 'T6ZpuQBgWH' },
        { t: 'Crusader Kings III', d: 'Two mods and two guides', u: '/mods/', i: I + 'menu-ck3.png',
          x: [['Supernatural', '/mods/supernatural/'], ['The Long Night', '/mods/the-long-night/'], ['Trade', '/ck3/trade/']] }
      ], foot: ['All the WoW Forever guides', '/games/#wow-forever-guides'] },
      comm: { items: [
        { t: 'The Gray Company', d: 'Our WoW Forever guild', u: '/community/the-gray-company/', i: I + 'grey.png', dc: 'T6ZpuQBgWH',
          x: [['Guide', '/wow-forever/'], ['Classes', '/wow-forever/classes/'], ['Add-ons', '/wow-forever/addons/']] },
        { t: 'The Game Center', d: 'A gaming Discord since 2016', u: '/tgc/', i: I + 'tgc.png', dc: 'hvZGMeJhB7' },
        { t: "Dlonem's Den", d: 'My own server: games, tech, memes', u: '/community/#dlonems-den', i: I + 'den.png', dc: 'StACe9hVtT' },
        { t: 'The Long Night', d: 'Discord for the mod', u: '/community/#the-long-night-server', i: I + 'long-night.png', dc: 'PTJzPQbqG7' },
        { t: 'Supernatural', d: 'Discord for the mod', u: '/community/#supernatural-server', i: I + 'spn.png', dc: 'Efvd2B97xx' }
      ] }
    };
    var hoverOK = window.matchMedia ? matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };
    var wide = function () { return innerWidth > BP; };
    var menus = [];
    var esc = function (s) {
      return String(s).replace(/[&<>"]/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
    };
    var closeAll = function (except) {
      menus.forEach(function (m) { if (m !== except) m.set(false); });
    };

    /* ---------------- the section bar ----------------
       A second row under the menu bar listing the pages of the section you
       are in, with the current one marked, so the next page is one click.
       BARS is the one list: a page belongs to the bar whose link is the
       longest match for its address (/mods/supernatural/wiki/ picks the
       Supernatural bar, /mods/ the Crusader Kings bar), and the first bar
       wins a tie, so the specific bars sit above the general ones. The home
       page has none. The dropdown menus above keep only a couple of
       shortcuts each; the full list of a section's pages lives here.
       It scrolls away with the page; the menu bar itself is what follows you. */
    var BARS = [
      { t: 'WoW Forever', l: [['Overview', '/wow-forever/'], ['Dungeons', '/wow-forever/dungeons/'],
        ['Classes', '/wow-forever/classes/'], ['Class quiz', '/wow-forever/class-quiz/'], ['Weapons', '/wow-forever/weapons/'], ['Add-ons', '/wow-forever/addons/'],
        ['World PvP', '/wow-forever/world-pvp/'], ['Rulesets', '/wow-forever/rulesets/'], ['Names', '/wow-forever/name-reservation/'],
        ['Our guild', '/community/the-gray-company/']] },
      { t: 'Supernatural', l: [['Overview', '/mods/supernatural/'], ['Wiki', '/mods/supernatural/wiki/'], ['Download', '/mods/supernatural/download/'],
        ['Which mod?', '/mods/supernatural/which-mod/']] },
      { t: 'The Long Night', l: [['Overview', '/mods/the-long-night/'], ['Wiki', '/mods/the-long-night/wiki/'], ['Download', '/mods/the-long-night/download/'],
        ['Which mod?', '/mods/the-long-night/which-mod/']] },
      { t: 'Crusader Kings III', l: [['All mods', '/mods/'], ['Supernatural', '/mods/supernatural/'], ['The Long Night', '/mods/the-long-night/'],
        ['Trade explained', '/ck3/trade/'], ['Mods not working?', '/ck3-mod-help/']] },
      { t: 'Apps', l: [['All apps', '/apps/'], ['THC Break Buddy', '/apps/thc-break-buddy/'], ['Caffeine Break Buddy', '/apps/caffeine-break-buddy/'],
        ['Nicotine Break Buddy', '/apps/nicotine-break-buddy/'], ['Tiny Dragon Hoard', '/apps/tiny-dragon-hoard/']] },
      { t: 'Taking a break', l: [['Tolerance break', '/tolerance-break/'], ['Caffeine break', '/caffeine-break/'],
        ['Quitting nicotine', '/quit-nicotine/'], ['The apps', '/apps/']] },
      { t: 'Community', l: [['All communities', '/community/'], ['The Gray Company', '/community/the-gray-company/'], ['The Game Center', '/tgc/'],
        ["Dlonem's Den", '/community/#dlonems-den'], ['The Long Night', '/community/#the-long-night-server'], ['Supernatural', '/community/#supernatural-server']] },
      { t: 'Games', l: [['Recommended games', '/games/'], ['Buying on G2A', '/games/g2a/'], ['GTA 6 on PC', '/games/gta-6-pc/'], ['Battle for Middle-earth', '/games/battle-for-middle-earth/'], ['WoW Forever', '/wow-forever/'], ['Crusader Kings III', '/mods/']] },
      { t: 'Tech', l: [['Moving to a new UGREEN NAS', '/tech/ugreen-nas-drive-migration/']] },
      { t: 'News', l: [['Latest', '/news/'], ['2025', '/news/2025/'], ['2024', '/news/2024/'], ['2023', '/news/2023/'], ['2022', '/news/2022/']] },
      { t: 'Dlonem', l: [['About', '/about/'], ['Legacy', '/legacy/'], ['Store', '/store/'], ['Support', '/support/'], ['Privacy', '/privacy/']] }
    ];
    (function () {
      var here = location.pathname, found = null, best = -1, cur = -1;
      if (here === '/' || here === '/index.html') return;
      BARS.forEach(function (b) {
        b.l.forEach(function (s, n) {
          if (here.indexOf(s[1]) === 0 && s[1].length > best) { best = s[1].length; found = b; cur = n; }
        });
      });
      if (!found) return;
      var bar = document.createElement('nav');
      bar.className = 'subnav';
      bar.setAttribute('aria-label', found.t);
      bar.innerHTML = '<div class="subnav-inner"><span class="subnav-t">' + esc(found.t) + '</span>' +
        found.l.map(function (s, n) {
          return '<a href="' + esc(s[1]) + '"' + (n === cur ? ' aria-current="page"' : '') + '>' + esc(s[0]) + '</a>';
        }).join('') + '</div>';
      header.parentNode.insertBefore(bar, header.nextSibling);
      var on = bar.querySelector('[aria-current]');
      if (on && on.offsetLeft + on.offsetWidth > bar.clientWidth) bar.querySelector('.subnav-inner').scrollLeft = on.offsetLeft - 20;
    })();

    [].slice.call(list.querySelectorAll('a[data-p]')).forEach(function (a) {
      var key = a.getAttribute('data-p'), cfg = MENUS[key];
      if (!cfg) return;
      var item = document.createElement('div');
      item.className = 'nav-item';
      a.parentNode.insertBefore(item, a);
      item.appendChild(a);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-caret';
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', 'nm-' + key);
      btn.setAttribute('aria-label', a.textContent.replace(/\s+/g, ' ').trim() + ' menu');
      btn.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';
      item.appendChild(btn);
      /* the page's own section: one pill around the word AND its arrow, in the
         page's theme colour (each themed page styles a.active itself) */
      if (a.classList.contains('active')) {
        item.classList.add('is-active');
        try { item.style.setProperty('--nav-active-ink', getComputedStyle(a).color); } catch (e) {}
      }

      var here = location.pathname;
      var html = '<ul>' + cfg.items.map(function (it) {
        var cur = it.u.indexOf('#') < 0 && it.u === here ? ' aria-current="page"' : '';
        var x = it.x ? '<span class="nm-x">' + it.x.map(function (s) {
          var ext = /^https?:/.test(s[1]);
          return '<a href="' + esc(s[1]) + '"' + (s[1] === here ? ' aria-current="page"' : '') +
            (ext ? ' rel="noopener" class="nm-store" aria-label="' + esc(it.t + ': ' + s[2]) + '"' : '') +
            '>' + esc(s[0]) + '</a>';
        }).join('') + '</span>' : '';
        return '<li><a class="nm-link" href="' + esc(it.u) + '"' + cur + '>' +
          '<img alt="" width="34" height="34" decoding="async" data-src="' + esc(it.i) + '"' +
          (it.dc ? ' data-discord-icon="' + esc(it.dc) + '" data-size="64"' : '') + '>' +
          '<span class="nm-t">' + esc(it.t) + '</span><span class="nm-d">' + esc(it.d) + '</span></a>' + x + '</li>';
      }).join('') + '</ul>' +
        (cfg.foot ? '<a class="nm-foot" href="' + esc(cfg.foot[1]) + '">' + esc(cfg.foot[0]) + ' &rarr;</a>' : '');
      var panel = document.createElement('div');
      panel.className = 'nav-menu';
      panel.id = 'nm-' + key;
      panel.hidden = true;
      panel.innerHTML = html;
      item.appendChild(panel);

      var m = { byHover: false };
      var place = function () {
        panel.style.removeProperty('--nm-shift');
        if (!wide()) return;
        var r = panel.getBoundingClientRect(), vw = document.documentElement.clientWidth;
        if (r.right > vw - 12) panel.style.setProperty('--nm-shift', (vw - 12 - r.right) + 'px');
        else if (r.left < 12) panel.style.setProperty('--nm-shift', (12 - r.left) + 'px');
      };
      m.set = function (on) {
        if (on === !panel.hidden) return;
        if (on) {
          [].slice.call(panel.querySelectorAll('img[data-src]')).forEach(function (img) {
            img.src = img.getAttribute('data-src');
            img.removeAttribute('data-src');
          });
          closeAll(m);
          panel.hidden = false;
          /* an App Store chip in this menu: live.js greys it out if Apple has the app unlisted */
          if (window.DlonemAppStore && panel.querySelector('a[href*="apps.apple.com/"]')) window.DlonemAppStore(panel);
          item.classList.add('is-open');
          place();
        } else {
          panel.hidden = true;
          item.classList.remove('is-open');
          m.byHover = false;
        }
        btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      };
      menus.push(m);

      btn.addEventListener('click', function () {
        // a click on an arrow the pointer already opened keeps it open
        if (!panel.hidden && m.byHover) { m.byHover = false; return; }
        m.set(panel.hidden);
      });
      var tOpen = 0, tShut = 0;
      item.addEventListener('mouseenter', function () {
        if (!hoverOK.matches || !wide()) return;
        clearTimeout(tShut);
        if (panel.hidden) tOpen = setTimeout(function () { m.set(true); m.byHover = true; }, 110);
      });
      item.addEventListener('mouseleave', function () {
        if (!hoverOK.matches || !wide()) return;
        clearTimeout(tOpen);
        tShut = setTimeout(function () { m.set(false); }, 260);
      });
      item.addEventListener('focusout', function (e) {
        if (wide() && e.relatedTarget && !item.contains(e.relatedTarget)) m.set(false);
      });
      item.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); m.set(false); btn.focus(); }
        else if (e.key === 'ArrowDown' && e.target === btn) {
          e.preventDefault(); m.set(true);
          var first = panel.querySelector('a'); if (first) first.focus();
        }
      });
    });
    if (menus.length) {
      document.addEventListener('click', function (e) {
        if (!e.target.closest || !e.target.closest('.nav-item')) closeAll();
      });
      var wasWide = wide();
      addEventListener('resize', function () {
        if (wide() !== wasWide) { wasWide = wide(); closeAll(); }
      });
    }
  }

  /* ---------------- keep the menu bar on one row ----------------
     On a desktop the logo, search, gear and every link share one row. A
     longer Join button (the guild page, the mod pages) or a new link can
     push the last items onto a second row, which is the bug this guards
     against: if the links have wrapped below the logo, the bar switches to
     a tighter size (.nav-fit in style.css) and checks again. Measured after
     the webfont loads and on every resize; the drawer below BP is left alone. */
  (function () {
    var nav = document.querySelector('.nav'), links = nav && nav.querySelector('.nav-inner nav'),
        brand = nav && nav.querySelector('.brand');
    if (!links || !brand) return;
    var wrapped = function () {
      return links.getBoundingClientRect().top > brand.getBoundingClientRect().bottom - 4;
    };
    /* first the long Join buttons swap to their short label (data-short on
       the guild and mod pages), so every page keeps the same type size; only
       if that is not enough does the whole bar tighten */
    var join = links.querySelector('a.join[data-short]'), long = join && join.textContent;
    var fit = function () {
      nav.classList.remove('nav-fit');
      if (join) join.textContent = long;
      if (innerWidth <= BP) return;
      if (join && wrapped()) join.textContent = join.getAttribute('data-short');
      if (wrapped()) nav.classList.add('nav-fit');
    };
    /* the gear is added further down this file, so measure just before the
       first paint, once everything in the bar exists */
    if (window.requestAnimationFrame) requestAnimationFrame(fit); else fit();
    var t = 0;
    addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fit, 80); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    addEventListener('load', fit);
  })();

  /* ---------------- ad placements ----------------
     Only pages that declare a .adslot pay for this request. */
  if (document.querySelector('.adslot')) {
    var a = document.createElement('script');
    a.src = '/js/ads.js?v=2';
    a.defer = true;
    document.head.appendChild(a);
  }

  /* ---------------- visit counts and the cookie choice ----------------
     Cloudflare Web Analytics sets no cookies and counts every visit: page views and where visits come from.
     dlonem.com is served by GitHub, not through Cloudflare, so this is Cloudflare's beacon with the site token.
     Google Analytics adds time on page, returning visitors and which pages earn. It sets cookies, so it loads
     only after "Accept all". "Necessary only" keeps it off and (through the one-line script in the head of
     every ad page) asks Google for ads that are not personalized. The choice stays in this browser
     ('dl-consent'); the privacy page's button reopens the panel. It sits above the scroll reveal on purpose:
     that section returns early and anything after it may never run. */
  var CF_TOKEN = 'ab5f6e0a28584cdaa0044d4d1703f071';
  var GA_ID = 'G-7C8P2K0B1P';
  if (CF_TOKEN && !document.querySelector('script[data-cf-beacon]')) {
    var cfb = document.createElement('script');
    cfb.type = 'module';                      /* as in Cloudflare's own snippet */
    cfb.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    cfb.setAttribute('data-cf-beacon', JSON.stringify({ token: CF_TOKEN }));
    document.head.appendChild(cfb);
  }
  (function () {
    var KEY = 'dl-consent';
    var get = function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
    var put = function (v) { try { localStorage.setItem(KEY, v); } catch (e) {} };
    var loadGA = function () {
      if (!GA_ID || window.__dlGA) return;
      window.__dlGA = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', GA_ID);
      var g = document.createElement('script');
      g.async = true;
      g.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
      document.head.appendChild(g);
    };
    var clearGA = function () {
      window['ga-disable-' + GA_ID] = true;
      var host = location.hostname.replace(/^www\./, '');
      document.cookie.split(';').forEach(function (c) {
        var n = c.split('=')[0].trim();
        if (n === '_ga' || n.indexOf('_ga_') === 0) {
          ['', '; domain=' + host, '; domain=.' + host].forEach(function (d) {
            document.cookie = n + '=; Max-Age=0; path=/' + d;
          });
        }
      });
    };
    var panel = null;
    var shut = function () {
      if (panel) { panel.parentNode.removeChild(panel); panel = null; }
      root.classList.remove('has-consent');
    };
    var choose = function (v) {
      var was = get();
      put(v);
      shut();
      if (v === 'all') { loadGA(); return; }
      clearGA();
      if (was === 'all') location.reload();   /* Google Analytics and personalized ads were on for this page */
    };
    var el = function (tag, cls, text) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text) e.textContent = text;
      return e;
    };
    var open = function () {
      if (panel) return;
      panel = el('section', 'consent');
      panel.setAttribute('role', 'region');
      panel.setAttribute('aria-label', 'Cookie choice');
      panel.appendChild(el('p', 'consent-t', 'Cookies'));
      panel.appendChild(el('p', 'consent-p', 'I use Google Analytics to see which pages help people. It sets cookies only if you choose Accept all. '
        + 'The ads here come from Google, and Necessary only asks Google not to personalize them.'));
      var row = el('div', 'consent-b');
      var no = el('button', 'consent-no', 'Necessary only');
      var yes = el('button', 'consent-yes', 'Accept all');
      no.type = yes.type = 'button';
      no.addEventListener('click', function () { choose('necessary'); });
      yes.addEventListener('click', function () { choose('all'); });
      var more = el('a', 'consent-a', 'Privacy policy');
      more.href = '/privacy/#analytics';
      row.appendChild(no); row.appendChild(yes); row.appendChild(more);
      panel.appendChild(row);
      document.body.appendChild(panel);
      root.classList.add('has-consent');
    };
    var now = get();
    if (now === 'all') loadGA();
    else if (now !== 'necessary') open();
    [].slice.call(document.querySelectorAll('[data-consent-open]')).forEach(function (b) {
      b.hidden = false;
      b.addEventListener('click', function () { shut(); open(); });
    });
  })();

  /* the live parts of the site (numbers, Discord counts and icons, the YouTube
     live notice) live in one file, loaded here so every page gets it. It must stay ABOVE the scroll
     reveal: that section returns early (reduced motion, no observer, a page
     with nothing to reveal), and anything after it would never run. */
  (function () {
    if (document.querySelector('script[src^="/js/live.js"]')) return;
    var s = document.createElement('script');
    s.src = '/js/live.js?v=20';
    s.async = true;
    document.body.appendChild(s);
  })();

  /* ---------------- the sky and the season ----------------
     The hero (the banner at the top of every page) follows the visitor's own
     clock and calendar, with nothing fetched. By the hour: a sun glow that
     crosses the banner from left (6 am) to right (6 pm), clouds by day and
     stars only after dusk. By the date: a season, see SEASONS.
     All CSS (.sky-* and .season-* in style.css); the moving parts sit out under
     prefers-reduced-motion. Dates and hours live here and nowhere else. */
  (function () {
    var hero = document.querySelector('main .hero');
    var root = document.documentElement;
    var d = new Date(), m = d.getMonth() + 1, day = d.getDate(), h = d.getHours() + d.getMinutes() / 60;
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* the hour */
    var light = h < 5 || h >= 20 ? 0 : h < 7 ? (h - 5) / 2 : h < 18 ? 1 : 1 - (h - 18) / 2;
    root.classList.add(light >= 0.85 ? 'sky-day' : light > 0.15 ? 'sky-dusk' : 'sky-night');
    if (hero && light > 0) {
      var sun = document.createElement('span');
      sun.className = 'sun';
      sun.setAttribute('aria-hidden', 'true');
      sun.style.left = Math.round(Math.min(Math.max((h - 6) / 12, 0), 1) * 100) + '%';
      sun.style.opacity = light.toFixed(2);
      hero.appendChild(sun);
      /* by day the stars give way to a few slow clouds; they thin out at dusk */
      if (!still) for (var c = 0; c < 5; c++) {
        var cl = document.createElement('span');
        cl.className = 'cloud';
        cl.style.top = (6 + c * 16 + Math.random() * 8).toFixed(0) + '%';
        cl.style.width = (160 + Math.random() * 220).toFixed(0) + 'px';
        cl.style.animationDuration = (160 + Math.random() * 120).toFixed(0) + 's';
        cl.style.animationDelay = (-Math.random() * 280).toFixed(0) + 's';
        cl.style.opacity = (light * (0.2 + Math.random() * 0.14)).toFixed(2);
        cl.setAttribute('aria-hidden', 'true');
        hero.appendChild(cl);
      }
    }

    /* the date: [fromMonth, fromDay, toMonth, toDay, name] — first match wins */
    var SEASONS = [
      [12, 28,  1,  2, 'newyear'],     /* confetti */
      [ 2,  1,  2, 14, 'valentine'],   /* hearts */
      [ 7,  1,  7,  4, 'fourth'],      /* fireworks */
      [10, 15, 10, 31, 'halloween'],   /* orange, a few leaves */
      [11, 20, 11, 30, 'thanksgiving'],/* leaves, and warm lights under the menu bar */
      [ 9, 22, 11, 30, 'autumn'],      /* leaves */
      [12, 15, 12, 27, 'christmas'],   /* snow, the snowbank, and coloured lights; 1-14 Dec is winter */
      [12,  1,  1,  6, 'winter']       /* snow, and a snowbank that grows to Christmas */
    ];
    var today = m * 100 + day, calendar = '';
    for (var i = 0; i < SEASONS.length && !calendar; i++) {
      var s = SEASONS[i], from = s[0] * 100 + s[1], to = s[2] * 100 + s[3];
      if (from <= to ? (today >= from && today <= to) : (today >= from || today <= to)) calendar = s[4];
    }

    /* ---- the visitor's own choice (the gear in the menu bar) ----
       'auto' follows the calendar above. Kept in this browser's localStorage,
       sent nowhere. dl-fx = '0' stops the falling leaves and snow only. */
    var PICK = [['auto', 'Auto'], ['autumn', 'Autumn'], ['thanksgiving', 'Thanksgiving'],
                ['christmas', 'Christmas'], ['winter', 'Winter'], ['none', 'Plain']];
    var NAMES = { newyear: 'New Year', valentine: 'Valentine’s', fourth: 'Fourth of July', halloween: 'Halloween',
                  thanksgiving: 'Thanksgiving', autumn: 'autumn', christmas: 'Christmas', winter: 'winter' };
    var get = function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
    var set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
    var choice = get('dl-theme') || 'auto', fx = get('dl-fx') !== '0';
    var ok = false;
    for (var p = 0; p < PICK.length; p++) if (PICK[p][0] === choice) ok = true;
    if (!ok) choice = 'auto';

    var made = [], raf = 0, timer = 0;        /* everything a season adds, so a new pick can take it away */
    var add = function (parent, el) { el.setAttribute('aria-hidden', 'true'); parent.appendChild(el); made.push(el); return el; };

    function clear() {
      made.forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
      made = [];
      if (raf) cancelAnimationFrame(raf);
      if (timer) clearInterval(timer);
      raf = timer = 0;
      root.className = root.className.replace(/\s*\bseason-[a-z]+\b/g, '').replace(/\s*\bhas-lights\b/g, '');
      document.body.style.paddingBottom = '';
    }

    function drop(cls, n, text, size) {
      if (!hero) return;
      for (var k = 0; k < n; k++) {
        var f = document.createElement('span');
        f.className = cls;
        f.style.left = Math.round(Math.random() * 100) + '%';
        f.style.animationDuration = (8 + Math.random() * 10).toFixed(1) + 's';
        f.style.animationDelay = (-Math.random() * 18).toFixed(1) + 's';
        f.style.opacity = (0.4 + Math.random() * 0.5).toFixed(2);
        var px = size[0] + Math.random() * (size[1] - size[0]);
        if (text) { f.textContent = text; f.style.fontSize = px.toFixed(0) + 'px'; }
        else { f.style.width = px.toFixed(0) + 'px'; f.style.height = (px * 0.45).toFixed(0) + 'px'; }
        if (cls === 'confetti') f.style.background = ['#FF5C7A', '#FFD166', '#4FD1C5', '#8FA3DF', '#fff'][k % 5];
        add(hero, f);
      }
    }

    /* Leaves and snow fall down the whole window, not just the banner. One
       canvas under the menu bar that ignores the mouse. Nothing is ever drawn
       over an advert: the ad boxes are measured twice a second and any flake
       inside one is skipped. Stops while the tab is in the background. */
    function fall(kind, n, fast) {
      if (still || !fx) return;
      var cv = add(document.body, document.createElement('canvas'));
      cv.className = 'fx-fall';
      var ctx = cv.getContext('2d');
      if (!ctx) return;
      var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), ads = [];
      var size = function () {
        W = innerWidth; H = innerHeight;
        cv.width = W * dpr; cv.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      size();
      addEventListener('resize', size);
      if (W < 700) n = Math.round(n * 0.5);
      var LEAF = kind === 'halloween' ? ['#FF8A2A', '#B5407A', '#E0661F'] : ['#F2A541', '#C8521E', '#E07B2A', '#D9A030'];
      var bits = [];
      for (var k = 0; k < n; k++) bits.push({
        x: Math.random(), y: Math.random(), r: kind === 'snow' ? 1.3 + Math.random() * 2.3 : 6 + Math.random() * 6,
        v: (kind === 'snow' ? 22 : 30) + Math.random() * 34, a: Math.random() * 6.28, w: 0.4 + Math.random() * 1.1,
        o: 0.55 + Math.random() * 0.4, c: LEAF[k % LEAF.length]
      });
      var measure = function () {
        ads = [].slice.call(document.querySelectorAll('ins.adsbygoogle, .google-auto-placed, .adslot.is-filled')).map(function (el) {
          return el.getBoundingClientRect();
        }).filter(function (r) { return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < H; });
      };
      measure();
      timer = setInterval(measure, 500);
      var last = 0;
      var frame = function (t) {
        raf = requestAnimationFrame(frame);
        if (document.hidden) { last = 0; return; }
        var dt = last ? Math.min((t - last) / 1000, 0.05) : 0;
        last = t;
        ctx.clearRect(0, 0, W, H);
        for (var k = 0; k < bits.length; k++) {
          var b = bits[k];
          b.y += b.v * (fast ? 2.6 : 1) * dt / H;
          b.a += b.w * dt;
          if (b.y > 1.03) { b.y = -0.03; b.x = Math.random(); }
          var x = b.x * W + Math.sin(b.a) * (kind === 'snow' ? 14 : 30) - (fast ? b.y * 120 : 0), y = b.y * H, hit = false;
          for (var j = 0; j < ads.length && !hit; j++) {
            var r = ads[j];
            hit = x > r.left - 14 && x < r.right + 14 && y > r.top - 14 && y < r.bottom + 14;
          }
          if (hit) continue;
          ctx.globalAlpha = b.o;
          if (kind === 'snow') {
            ctx.beginPath(); ctx.arc(x, y, b.r, 0, 6.2832);
            ctx.fillStyle = '#D9E3FC'; ctx.fill();
            ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(104,134,216,.42)'; ctx.stroke();   /* so it reads on the pale sections too */
          } else {
            ctx.save(); ctx.translate(x, y); ctx.rotate(b.a);
            ctx.beginPath(); ctx.moveTo(-b.r, 0);
            ctx.quadraticCurveTo(0, -b.r * 0.75, b.r, 0); ctx.quadraticCurveTo(0, b.r * 0.75, -b.r, 0);
            ctx.fillStyle = b.c; ctx.fill();
            ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(90,30,0,.35)';
            ctx.beginPath(); ctx.moveTo(-b.r, 0); ctx.lineTo(b.r, 0); ctx.stroke();
            ctx.restore();
          }
        }
        ctx.globalAlpha = 1;
      };
      raf = requestAnimationFrame(frame);
    }

    /* a string of bulbs that hangs under the menu bar and follows it down the page */
    function lights(colours) {
      var nav = document.querySelector('.nav');
      if (!nav) return;
      var row = add(nav, document.createElement('div'));
      row.className = 'lights';
      var n = Math.ceil((nav.clientWidth || innerWidth) / 44) + 1;
      for (var k = 0; k < n; k++) {
        var b = document.createElement('i');
        b.style.left = (k * 44 + 17) + 'px';
        b.style.color = colours[(k * 7 + (k % 3)) % colours.length];
        b.style.animationDelay = (-Math.random() * 4).toFixed(2) + 's';
        b.style.animationDuration = (2.6 + Math.random() * 2.2).toFixed(2) + 's';
        row.appendChild(b);
      }
      root.classList.add('has-lights');
    }

    function snowbank() {
      var bank = add(document.body, document.createElement('span'));
      bank.className = 'snowbank snowbank-page';
      var grown = 6 + Math.round(Math.min(m === 12 ? day : 25, 25) * 0.6);
      if (innerWidth < 700) grown = Math.min(grown, 12);
      bank.style.height = grown + 'px';
      document.body.style.paddingBottom = grown + 'px';     /* so the last line of the footer clears it */
    }

    function apply() {
      clear();
      var season = choice === 'auto' ? calendar : choice === 'none' ? '' : choice;
      if (!season) return;
      root.classList.add('season-' + season);
      if (season === 'winter' || season === 'christmas') {
        var storm = choice === 'auto' && m === 12 && day >= 21 && day <= 25;   /* a proper snowfall for Christmas week */
        if (storm) root.classList.add('season-storm');
        fall('snow', storm ? 90 : 46, storm);
        snowbank();
        if (season === 'christmas') lights(['#FF4D5E', '#34D17A', '#FFC83D', '#4DA3FF', '#FF7AD9']);
      } else if (season === 'autumn') fall('leaf', 16);
      else if (season === 'thanksgiving') { fall('leaf', 16); lights(['#FFB347', '#FF8A3D', '#FFD98A', '#F0652B']); }
      else if (season === 'halloween') fall('halloween', 10);
      else if (still) return;
      else if (season === 'valentine') drop('heart', 12, '♥', [12, 24]);
      else if (season === 'newyear') drop('confetti', 36, '', [8, 14]);
      else if (season === 'fourth' && hero) {
        for (var b = 0; b < 6; b++) {
          var fw = document.createElement('span');
          fw.className = 'firework';
          fw.style.left = (10 + Math.random() * 80).toFixed(0) + '%';
          fw.style.top = (12 + Math.random() * 50).toFixed(0) + '%';
          fw.style.animationDelay = (b * 1.4 + Math.random()).toFixed(1) + 's';
          fw.style.color = ['#FF5C7A', '#fff', '#6FA8FF'][b % 3];
          add(hero, fw);
        }
      }
    }
    apply();

    /* ---- the gear: pick a theme, or switch the falling bits off ----
       Built here for the same reason the search button is: one file, and the
       navs cannot drift apart. */
    var sBtn = document.querySelector('.nav-inner .nav-search');
    if (!sBtn) return;
    var wrap = document.createElement('span');
    wrap.className = 'nav-gear';
    var gear = document.createElement('button');
    gear.type = 'button';
    gear.setAttribute('aria-label', 'Theme and effects');
    gear.setAttribute('aria-expanded', 'false');
    gear.setAttribute('aria-controls', 'theme-pop');
    gear.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/>' +
      '<path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/></svg>';
    var pop = document.createElement('div');
    pop.className = 'theme-pop';
    pop.id = 'theme-pop';
    pop.hidden = true;
    wrap.appendChild(gear);
    wrap.appendChild(pop);
    sBtn.parentNode.insertBefore(wrap, sBtn.nextSibling);

    function draw() {
      var auto = calendar ? 'Today: ' + NAMES[calendar] : 'Nothing on today';
      pop.innerHTML = '<p class="tp-h">Theme</p>' + PICK.map(function (o) {
        return '<button type="button" class="tp-o tp-' + o[0] + '" data-theme="' + o[0] + '" aria-pressed="' + (o[0] === choice) + '">' +
          '<i></i><span>' + o[1] + (o[0] === 'auto' ? '<small>' + auto + '</small>' : '') + '</span></button>';
      }).join('') +
        '<p class="tp-h">Effects</p>' +
        '<button type="button" class="tp-o tp-fx" data-fx="1" aria-pressed="' + fx + '"><i></i><span>Falling leaves and snow' +
        (still ? '<small>Off: your device asks for less motion</small>' : '') + '</span></button>' +
        '<p class="tp-n">Saved in this browser only.</p>';
    }
    function open(on) {
      if (on) draw();
      pop.hidden = !on;
      gear.setAttribute('aria-expanded', on ? 'true' : 'false');
    }
    gear.addEventListener('click', function (e) { e.stopPropagation(); open(pop.hidden); });
    pop.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      if (b.getAttribute('data-fx')) { fx = !fx; set('dl-fx', fx ? '1' : '0'); }
      else { choice = b.getAttribute('data-theme'); set('dl-theme', choice); }
      apply();
      draw();
    });
    document.addEventListener('click', function () { if (!pop.hidden) open(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !pop.hidden) { open(false); gear.focus(); }
    });
  })();

  /* ---------------- the store nudge ----------------
     Someone on their fifth page here has probably not seen that there is a
     store. One small card, bottom corner, once; a tap on either button and it
     never comes back. Counted in localStorage, nothing sent anywhere. */
  (function () {
    var KEY_SEEN = 'dl-pages', KEY_DONE = 'dl-nudge';
    var path = location.pathname;
    if (path.indexOf('/store/') === 0) { try { localStorage.setItem(KEY_DONE, '1'); } catch (e) {} return; }
    var seen = 0, done = '';
    try { done = localStorage.getItem(KEY_DONE) || ''; seen = (parseInt(localStorage.getItem(KEY_SEEN), 10) || 0) + 1; localStorage.setItem(KEY_SEEN, String(seen)); } catch (e) { return; }
    if (done || seen < 5) return;
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
    function finish() { try { localStorage.setItem(KEY_DONE, '1'); } catch (e) {} if (card.parentNode) card.parentNode.removeChild(card); }
    var card = el('aside', 'nudge'); card.setAttribute('aria-label', 'The Dlonem store');
    var p = el('p'); p.appendChild(el('b', '', 'There is a store now.'));
    p.appendChild(document.createTextNode('Shirts, hoodies and mugs with the Dlonem mark, printed to order. Each one helps keep the mods and apps free.'));
    var row = el('div', 'nudge-row');
    var go = el('a', 'btn btn-solid', 'Have a look'); go.href = '/store/'; go.addEventListener('click', finish);
    var no = el('button', '', 'Not now'); no.type = 'button'; no.addEventListener('click', finish);
    row.appendChild(go); row.appendChild(no); card.appendChild(p); card.appendChild(row);
    setTimeout(function () { if (!root.hasAttribute('data-wn')) document.body.appendChild(card); }, 6000);   // one card a page
  })();

  /* ---------------- new since your last visit ----------------
     Someone coming back after a week or more gets one small card, bottom
     corner, a few seconds after the page opens, listing the news posts dated
     after the last ones they saw. It shows once: after it has been on screen,
     those posts count as seen, so it does not follow them from page to page.
     It reads news/latest.json, which build_news.py writes from the news posts,
     so only things that get a post show here, never small fixes. Never on
     /news/, never while the cookie panel is open, and never on the same page
     as the store nudge.
     Personal order: with "Accept all", each page read adds one to what it is
     about (Supernatural, The Long Night, CK3, WoW Forever, The Gray Company,
     GTA 6, each app). A post about something read scores 3 a page; a post in
     the same family (a Supernatural post for someone who reads the CK3 trade
     guide) scores 1 a page. Highest score first, then newest. With no counts
     (a new reader, or "Necessary only", which keeps none and clears them) it
     is simply newest first. Kept in localStorage under dl-visit (when they
     were last here, the newest post already seen, the counts). Nothing is
     sent anywhere. (18 Dec 2026) */
  (function () {
    var KEY = 'dl-visit', AWAY = 7 * 864e5, now = Date.now(), path = location.pathname;
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    function day(ms) { var d = new Date(ms); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    function said(iso) { var p = iso.split('-'); return (+p[2]) + ' ' + MONTHS[+p[1] - 1]; }
    // what a page is about, most specific first; GROUP puts related ones in one family
    var KEYS = [[/^\/(mods\/supernatural|supernatural)\b/, 'spn'], [/^\/mods\/the-long-night\b/, 'tln'],
      [/^\/(mods|ck3|ck3-mod-help)\b/, 'ck3'], [/^\/wow-forever\b/, 'wow'],
      [/^\/(gray|grey|graycompany|greycompany|gray-company|grey-company|community\/the-gr[ae]y-company)\b/, 'grey'],
      [/^\/games\/gta-6/, 'gta'], [/^\/(apps\/thc-break-buddy|thc)\b/, 'thc'],
      [/^\/(apps\/caffeine-break-buddy|caffeine|caffeine-break)\b/, 'caffeine'],
      [/^\/(apps\/nicotine-break-buddy|nicotine|quit-nicotine)\b/, 'nicotine'],
      [/^\/(apps\/tiny-dragon-hoard|dragon)\b/, 'tdh'], [/^\/apps\b/, 'apps']];
    var GROUP = { spn: 'ck3', tln: 'ck3', ck3: 'ck3', wow: 'wow', grey: 'wow', gta: 'gta',
      thc: 'apps', caffeine: 'apps', nicotine: 'apps', tdh: 'apps', apps: 'apps' };
    var topic = '';
    for (var i = 0; i < KEYS.length && !topic; i++) if (KEYS[i][0].test(path)) topic = KEYS[i][1];
    var counting = false;
    try { counting = localStorage.getItem('dl-consent') === 'all'; } catch (e) {}
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    var ok = s && typeof s === 'object' && typeof s.last === 'number' && /^\d{4}-\d\d-\d\d$/.test(s.since || '');
    var away = ok ? now - s.last : 0, before = ok ? s.last : now;
    if (!ok) s = { last: now, since: day(now), t: {} };
    s.last = now;
    if (!s.t || typeof s.t !== 'object' || !counting) s.t = {};           // counts only with Accept all
    if (topic && counting) s.t[topic] = Math.min((+s.t[topic] || 0) + 1, 9999);
    var onNews = path.indexOf('/news/') === 0;
    if (onNews && day(now) > s.since) s.since = day(now);                 // reading the news already
    function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
    save();
    if (!ok || away < AWAY || onNews || !window.fetch) return;            // only after a week or more away
    root.setAttribute('data-wn', '');                                     // the store nudge sits this page out
    fetch('/news/latest.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var posts = (j && j.posts || []).filter(function (x) {
        return x && /^\d{4}-\d\d-\d\d$/.test(x.d) && x.d > s.since && typeof x.t === 'string' && /^\/[^\/]/.test(x.u || '');
      });
      if (!posts.length) return;
      posts.forEach(function (x) {
        var ks = Array.isArray(x.i) ? x.i : [], sc = 0;
        Object.keys(s.t).forEach(function (k) {
          var n = +s.t[k] || 0;
          if (ks.indexOf(k) > -1) sc += 3 * n;                              // about what they read
          else if (GROUP[k] && ks.some(function (q) { return GROUP[q] === GROUP[k]; })) sc += n;   // same family
        });
        x.sc = sc;
      });
      posts.sort(function (a, b) { return b.sc - a.sc || (a.d < b.d ? 1 : a.d > b.d ? -1 : 0); });
      var newest = posts.reduce(function (m, x) { return x.d > m ? x.d : m; }, '');
      function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
      function close() { if (card.parentNode) card.parentNode.removeChild(card); }
      var card = el('aside', 'nudge whatsnew'); card.setAttribute('aria-label', 'New since your last visit');
      var p = el('p'); p.appendChild(el('b', '', 'New since your last visit'));
      p.appendChild(document.createTextNode('You were last here on ' + said(day(before)) + '.'));
      var ul = el('ul', 'wn-list');
      var max = matchMedia('(max-width: 600px)').matches ? 2 : 3;          // a phone gets a shorter card
      posts.slice(0, max).forEach(function (x) {
        var li = el('li'), a = el('a', '', x.t); a.href = x.u; a.addEventListener('click', close);
        li.appendChild(el('span', 'wn-p', (x.p || '') + (x.v ? ' ' + x.v : '') + ' \u00b7 ' + said(x.d)));
        li.appendChild(a); ul.appendChild(li);
      });
      var row = el('div', 'nudge-row');
      if (posts.length > max) { var more = el('a', 'wn-more', 'See ' + (posts.length - max) + ' more on the news page'); more.href = '/news/'; more.addEventListener('click', close); row.appendChild(more); }
      var no = el('button', 'btn btn-solid', 'Got it'); no.type = 'button'; no.addEventListener('click', close); row.appendChild(no);
      card.appendChild(p); card.appendChild(ul); card.appendChild(row);
      setTimeout(function () {
        // not over the cookie panel or another card; the posts count as seen once it is really on screen
        if (document.querySelector('.nudge') || root.classList.contains('has-consent')) return;
        document.body.appendChild(card);
        if (newest > s.since) { s.since = newest; save(); }
      }, 4000);
    }).catch(function () {});
  })();

  /* ---------------- scroll reveal ---------------- */
  var targets = [].slice.call(document.querySelectorAll(
    'main section .section-head, main .cards > *, main .stats > *, main .tiles > *,' +
    'main .twocol > *, main .feats > *, main .roost > *, main .days > *, main .loop > *,' +
    'main .modcard, main .patch, main .prose, main .faq, main .warn, main .kinds > *'
  ));
  if (!targets.length) return;

  if (reduce || !('IntersectionObserver' in window)) return; // leave everything visible

  targets.forEach(function (el) { el.classList.add('reveal'); });

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      var el = entry.target;
      // stagger siblings so a row of cards cascades instead of popping at once
      var sibs = el.parentNode ? [].slice.call(el.parentNode.children).filter(function (c) {
        return c.classList && c.classList.contains('reveal');
      }) : [];
      var i = sibs.indexOf(el);
      el.style.setProperty('--d', (i > 0 ? Math.min(i, 5) * 70 : 0) + 'ms');
      el.classList.add('in');
      io.unobserve(el);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });

  targets.forEach(function (el) { io.observe(el); });

  /* IntersectionObserver only fires on elements that actually intersect. Jump
     straight down the page — an in-page anchor, End, a restored scroll position
     — and everything skipped over would stay invisible. This sweep catches any
     target that is now at or above the fold, and unhooks itself once they are
     all shown. */
  var sweeping = false;
  function sweep() {
    sweeping = false;
    var left = 0;
    targets.forEach(function (el) {
      if (el.classList.contains('in')) return;
      if (el.getBoundingClientRect().top < innerHeight) {
        el.style.setProperty('--d', '0ms');
        el.classList.add('in');
        io.unobserve(el);
      } else { left++; }
    });
    if (!left) removeEventListener('scroll', onScroll);
  }
  function onScroll() {
    if (sweeping) return;
    sweeping = true;
    requestAnimationFrame(sweep);
  }
  addEventListener('scroll', onScroll, { passive: true });

  /* last-ditch: never leave content invisible, whatever went wrong */
  setTimeout(function () {
    targets.forEach(function (el) {
      if (!el.classList.contains('in')) { el.style.setProperty('--d', '0ms'); el.classList.add('in'); }
    });
  }, 8000);

  /* anything already on screen at load reveals immediately, no delay */
  requestAnimationFrame(function () {
    targets.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.92) { el.style.setProperty('--d', '0ms'); el.classList.add('in'); io.unobserve(el); }
    });
  });
})();

/* ---------------------------------------------------------------- section links
   Every section that has an address (main section[id], and h3[id] entries in the
   wikis) gets a small link button after its heading. On a phone it opens the share
   sheet; elsewhere it copies the section's address and says so. Nothing is added
   without JS, and the address in the bar is updated without scrolling. */
(function () {
  var main = document.querySelector('main');
  if (!main) return;
  var ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"/></svg>';
  var touch = window.matchMedia && matchMedia('(hover: none)').matches;
  function add(h, id) {
    if (!h || !id || h.querySelector('.hlink')) return;
    /* the wikis already print a "#" link in each heading: give that one the
       copy behaviour and add nothing beside it */
    var b = h.querySelector('a.anc');
    if (b) { if (b.getAttribute('data-hl')) return; b.setAttribute('data-hl', '1'); b.setAttribute('aria-label', 'Copy a link to this section'); }
    else {
      b = document.createElement('button');
      b.type = 'button'; b.className = 'hlink';
      b.setAttribute('aria-label', 'Copy a link to this section');
      b.innerHTML = ICON;
      h.appendChild(b);
    }
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var url = location.origin + location.pathname + '#' + id;
      try { history.replaceState(null, '', '#' + id); } catch (x) {}
      function done(msg) {
        b.setAttribute('data-done', msg);
        setTimeout(function () { b.removeAttribute('data-done'); }, 1800);
      }
      if (touch && navigator.share) {
        navigator.share({ title: (h.textContent || '').replace(/#\s*$/, '').trim(), url: url }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { done('Link copied'); }, function () { done('Link is in the address bar'); });
      } else { done('Link is in the address bar'); }
    });
  }
  main.querySelectorAll('section[id]').forEach(function (sec) { add(sec.querySelector('h2'), sec.id); });
  main.querySelectorAll('h3[id]').forEach(function (h) { add(h, h.id); });
})();
