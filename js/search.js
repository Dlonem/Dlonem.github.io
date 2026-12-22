/* search.js — site-wide search for dlonem.com.
   Loaded lazily by site.js the first time the magnifier is used, so it costs
   nothing on a normal page view. The index is a static JSON file generated at
   edit time (tools/build_search_index.py) — there is no third-party script and
   no request leaves the site. */
(function () {
  'use strict';

  /* no-cache: the browser asks GitHub whether the index changed (a 304 when it
     has not), so a page added today shows up today instead of whenever the old
     copy expires. */
  var INDEX_URL = '/search-index.json?v=2';

  /* Shown before anything is typed: the pages people actually arrive for,
     taken from Search Console (top pages by clicks, Oct 2026). */
  var POPULAR = [   /* Search Console's top pages by clicks, 17 Nov 2026 (the mod wikis lead), plus the newest guides */
    { k: 'Wiki', t: 'Supernatural wiki', u: '/mods/supernatural/wiki/' },
    { k: 'Wiki', t: 'The Long Night & Azor Ahai wiki', u: '/mods/the-long-night/wiki/' },
    { k: 'Mod', t: 'Supernatural', u: '/mods/supernatural/' },
    { k: 'Mod', t: 'The Long Night & Azor Ahai', u: '/mods/the-long-night/' },
    { k: 'Guide', t: 'CK3 mods not working?', u: '/ck3-mod-help/' },
    { k: 'Guide', t: 'WoW Forever dungeon guides', u: '/wow-forever/dungeons/' },
    { k: 'Guide', t: "WoW Forever beginner's guide", u: '/wow-forever/' },
    { k: 'Community', t: 'The Gray Company, a WoW Forever guild', u: '/community/the-gray-company/' }
  ];

  /* Words people type that a page's own text does not say, or does not say
     first. A hit here counts like a hit in the title. */
  var ALIASES = {
    '/wow-forever/dungeons/shadowfang-keep/': 'sfk shadowfang black tome',
    '/wow-forever/dungeons/city-of-dalaran/': 'cod dalaran sewer key lyn',
    '/wow-forever/dungeons/ruins-of-lordaeron/': 'rol lordaeron victor viktor crest',
    '/wow-forever/dungeons/gnomeregan/': 'gnomer gnome punch card workshop key',
    '/wow-forever/dungeons/excavation-site-wetlands/': 'wetlands excavation thelgen',
    '/wow-forever/dungeons/': 'dungeons dungeon instances instance guides',
    '/store/': 'store shop merch shirt shirts hoodie hoodies mug mugs tee buy spreadshirt',
    '/wow-forever/class-quiz/': 'quiz class picker which class should i play test',
    '/wow-forever/weapons/': 'weapon weapons skill skills trainer trainers master axe axes mace maces sword swords polearm polearms staff staves dagger daggers fist bow bows gun guns crossbow crossbows thrown wand wands buliwyf stonehand woo ping paladin rogue shaman',
    '/wow-forever/addons/': 'addons add-ons addon ui curseforge weakauras elvui',
    '/wow-forever/rulesets/': 'ruleset rulesets pvp hardcore roleplay rp-pvp server realm',
    '/wow-forever/name-reservation/': 'name names reservation reserve second surname character',
    '/wow-forever/': 'wow forever guide beginner beginners',
    '/games/': 'games recommended',
    '/games/g2a/': 'g2a keys key cheap steam safe legit gift activate',
    '/games/battle-for-middle-earth/': 'bfme bfme1 bfme2 rotwk lotr lord rings battle middle earth middle-earth witch king launcher aio',
    '/ck3/trade/': 'ck3 crusader kings trade trading merchant merchants routes route silk silver republic acumen',
    '/mods/the-long-night/which-mod/': 'long night mods which compare resurrected plus freeholder winter coming night king',
    '/mods/supernatural/which-mod/': 'vampire vampires werewolf werewolves lycan mods which compare princes darkness vampirism lycanthropy witchcraft inquisition',
    '/tech/ugreen-nas-drive-migration/': 'ugreen nas ugos migrate migration drives storage pool dxp4800 plex',
    '/community/the-gray-company/': 'guild grey gray company join',
    '/apps/': 'apps app android ios',
    '/mods/': 'mods mod ck3 crusader kings workshop',
    '/ck3-mod-help/': 'mods not working load order crash broken',
    '/news/': 'news patch notes changelog updates',
    '/legacy/': 'legacy history story origin name',
    '/about/': 'about thomas who contact',
    '/support/': 'support help bug email'
  };

  /* The same, for one section of a page: words that should land on that exact
     part. A hit here counts just above a hit in the section's own heading, so
     the section comes first under its page. */
  var SECALIASES = {
    '/games/battle-for-middle-earth/#the-short-answer': 'download downloads get',
    '/games/battle-for-middle-earth/#install-the-launcher': 'install installer installing setup launcher',
    '/games/battle-for-middle-earth/#the-battle-for-middle-earth': 'bfme1 first',
    '/games/battle-for-middle-earth/#the-battle-for-middle-earth-ii': 'bfme2 second',
    '/games/battle-for-middle-earth/#the-rise-of-the-witch-king': 'rotwk witch king witch-king witchking expansion',
    '/games/battle-for-middle-earth/#play-with-a-friend': 'multiplayer online friend friends hamachi gameranger lan host join room',
    '/games/battle-for-middle-earth/#co-op-campaign': 'coop co-op co op campaign custom games',
    '/games/battle-for-middle-earth/#co-op-campaign-crashes': 'coop co-op campaign crash crashes crashing crashed',
    '/games/battle-for-middle-earth/#cursor-clicks-in-the-wrong-place': 'cursor mouse pointer ghost click clicks resolution',
    '/games/battle-for-middle-earth/#windows-blocked-the-launcher': 'windows smart app control blocked removed defender'
  };

  /* A few searches deserve a better answer than "nothing matched". */
  var EGGS = [
    { re: /only ?fans?/, k: 'Members only', t: 'Dlonem: exclusive content',
      x: 'The good stuff. Subscribers only. You were warned.',
      u: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }
  ];
  var docs = null, loading = null, dlg = null, input = null, list = null,
      status = null, results = [], active = -1, lastFocus = null, tId = 0;

  /* ---------- index ---------- */
  function load() {
    if (loading) return loading;
    loading = fetch(INDEX_URL, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        docs = (j.docs || []).map(function (d) {
          d._t = d.t.toLowerCase();
          d._s = (d.s || '').toLowerCase();
          d._x = (d.x || '').toLowerCase();
          return d;
        });
        return docs;
      })
      .catch(function (e) { loading = null; throw e; });
    return loading;
  }

  /* ---------- typos ----------
     "vamprire" finds vampire: a word that appears nowhere in the index is
     swapped for the closest word that does (one edit for short words, two for
     long ones), and the status line says so. Built once, from the index. */
  var vocab = null;
  function buildVocab() {
    var seen = {}, out = [];
    docs.forEach(function (d) {
      var words = (d._t + ' ' + d._s + ' ' + d._x + ' ' + (ALIASES[(d.u || '').split('#')[0]] || '') + ' ' + (SECALIASES[d.u] || '')).split(/[^a-z0-9']+/);
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (w.length < 4) continue;
        if (seen[w]) seen[w]++; else { seen[w] = 1; out.push(w); }
      }
    });
    vocab = out.map(function (w) { return { w: w, n: seen[w] }; });
  }
  function edits(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], prev2 = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; var best = i;
      for (j = 1; j <= b.length; j++) {
        var c = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        var v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
        if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v; if (v < best) best = v;
      }
      if (best > max) return max + 1;
      var prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  function known(t) {
    for (var i = 0; i < docs.length; i++) {
      var d = docs[i];
      if (d._t.indexOf(t) > -1 || d._s.indexOf(t) > -1 || d._x.indexOf(t) > -1) return true;
      if (((ALIASES[(d.u || '').split('#')[0]] || '')).indexOf(t) > -1) return true;
      if ((SECALIASES[d.u] || '').indexOf(t) > -1) return true;
    }
    return false;
  }
  function nearest(t) {
    if (t.length < 4) return null;
    if (!vocab) buildVocab();
    var max = t.length < 6 ? 1 : 2, best = null, bestD = max + 1;
    for (var i = 0; i < vocab.length; i++) {
      var v = vocab[i], dd = edits(t, v.w, max);
      if (dd < bestD || (dd === bestD && best && v.n > best.n)) { best = v; bestD = dd; }
    }
    return best ? best.w : null;
  }
  function correct(terms) {
    var changed = false;
    var out = terms.map(function (t) {
      if (known(t)) return t;
      var n = nearest(t);
      if (n) { changed = true; return n; }
      return t;
    });
    return changed ? out : null;
  }

  /* ---------- scoring ----------
     Every term must appear somewhere in the entry (AND), which keeps a
     two-word query from returning everything that matched either word.
     Where it appears decides the rank. */
  function score(d, terms) {
    /* A section entry carries its page's title too. Scoring that title at full
       weight gave every section of a page an identical score — search "load
       order" and all eleven sections of the load-order guide tied, so the one
       actually about load order did not come first. For a section, the heading
       is the real title and the page title is only weak context. */
    var sec = !!d.s;
    var tHit  = sec ? 22 : 80,  tLead  = sec ? 30 : 120;
    var sHit  = 64,             sLead  = 92;
    var total = 0;
    var alias = ALIASES[(d.u || '').split('#')[0]] || '';
    var salias = sec ? (SECALIASES[d.u] || '') : '';

    for (var i = 0; i < terms.length; i++) {
      var t = terms[i], s = 0;
      var whole = new RegExp('(^|[^a-z0-9])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)');
      if (d._t.indexOf(t) === 0) s = tLead;
      else if (d._t.indexOf(t) > -1) s = tHit;
      if (sec) {
        if (d._s.indexOf(t) === 0) s = Math.max(s, sLead);
        else if (d._s.indexOf(t) > -1) s = Math.max(s, sHit);
      }
      if (!sec && whole.test(' ' + alias + ' ')) s = Math.max(s, 100);
      if (salias && whole.test(' ' + salias + ' ')) s = Math.max(s, 108);
      if (s === 0) {
        var at = d._x.indexOf(t);
        if (at < 0) return 0;                 // term missing entirely -> drop
        s = at < 400 ? 16 : 9;                // early in the text counts more
        var occ = d._x.split(t).length - 1;
        s += Math.min(occ, 6);
      }
      /* the whole word beats a word that merely contains it ("store" over "stored") */
      if (whole.test(d._t) || (sec && whole.test(d._s)) || whole.test(d._x)) s += 18;
      total += s;
    }
    return total;
  }

  function query(terms) {
    if (!terms.length) return [];
    var out = [];
    for (var i = 0; i < docs.length; i++) {
      var s = score(docs[i], terms);
      if (s > 0) out.push({ d: docs[i], s: s });
    }
    out.sort(function (a, b) { return b.s - a.s; });
    /* One block per page: the page itself first, then its best sections under
       it, so eleven hits on one guide read as one guide, not eleven pages. */
    var groups = [], byPage = {};
    out.forEach(function (r) {
      var key = r.d.u.split('#')[0];
      var g = byPage[key];
      if (!g) { g = byPage[key] = { key: key, best: r.s, page: null, secs: [] }; groups.push(g); }
      if (r.d.s) g.secs.push(r); else g.page = r;
      if (r.s > g.best) g.best = r.s;
    });
    groups.sort(function (a, b) { return b.best - a.best; });
    var flat = [];
    groups.slice(0, 8).forEach(function (g) {
      if (!g.page) {
        for (var k = 0; k < docs.length; k++) if (docs[k].u === g.key && !docs[k].s) { g.page = { d: docs[k], s: 0, implied: true }; break; }
      }
      if (g.page) { g.page.head = true; flat.push(g.page); }
      g.secs.slice(0, 3).forEach(function (r) { r.sub = true; flat.push(r); });
    });
    return flat;
  }

  /* ---------- snippet ---------- */
  function esc(s) {
    return s.replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function snippet(d, terms) {
    var x = d.x || '', lx = x.toLowerCase(), at = -1;
    for (var i = 0; i < terms.length; i++) {
      var p = lx.indexOf(terms[i]);
      if (p > -1 && (at < 0 || p < at)) { at = p; }
    }
    if (at < 0) { at = 0; }
    var start = Math.max(0, at - 70);
    if (start > 0) { var sp = x.indexOf(' ', start); if (sp > -1 && sp < start + 24) start = sp + 1; }
    var cut = x.slice(start, start + 200);
    if (start + 200 < x.length) cut = cut.replace(/\s+\S*$/, '') + '…';
    var html = esc(cut);
    terms.forEach(function (t) {
      if (!t) return;
      html = html.replace(new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark>$1</mark>');
    });
    return (start > 0 ? '…' : '') + html;
  }

  /* ---------- render ---------- */
  function option(i, d, snip, r) {
    var cls = r && r.sub ? ' class="ds-sub"' : (r && r.head ? ' class="ds-page"' : '');
    return '<li role="option" id="ds-o' + i + '" aria-selected="false"' + cls + '>' +
      '<a href="' + esc(d.u) + '" tabindex="-1"' + (r && r.sub ? ' title="' + esc(d.t + ': ' + d.s) + '"' : '') + '>' +
        (r && r.sub ? '' : '<span class="ds-kind">' + esc(d.k || '') + '</span>') +
        '<span class="ds-title">' + esc(d.s || d.t) + '</span>' +
        (snip ? '<span class="ds-snip">' + snip + '</span>' : '') +
      '</a></li>';
  }

  function render(q) {
    var terms = q.toLowerCase().split(/\s+/).filter(function (t) { return t.length > 1; });
    active = -1;
    list.hidden = false;
    if (!terms.length) {
      results = POPULAR.map(function (d) { return { d: d }; });
      list.innerHTML = '<li class="ds-head" role="presentation">Popular</li>' +
        POPULAR.map(function (d, i) { return option(i, d, ''); }).join('');
      status.textContent = '';
      return;
    }
    var lq = q.toLowerCase().replace(/\s+/g, ' ').trim();
    for (var e = 0; e < EGGS.length; e++) {
      if (EGGS[e].re.test(lq)) {
        results = [{ d: EGGS[e] }];
        list.innerHTML = option(0, EGGS[e], esc(EGGS[e].x));
        status.textContent = '1 result';
        return;
      }
    }
    if (!docs) { list.innerHTML = ''; status.textContent = 'Loading\u2026'; return; }
    results = query(terms);
    var fixed = null;
    if (!results.length) {
      fixed = correct(terms);
      if (fixed) { results = query(fixed); if (results.length) terms = fixed; else fixed = null; }
    }
    if (!results.length) {
      list.innerHTML = '<li class="ds-none">Nothing matched “' + esc(q) +
        '”. Try a single word — “dragonglass”, “load order”, “caffeine”.</li>';
      status.textContent = 'No results';
      return;
    }
    list.innerHTML = results.map(function (r, i) {
      return option(i, r.d, r.implied ? '' : snippet(r.d, terms), r);
    }).join('');
    var pages = results.filter(function (r) { return !r.sub; }).length;
    status.textContent = (fixed ? 'Showing results for \u201c' + fixed.join(' ') + '\u201d \u00b7 ' : '') + pages + (pages === 1 ? ' page' : ' pages');
  }

  function move(step) {
    if (!results.length) return;
    var items = list.querySelectorAll('li[role=option]');
    if (!items.length) return;
    if (active > -1 && items[active]) {
      items[active].classList.remove('on');
      items[active].setAttribute('aria-selected', 'false');
    }
    active += step;
    if (active < 0) active = items.length - 1;
    if (active >= items.length) active = 0;
    var el = items[active];
    el.classList.add('on');
    el.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', el.id);
    el.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- shell ---------- */
  function build() {
    dlg = document.createElement('div');
    dlg.className = 'ds';
    dlg.hidden = true;
    dlg.innerHTML =
      '<div class="ds-back" data-close></div>' +
      '<div class="ds-panel" role="dialog" aria-modal="true" aria-label="Search this site">' +
        '<div class="ds-bar">' +
          '<svg class="ds-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>' +
          '<input type="search" class="ds-input" autocomplete="off" autocorrect="off" spellcheck="false" ' +
            'placeholder="Search apps, mods, guides…" aria-label="Search this site" ' +
            'role="combobox" aria-expanded="true" aria-controls="ds-list" aria-autocomplete="list">' +
          '<button type="button" class="ds-x" data-close aria-label="Close search">Esc</button>' +
        '</div>' +
        '<ul class="ds-list" id="ds-list" role="listbox" aria-label="Search results" hidden></ul>' +
        '<p class="ds-hint">Every page on the site, plus every section of the Long Night wiki.</p>' +
        '<p class="ds-status" role="status" aria-live="polite"></p>' +
      '</div>';
    document.body.appendChild(dlg);
    input = dlg.querySelector('.ds-input');
    list = dlg.querySelector('.ds-list');
    status = dlg.querySelector('.ds-status');

    dlg.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { close(); return; }
      var a = e.target.closest('.ds-list a');
      if (a) close();                       // let the link navigate
    });
    input.addEventListener('input', function () {
      clearTimeout(tId);
      var v = input.value;
      tId = setTimeout(function () { render(v); }, 90);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') {
        var items = list.querySelectorAll('li[role=option] a');
        if (active > -1 && items[active]) { e.preventDefault(); items[active].click(); }
      } else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
  }

  function open() {
    if (!dlg) build();
    lastFocus = document.activeElement;
    dlg.hidden = false;
    document.documentElement.classList.add('ds-open');
    input.focus();
    input.select();
    status.textContent = '';
    render(input.value);                    // popular pages show at once
    load().then(function () {
      if (input.value) render(input.value);
    }).catch(function () {
      list.hidden = false;
      list.innerHTML = '<li class="ds-none">Search could not load. Use the menu to browse instead.</li>';
    });
  }

  function close() {
    if (!dlg || dlg.hidden) return;
    dlg.hidden = true;
    document.documentElement.classList.remove('ds-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* keep focus inside the dialog while it is open */
  document.addEventListener('focusin', function (e) {
    if (dlg && !dlg.hidden && !dlg.contains(e.target)) input.focus();
  });

  window.DlonemSearch = { open: open, close: close };
  open();     // site.js loads this file in response to a click, so open now
})();
