/* Dlonem — /wow-forever/weapons/ only. The page reads completely without this:
   every class card, weapon row and trainer card is written into the HTML.

   [data-wpn-filter="<grid id>"]  buttons with data-wpn="<weapon id>" or "all".
   Picking a weapon dims the class cards that can't use it (their data-wpns
   list), marks the matching chip on the cards that can, and says who can in
   #wpn-note. "All" puts everything back. */
(function () {
  'use strict';
  if (!document.querySelector) return;
  function all(sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); }

  all('[data-wpn-filter]').forEach(function (bar) {
    var grid = document.getElementById(bar.getAttribute('data-wpn-filter'));
    if (!grid) return;
    var note = document.getElementById('wpn-note');
    var cards = all('[data-wpns]', grid);
    var btns = all('button[data-wpn]', bar);
    bar.hidden = false;

    function names(list) {
      if (list.length < 2) return list.join('');
      return list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
    }

    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var w = b.getAttribute('data-wpn'), can = [];
        btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        cards.forEach(function (c) {
          var has = w === 'all' || (' ' + c.getAttribute('data-wpns') + ' ').indexOf(' ' + w + ' ') > -1;
          c.classList.toggle('is-dim', !has);
          all('.wpn', c).forEach(function (chip) {
            chip.classList.toggle('is-hit', w !== 'all' && chip.getAttribute('href') === '#' + w);
          });
          if (has && w !== 'all') {
            var h = c.querySelector('h3');
            if (h) can.push(h.textContent);
          }
        });
        if (note) {
          note.textContent = w === 'all' ? '' :
            (can.length ? names(can) + (can.length === 1 ? ' is the only class that can use ' : ' can use ') : 'No class can use ') +
            b.textContent.toLowerCase() + '.';
        }
      });
    });
  });
})();
