/* Dlonem: the Steam shelf on /games/ (10 Dec 2026).

   The shelf is written into the page by claude-tools/build_search_pages.py and
   reads complete with no JavaScript: every game as a card with its Steam art
   and its price, and a row of spotlights. This file adds three things:

     chips       "All", "On sale", "On this page", "More favorites", "Under $20"
                 and a sort box. They only hide and reorder the cards.
     spotlights  the slides at the top ("Biggest sale right now", "Most played
                 right now", "Newest on the shelf", "Cheapest paid game here",
                 "Free to play"). Each is picked from the cards by the same
                 rules the builder used, so the written slides do not change
                 until the numbers do. js/carousel.js turns the strip into a
                 gallery that moves on by itself (and stops for reduced motion,
                 a hover, a touch or a click on its arrows).
     live        js/live.js refreshes each card's price and player count from
                 feed.dlonem.com/prices, writes them on the card (data-price,
                 data-before, data-off, data-players) and fires "steam:live".
                 The counts on the chips, the sort and the spotlights follow.
                 "Most played right now" exists only while Steam's counts are
                 under two hours old (live.js decides that).

   Nothing here asks the network for data. The only request it makes is for a
   wide Steam picture to sit behind a spotlight; if that fails the spotlight
   keeps its plain background. */
(function () {
  'use strict';

  var shelf = document.querySelector('[data-shelf]');
  if (!shelf) return;
  var grid = shelf.querySelector('.shelf-grid');
  var strip = shelf.querySelector('.spot-strip');
  var bar = shelf.querySelector('[data-shelf-bar]');
  var empty = shelf.querySelector('[data-shelf-empty]');
  var sortSel = shelf.querySelector('[data-shelf-sort]');
  if (!grid || !bar) return;

  var cards = [].slice.call(grid.querySelectorAll('.sg'));
  var order = cards.slice();   /* the written order */
  var chips = [].slice.call(bar.querySelectorAll('.shelf-chip'));
  var filter = 'all', sort = 'shelf', countedAt = null;
  var CDN = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/';

  function num(c, k) {
    var v = c.getAttribute('data-' + k);
    return v === null || v === '' || !isFinite(+v) ? null : +v;
  }
  function price(c) { return num(c, 'price'); }   /* null: free on Steam */
  function off(c) { return num(c, 'off') || 0; }
  function players(c) { return num(c, 'players'); }
  function money(c) { return '$' + Math.floor(c / 100) + '.' + ('0' + (c % 100)).slice(-2); }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function longDay(iso) {
    try {
      return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'));
    } catch (e) { return iso; }
  }

  /* ---------------------------------------------------------------- chips and sort */
  var FILTERS = {
    all: function () { return true; },
    sale: function (c) { return off(c) > 0; },
    page: function (c) { return c.getAttribute('data-group') === 'page'; },
    fav: function (c) { return c.getAttribute('data-group') === 'fav'; },
    under20: function (c) { var p = price(c); return p === null || p < 2000; }
  };
  function written(a, b) { return order.indexOf(a) - order.indexOf(b); }
  var SORTS = {
    shelf: written,
    low: function (a, b) { return (price(a) || 0) - (price(b) || 0) || written(a, b); },
    sale: function (a, b) { return off(b) - off(a) || written(a, b); },
    played: function (a, b) {
      var x = players(a), y = players(b);
      return (y === null ? -1 : y) - (x === null ? -1 : x) || written(a, b);
    }
  };

  function counts() {
    chips.forEach(function (ch) {
      var f = FILTERS[ch.getAttribute('data-filter')] || FILTERS.all;
      var s = ch.querySelector('[data-count]');
      if (s) s.textContent = cards.filter(f).length;
    });
  }

  function apply() {
    var f = FILTERS[filter] || FILTERS.all, shown = 0;
    cards.slice().sort(SORTS[sort] || written).forEach(function (c) {
      var on = f(c);
      c.hidden = !on;
      if (on) shown++;
      grid.appendChild(c);
    });
    if (empty) empty.hidden = shown > 0;
    chips.forEach(function (ch) {
      var on = ch.getAttribute('data-filter') === filter;
      ch.classList.toggle('is-on', on);
      ch.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  chips.forEach(function (ch) {
    ch.addEventListener('click', function () {
      filter = ch.getAttribute('data-filter');
      apply();
    });
  });
  if (sortSel) sortSel.addEventListener('change', function () { sort = sortSel.value; apply(); });

  /* ---------------------------------------------------------------- spotlights */
  var KEYS = ['sale', 'played', 'new', 'cheap', 'free'];
  var LABEL = { sale: 'Biggest sale right now', played: 'Most played right now', 'new': 'Newest on the shelf',
                cheap: 'Cheapest paid game here', free: 'Free to play' };

  /* the first card with the highest score; a card that scores null is not a candidate */
  function best(score) {
    var top = null, ts = null;
    order.forEach(function (c) {
      var s = score(c);
      if (s === null) return;
      if (ts === null || s > ts) { top = c; ts = s; }
    });
    return top;
  }
  function pick(key) {
    if (key === 'sale') return best(function (c) { return off(c) > 0 && price(c) !== null ? off(c) * 1e6 + ((num(c, 'before') || 0) - price(c)) : null; });
    if (key === 'played') return countedAt ? best(players) : null;
    if (key === 'new') return best(function (c) { var d = Date.parse(c.getAttribute('data-released') || ''); return isFinite(d) ? d : null; });
    if (key === 'cheap') return best(function (c) { var p = price(c); return p === null ? null : -p; });
    if (key === 'free') return best(function (c) { return c.getAttribute('data-price') === '' ? 1 : null; });
    return null;
  }
  function extra(key, c) {
    if (key === 'sale') return 'Usually ' + money(num(c, 'before')) + '.';
    if (key === 'played') return commas(players(c)) + ' playing, counted at ' + countedAt + '.';
    if (key === 'new') return 'On Steam since ' + longDay(c.getAttribute('data-released')) + '.';
    if (key === 'cheap') return 'The lowest price on the shelf today.';
    return 'It costs nothing to install.';
  }

  function part(tag, cls, text) {
    var e = document.createElement(tag);
    e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function newSlide(key) {
    var s = part('a', 'shot spot');
    s.setAttribute('data-spot', key);
    s.rel = 'noopener';
    var body = part('span', 'spot-body');
    body.appendChild(part('span', 'spot-kicker', LABEL[key]));
    body.appendChild(part('b', 'spot-name'));
    body.appendChild(part('span', 'spot-price'));
    body.appendChild(part('span', 'spot-extra'));
    body.appendChild(part('span', 'spot-cta', 'See it on Steam'));
    s.appendChild(part('span', 'spot-art'));
    s.appendChild(body);
    return s;
  }

  /* a wide Steam picture behind the slide, if Steam has one for the game */
  function backdrop(slide, id) {
    slide.style.removeProperty('--spot-bg');
    var im = new Image();
    im.onload = function () {
      if (slide.getAttribute('data-spot-app') === id) slide.style.setProperty('--spot-bg', 'url("' + im.src + '")');
    };
    im.src = CDN + id + '/library_hero.jpg';
  }

  function fill(slide, key, c) {
    var id = c.getAttribute('data-app') || '';
    if (!/^\d{1,9}$/.test(id)) return false;
    var link = c.querySelector('a'), name = c.querySelector('.sg-name'), cell = c.querySelector('.steam-now');
    if (!link || !name || !cell) return false;
    slide.href = 'https://store.steampowered.com/app/' + id + '/';
    if (slide.getAttribute('data-spot-app') !== id) {   /* another game takes this spotlight: its art */
      var art = slide.querySelector('.spot-art'), src = c.querySelector('.sg-art img');
      art.textContent = '';
      art.classList.toggle('no-art', !src);
      if (src) {
        var im = document.createElement('img');
        im.alt = ''; im.width = 460; im.height = 215; im.decoding = 'async';
        im.addEventListener('error', function () { art.classList.add('no-art'); im.remove(); });
        im.src = src.getAttribute('src');
        art.appendChild(im);
      }
      slide.setAttribute('data-spot-app', id);
    }
    if (slide.getAttribute('data-spot-bg') !== id) {    /* asked once per game */
      slide.setAttribute('data-spot-bg', id);
      backdrop(slide, id);
    }
    slide.querySelector('.spot-kicker').textContent = LABEL[key];
    slide.querySelector('.spot-name').textContent = name.textContent;
    var p = slide.querySelector('.spot-price');
    p.textContent = '';
    [].forEach.call(cell.childNodes, function (n) { p.appendChild(n.cloneNode(true)); });
    slide.querySelector('.spot-extra').textContent = extra(key, c);
    return true;
  }

  function spotlights() {
    if (!strip) return;
    var changed = false, prev = null;
    KEYS.forEach(function (key) {
      var c = pick(key), s = strip.querySelector('.spot[data-spot="' + key + '"]');
      if (!c) {
        if (s) { s.remove(); changed = true; }
        return;
      }
      if (!s) { s = newSlide(key); changed = true; }
      if (!fill(s, key, c)) {
        if (s.parentNode) { s.remove(); changed = true; }
        return;
      }
      var want = prev ? prev.nextSibling : strip.firstChild;
      if (want !== s) strip.insertBefore(s, want);
      prev = s;
    });
    /* js/carousel.js counts its dots from the strip as it is now, on resize */
    if (changed) { try { window.dispatchEvent(new Event('resize')); } catch (e) {} }
  }

  /* ---------------------------------------------------------------- live numbers */
  document.addEventListener('steam:live', function (ev) {
    countedAt = ev && ev.detail && typeof ev.detail.when === 'string' ? ev.detail.when : null;
    var sec = shelf.closest ? shelf.closest('section') : null;
    if (sec) sec.classList.add('is-live');
    var opt = sortSel ? sortSel.querySelector('option[value="played"]') : null;
    if (opt) opt.disabled = !(countedAt && cards.some(function (c) { return players(c) !== null; }));
    if (opt && opt.disabled && sort === 'played') { sort = 'shelf'; sortSel.value = 'shelf'; }
    counts();
    apply();
    spotlights();
  });

  bar.hidden = false;
  counts();
  apply();
  spotlights();
})();
