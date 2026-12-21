/* /games/battle-for-middle-earth/ only (claude-tools/build_bfme.py).
   Lights the "Pick your game" button for the band on screen, moves the page's accent colour with it,
   keeps the bar just under the site header, and draws the reading-progress line.
   With this file missing the page is unchanged: every band has its own colours in css/bfme.css. */
(function () {
  'use strict';
  var bands = [].slice.call(document.querySelectorAll('section.realm[data-realm]'));
  var bar = document.querySelector('.bfme-pick');
  if (!bands.length || !bar) return;
  var links = [].slice.call(bar.querySelectorAll('a[data-realm]'));
  var head = document.querySelector('header.nav');
  var line = document.createElement('div');
  line.className = 'bfme-progress';
  line.setAttribute('aria-hidden', 'true');
  document.body.appendChild(line);

  function top() {
    /* the header stops pinning on phones and when an ad sits inside it: then the bar sticks at the very top */
    var h = 0;
    if (head && getComputedStyle(head).position === 'sticky') h = head.getBoundingClientRect().height;
    var sub = document.querySelector('.subnav');
    if (sub && getComputedStyle(sub).position === 'sticky') h += sub.getBoundingClientRect().height;
    document.documentElement.style.setProperty('--bf-top', Math.round(h) + 'px');
    return h;
  }

  var current = null, ticking = false;
  function set(name) {
    if (name === current) return;
    current = name;
    if (name) document.body.setAttribute('data-realm', name); else document.body.removeAttribute('data-realm');
    links.forEach(function (a) {
      if (a.getAttribute('data-realm') === name) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  function read() {
    ticking = false;
    var mark = top() + bar.getBoundingClientRect().height + 40, found = null;
    bands.forEach(function (b) {
      var r = b.getBoundingClientRect();
      if (r.top <= mark && r.bottom > mark) found = b.getAttribute('data-realm');
    });
    set(found);
    var doc = document.documentElement, max = doc.scrollHeight - window.innerHeight;
    line.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0) + ')';
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(read); } }
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  window.addEventListener('load', ask);
  read();
})();
