/* Dlonem — sky of the day, and the calendar of the year.
   ------------------------------------------------------------------
   Runs in <head>, before anything is drawn, so a page opens in the
   right colours and never changes them in front of the visitor. It puts
   two kinds of class on <html>:
     sky-<name>      the banner's gradient (one custom property in style.css)
     season-<name>   the season, when there is one
   What a season adds on top of its colours (the string under the menu bar,
   snow, leaves, confetti, fireworks) is in js/seasons.js, and is only
   downloaded while a season is on.

   • THE DATES LIVE HERE AND NOWHERE ELSE. No year is written anywhere:
     every year runs the same days, and New Year reads its number off the
     visitor's own calendar (2027 now, 2028 from 28 December 2027).
   • With JS off, no class is set and the hero stays Deep Field — the
     house sky — because that is the :root default. Nothing to break.
   • Skies only re-point CSS variables, never `background` directly, so
     pages that paint their own hero (the Supernatural page) still win.
   • To see another day: add ?day=2027-10-31 to any address on the site.
     For midnight on New Year's Eve: ?day=2026-12-31&time=23:59

   To add a sky: add it to SKIES or a season below and add a matching
   `html.sky-<name>` rule in css/style.css. Nothing else to touch.
   ------------------------------------------------------------------ */
(function () {
  'use strict';

  /* a day with no season shows one of these, a different one each day */
  var SKIES = ['deep', 'longnight', 'ember', 'aurora', 'firstlight', 'moonrise'];

  /* [from month, from day, to month, to day, season, its skies, a string under
     the menu bar?] — the first match wins, and a range may run over the end of
     the year. Every season has a sky of its own, so no two look alike. */
  var SEASONS = [
    [12, 28,  1,  6, 'newyear',      ['midnight'],          1], /* gold string with the year on it, confetti, fireworks; winds down from 3 January */
    [ 2,  1,  2, 14, 'valentine',    ['rose'],              1], /* paper hearts and petals */
    [ 7,  1,  7,  4, 'fourth',       ['liberty'],           1], /* bunting and fireworks */
    [10, 15, 10, 31, 'halloween',    ['witching'],          1], /* pumpkin lanterns, bats, a few leaves */
    [11, 20, 11, 30, 'thanksgiving', ['harvest'],           1], /* a harvest string, late leaves */
    [ 9, 22, 11, 30, 'autumn',       ['ember', 'orchard'],  0], /* leaves that turn with the weeks; no string */
    [12, 15, 12, 27, 'christmas',    ['evergreen'],         1], /* snow, and coloured bulbs on pine */
    [12,  1, 12, 14, 'winter',       ['longnight'],         0]  /* snow */
  ];

  /* and a few plain days with a sky picked for them */
  var DATED = [
    [ 1,  7,  1, 15, 'longnight'],  /* deep winter — the mod's own season */
    [ 3, 19,  3, 22, 'firstlight'], /* spring equinox */
    [ 6, 19,  6, 22, 'aurora']      /* summer solstice */
  ];

  var root = document.documentElement, now = new Date(), q, t;
  try {
    q = /[?&]day=(\d{4})-(\d\d)-(\d\d)/.exec(location.search);
    t = /[?&]time=(\d\d):(\d\d)/.exec(location.search);
    if (q) now = new Date(+q[1], +q[2] - 1, +q[3], t ? +t[1] : now.getHours(), t ? +t[2] : now.getMinutes(), t ? 50 : now.getSeconds());
  } catch (e) {}

  function find(list) {
    var today = (now.getMonth() + 1) * 100 + now.getDate();
    for (var i = 0; i < list.length; i++) {
      var c = list[i], from = c[0] * 100 + c[1], to = c[2] * 100 + c[3];
      if (from <= to ? (today >= from && today <= to) : (today >= from || today <= to)) return c;
    }
    return null;
  }
  function row(season) {
    for (var i = 0; i < SEASONS.length; i++) if (SEASONS[i][4] === season) return SEASONS[i];
    return null;
  }

  /* put a season (or '' for none) and its sky on <html> */
  function show(season) {
    var r = row(season), dated = r ? null : find(DATED);
    var n = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 1)) / 86400000);
    var sky = r ? r[5][n % r[5].length] : dated ? dated[4] : SKIES[n % SKIES.length];
    var keep = root.className.split(/\s+/).filter(function (c) {
      return c && c !== 'has-lights' && !/^season-/.test(c) && (!/^sky-/.test(c) || /^sky-(day|dusk|night)$/.test(c));
    });
    keep.push('sky-' + sky);
    if (r) keep.push('season-' + season);
    if (r && r[6]) keep.push('has-lights');      /* its room is kept from the start, so nothing jumps when the string arrives */
    root.className = keep.join(' ');
  }

  var on = find(SEASONS), calendar = on ? on[4] : '', choice = '';
  try { choice = localStorage.getItem('dl-theme') || ''; } catch (e) {}       /* the visitor's own pick, from the gear in the menu bar */
  if (choice !== 'none' && !row(choice)) choice = 'auto';
  var opened = Date.now();
  window.dlYear = { calendar: calendar, choice: choice, show: show, at: function () { return new Date(now.getTime() + Date.now() - opened); } };
  show(choice === 'auto' ? calendar : choice === 'none' ? '' : choice);
})();
