/* Dlonem — what a season adds to the page.
   ------------------------------------------------------------------
   site.js downloads this only while a season is on (or when a visitor picks
   one from the gear). The dates and the skies are in js/sky.js.

     snowfall()   turning flakes that settle; with a mouse, a snowball to throw
     fall()       leaves, confetti, petals: real shapes that tumble, and a few
                  that come to rest along the bottom of the window
     fireworks()  behind the banner's words
     garland()    the string under the menu bar, one design per season
     lights()     the Christmas one: coloured bulbs on pine

   House rules, checked by claude-tools/verify_seasons.py:
   • The falling things sit under the menu bar and under the game demo, and
     never catch the mouse.
   • Nothing is drawn over an advert or a video.
   • A visitor whose device asks for less motion, or who switched the effects
     off, gets a still page: the string stays, nothing falls.
   • Past the banner, where people are reading, most of the falling stops.
   • All drawn here, for this site. No pictures to download.
   ------------------------------------------------------------------ */
(function () {
  'use strict';

  var TAU = 6.2832, root = document.documentElement;
  var hero, d, still, fx, small;            /* set by start() */
  var made = [], undo = [], raf = 0;        /* everything a season adds, so the next pick can take it away */
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var add = function (parent, el) { el.setAttribute('aria-hidden', 'true'); parent.appendChild(el); made.push(el); return el; };
  var on = function (el, name, fn) { el.addEventListener(name, fn); undo.push(function () { el.removeEventListener(name, fn); }); };

  function stop() {
    undo.forEach(function (f) { f(); });
    made.forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
    if (raf) cancelAnimationFrame(raf);
    made = []; undo = []; raf = 0;
    root.classList.remove('season-storm');
    document.body.style.paddingBottom = '';
  }

  /* one see-through canvas over the window, under the menu bar */
  function sheet(cls) {
    var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    if (!ctx) return null;
    add(document.body, cv);
    cv.className = 'fx-fall ' + cls;
    return { cv: cv, ctx: ctx };
  }

  /* What the weather must never be drawn over: adverts, and anything playing
     in a frame (the videos). Looked up twice a second, re-measured on scroll. */
  var calm = false;
  var KEEP_CLEAR = 'ins.adsbygoogle, .google-auto-placed, .adslot.is-filled, main iframe';
  function keepClear(ctx) {
    var els = [], rects = [], sy = -1, n = 0;
    function look() { els = [].slice.call(document.querySelectorAll(KEEP_CLEAR)); sy = -1; }
    look();
    var t = setInterval(look, 500);
    undo.push(function () { clearInterval(t); });
    return function () {
      if (sy !== scrollY || !(n++ % 30)) {
        sy = scrollY;
        rects = els.map(function (el) { return el.getBoundingClientRect(); }).filter(function (r) {
          return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
        });
      }
      rects.forEach(function (r) { ctx.clearRect(r.left - 2, r.top - 2, r.width + 4, r.height + 4); });
    };
  }

  /* ------------------------------------------------------------------
     Shapes, shared by what falls and what hangs. Ten units from the middle
     to the edge, tip up, stem down. [outline, veins]
     ------------------------------------------------------------------ */
  function both(half) {            /* the right half, mirrored: x,y pairs from the tip to the stem */
    var p = half.split(' ').map(function (s) { return s.split(',').map(Number); });
    var l = p.slice(1, -1).reverse().map(function (q) { return [-q[0], q[1]]; });
    return 'M' + p.concat(l).map(function (q) { return q[0] + ' ' + q[1]; }).join('L') + 'Z';
  }
  var ART = {
    maple: [both('0,-10 1.5,-7.3 3.1,-8 2.6,-3.9 5.1,-6.4 5.7,-5 9,-5.5 7.9,-2.9 9.7,-1.7 5.6,1.7 6.2,3.6 .5,2.9 .7,9.4 0,9.6'),
            'M0 3V-7.4M0 2.6L6.6-3.4M0 2.6L-6.6-3.4M0 2.7L4.4 2.6M0 2.7L-4.4 2.6'],
    oak:   ['M0-10C2.2-9.8 3-8 2.2-6.4C4.4-6.8 5.4-4.6 3.6-3C6-2.8 6.4-.2 4-.1C6 1 5.4 3.6 2.8 3.2C2 4.8 1 5.4.5 6L.6 10H-.6L-.5 6C-1 5.4-2 4.8-2.8 3.2C-5.4 3.6-6 1-4-.1C-6.4-.2-6-2.8-3.6-3C-5.4-4.6-4.4-6.8-2.2-6.4C-3-8-2.2-9.8 0-10Z',
            'M0 7V-8M0-3.4L2.6-5.4M0-3.4L-2.6-5.4M0 0L3.6-1.6M0 0L-3.6-1.6M0 3L3.2 1.8M0 3L-3.2 1.8'],
    birch: ['M0-10C1.6-7.4 5.8-4.6 5.8-.4C5.8 3 3 5 .5 5.6L.5 10H-.5L-.5 5.6C-3 5-5.8 3-5.8-.4C-5.8-4.6-1.6-7.4 0-10Z',
            'M0 7V-8M0-3L3-5.2M0-3L-3-5.2M0 .2L4.4-2.4M0 .2L-4.4-2.4M0 3.2L3.8 1.2M0 3.2L-3.8 1.2'],
    ginkgo:['M.4 9.8L.5 3.4C4 2.6 8.6 0 9.8-3.6C7.6-6.6 3.6-7.8.9-7.4L0-3.4L-.9-7.4C-3.6-7.8-7.6-6.6-9.8-3.6C-8.6 0-4 2.6-.5 3.4L-.4 9.8Z',
            'M.4 3L2.4-6.6M.4 3L5.4-5.4M.5 3L8-3.4M-.4 3L-2.4-6.6M-.4 3L-5.4-5.4M-.5 3L-8-3.4'],
    petal: ['M0 8C-5.6 5-7.2-1.4-4.2-6C-2.8-8-1-7.4 0-6C1-7.4 2.8-8 4.2-6C7.2-1.4 5.6 5 0 8Z', 'M0 6.4C-.4 2-.4-1-.2-3.6M-1.2 5C-2.6 2.4-3.2 0-3-2.4M1.2 5C2.6 2.4 3.2 0 3-2.4'],
    heart: ['M0 9C-7.6 3.4-9.6-.6-9-4.2C-8.4-7.6-3.2-9 0-4.4C3.2-9 8.4-7.6 9-4.2C9.6-.6 7.6 3.4 0 9Z', ''],
    bat:   ['M0-3.2L1-4.8L1.7-3C4-5 7-5.2 10-3.6C8.2-2.8 7.8-1.2 7.6.4C6.2-.7 5-.4 4.2 1C3-.2 2 .3 0 3.6C-2 .3-3-.2-4.2 1C-5-.4-6.2-.7-7.6.4C-7.8-1.2-8.2-2.8-10-3.6C-7-5.2-4-5-1.7-3L-1-4.8Z', '']
  };

  /* fall colours by the week: green and yellow first, red and gold at the peak, then rust and brown */
  function leafColours() {
    var t = (d.getMonth() + 1) * 100 + d.getDate();
    if (t >= 901 && t <= 1010) return ['#A9B44A', '#DDBB3C', '#EFA63A', '#7F9A3E', '#E07B2A'];
    if (t >= 1106 && t <= 1215) return ['#D9893A', '#C65F28', '#E8B352', '#B4512B', '#CF9A45'];
    return ['#E04A2F', '#F08A24', '#F2B33A', '#CF3A30', '#E8702A'];
  }

  /* ------------------------------------------------------------------
     Leaves, confetti and petals. Each shape is drawn once, front and back,
     then only stamped, so a frame costs next to nothing. They rock from side
     to side and turn over as they come down. Some come to rest on the bottom
     edge, lie there a while and fade; a quick pass of the mouse kicks them up.
     ------------------------------------------------------------------ */
  var FALLING = {
    leaf:     { n: 18, art: ['maple', 'oak', 'maple', 'birch', 'maple', 'ginkgo', 'maple', 'oak', 'maple', 'birch'], size: [1.05, 1.7], v: [26, 48], rock: [26, 46], turn: [.5, 1.3], spin: .25, rest: [14, 34], lie: 9 },
    haunt:    { n: 11, art: ['oak', 'maple', 'birch'], size: [1, 1.5], v: [26, 46], rock: [26, 46], turn: [.5, 1.3], spin: .25, rest: [14, 30], lie: 6, bats: 3,
                colours: ['#C9561C', '#6E3A8E', '#8C3B1E', '#4B2A63'] },
    petal:    { n: 20, art: ['petal', 'petal', 'petal', 'heart'], size: [.7, 1.1], v: [22, 40], rock: [24, 44], turn: [.7, 1.6], spin: .3, rest: [12, 26], lie: 9,
                colours: ['#F27A9B', '#D92B4B', '#FFC2D0', '#E8507A'] },
    confetti: { n: 54, paper: true, size: [1, 1.5], v: [46, 92], rock: [14, 34], turn: [2.4, 6], spin: .9, rest: [7, 18], lie: 16,
                colours: ['#FFD166', '#FF5C7A', '#4FD1C5', '#8FA3DF', '#FFFFFF', '#E9BE5A'] }
  };

  /* one shape in one colour, twice: its lit side and its shaded side */
  function cut(kind, colour, scale, dpr, paper) {
    var R = (paper ? 9.5 : 11.5) * scale, side = [];
    for (var back = 0; back < 2; back++) {
      var c = document.createElement('canvas');
      c.width = c.height = Math.ceil(R * 2 * dpr);
      var g = c.getContext('2d');
      g.setTransform(dpr * scale, 0, 0, dpr * scale, R * dpr, R * dpr);
      g.lineJoin = g.lineCap = 'round';
      if (paper) {
        g.fillStyle = g.strokeStyle = colour;
        if (kind === 0) g.fillRect(-2.6, -5, 5.2, 10);
        else if (kind === 1) g.fillRect(-3.4, -3.4, 6.8, 6.8);
        else if (kind === 2) { g.beginPath(); g.arc(0, 0, 3.3, 0, TAU); g.fill(); }
        else {                                                         /* a curl of ribbon */
          g.lineWidth = 2.1; g.beginPath(); g.moveTo(-1.8, -7.6);
          for (var s = 0; s < 3; s++) g.bezierCurveTo(5.4, -7.6 + s * 5, 5.4, -4.6 + s * 5, -1.8, -2.6 + s * 5);
          g.stroke();
        }
        if (back) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(40,20,90,.2)'; g.fillRect(-9, -9, 18, 18); }
        else if (colour === '#FFFFFF') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(120,140,215,.22)'; g.fillRect(-9, -9, 18, 18); }   /* so white paper shows on the pale sections */
      } else {
        var o = new Path2D(ART[kind][0]);
        g.fillStyle = colour; g.fill(o);
        g.globalCompositeOperation = 'source-atop';
        var sh = g.createLinearGradient(-7, -9, 7, 9);
        if (back) { sh.addColorStop(0, 'rgba(50,16,10,.2)'); sh.addColorStop(1, 'rgba(50,16,10,.06)'); }
        else { sh.addColorStop(0, 'rgba(255,240,200,.34)'); sh.addColorStop(.5, 'rgba(255,240,200,0)'); sh.addColorStop(1, 'rgba(70,14,10,.28)'); }
        g.fillStyle = sh; g.fillRect(-11, -11, 22, 22);
        g.globalCompositeOperation = 'source-over';
        g.strokeStyle = kind === 'petal' || kind === 'heart' ? 'rgba(120,10,50,.34)' : 'rgba(70,24,8,.46)';
        g.lineWidth = .55; g.stroke(o);
        if (ART[kind][1]) { g.lineWidth = .5; g.stroke(new Path2D(ART[kind][1])); }
      }
      side.push(c);
    }
    return { front: side[0], back: side[1], R: R };
  }

  /* share: 1 for a full day, less as a season winds down */
  function fall(kind, share) {
    if (still || !fx) return null;
    var K = FALLING[kind], s = sheet('fx-' + kind);
    if (!s) return null;
    var cv = s.cv, ctx = s.ctx, clearAds = keepClear(ctx);
    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), i;
    var size = function () { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size(); on(window, 'resize', size);

    var colours = K.colours || leafColours(), stamps = [];
    if (K.paper) for (i = 0; i < 24; i++) stamps.push(cut(i % 4 === 3 ? 3 : i % 4, colours[(i * 5 + (i >> 2)) % colours.length], rnd(K.size[0], K.size[1]), dpr, true));
    else for (i = 0; i < 20; i++) {
      var a = K.art[i % K.art.length], c = colours[a === 'maple' ? [0, 1, 3, 4][(i >> 1) % 4] : (i * 2 + 1 + (i / 10 | 0)) % colours.length];
      if (a === 'ginkgo') c = '#EFC63A';                                /* a ginkgo only ever turns yellow */
      if (a === 'heart') c = i % 2 ? '#E5304F' : '#F27A9B';
      stamps.push(cut(a, c, rnd(K.size[0], K.size[1]), dpr));
    }

    var want = Math.max(4, Math.round(K.n * share * (small ? .5 : 1))), lie = Math.round(K.lie * share * (small ? .5 : 1));
    var bits = [], resting = 0, busy = true, dealt = Math.random() * 20 | 0, mouse = { x: -999, y: -999, v: 0, t: 0 };

    function drop(b, top) {
      b.s = stamps[dealt++ % stamps.length];                          /* dealt in turn, so even a few pieces are a fair mix */
      b.x = rnd(-.04, 1.04) * W; b.y = top ? -rnd(14, 60) : rnd(-20, H - 30);
      b.v = rnd(K.v[0], K.v[1]); b.f = rnd(.7, 1.25); b.p = rnd(0, TAU); b.w = rnd(K.rock[0], K.rock[1]);
      b.r = rnd(0, TAU); b.spin = rnd(-K.spin, K.spin); b.t = rnd(0, TAU); b.tv = rnd(K.turn[0], K.turn[1]) * (Math.random() < .5 ? -1 : 1);
      b.kx = b.ky = 0; b.o = rnd(.82, 1); b.down = rnd(3, 11); b.lies = 0; b.once = b.once || false; b.off = false;
      return b;
    }
    for (i = 0; i < want; i++) bits.push(drop({}, false));

    if (window.PointerEvent) on(window, 'pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var now = e.timeStamp || 0, dt = Math.max((now - mouse.t) / 1000, .004), vx = dt < .2 ? (e.clientX - mouse.x) / dt : 0;
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = now;
      if (Math.abs(vx) < 260 || mouse.y < H - 80) return;
      bits.forEach(function (b) {                                      /* kicked up, the way you walk through leaves */
        if (!b.lies || Math.abs(b.x - mouse.x) > 60) return;
        b.lies = 0; b.ky = -rnd(150, 330); b.kx = Math.max(-260, Math.min(260, vx * .16)) + rnd(-50, 50); b.tv *= 1.4;
      });
    });
    on(root, 'pointerleave', function () { mouse.x = mouse.y = -999; });

    /* bats: one at a time, across the top of the banner, never over the page below it */
    var bat = null, wait = 2.5, batArt = K.bats ? new Path2D(ART.bat[0]) : null;
    function fly(dt, floor) {
      if (!bat) {
        wait -= dt;
        if (wait > 0 || floor < 200) return;
        var dir = Math.random() < .5 ? 1 : -1;
        bat = { x: dir > 0 ? -30 : W + 30, y: rnd(.16, .5) * Math.min(floor, H), dir: dir, v: rnd(120, 190), t: rnd(0, 9), k: rnd(1.6, 2.5), amp: rnd(14, 30) };
        wait = rnd(3, 8);
      }
      bat.t += dt; bat.x += bat.v * bat.dir * dt;
      var y = bat.y + Math.sin(bat.t * 1.7) * bat.amp, flap = .86 + .3 * Math.sin(bat.t * 15);
      if (bat.x < -40 || bat.x > W + 40 || y > floor - 20) { bat = null; return; }
      ctx.save(); ctx.translate(bat.x, y); ctx.rotate(bat.dir * .1 * Math.cos(bat.t * 1.7)); ctx.scale(bat.k, bat.k * flap);
      ctx.fillStyle = '#2C1850'; ctx.strokeStyle = 'rgba(206,178,255,.85)'; ctx.lineWidth = .6; ctx.fill(batArt); ctx.stroke(batArt); ctx.restore();
    }

    var last = 0, tick = 0, floor = H;
    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (document.hidden) { last = 0; return; }
      var dt = last ? Math.min((t - last) / 1000, .05) : 0, k, b;
      last = t;
      if (!(tick++ % 20)) {
        floor = hero ? hero.getBoundingClientRect().bottom : 0;
        busy = floor > 90;
        /* past the banner people are reading: most pieces stay away until they come back */
        var goal = busy ? want : Math.ceil(want * .35), up = 0;
        for (k = 0; k < bits.length; k++) if (!bits[k].off && !bits[k].once) up++;
        for (k = 0; k < bits.length && up < goal; k++) if (bits[k].off && !bits[k].once) { drop(bits[k], true); bits[k].y -= rnd(0, H * .6); up++; }
        frame.over = up - goal;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      for (k = bits.length - 1; k >= 0; k--) {
        b = bits[k];
        if (b.off) { if (b.once) bits.splice(k, 1); continue; }
        var o = b.o, flat;
        if (b.lies) {                                                  /* at rest */
          b.lies -= dt; flat = .5; o *= Math.min(1, b.lies / 1.2);
          if (b.lies <= 0) { resting--; if (b.once || frame.over > 0) { b.off = true; if (!b.once) frame.over--; } else drop(b, true); continue; }
        } else {
          b.p += b.f * dt; b.t += b.tv * dt; b.r += b.spin * dt;
          var dx = b.x - mouse.x, dy = b.y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < 6400 && d2 > 1) b.kx += dx / Math.sqrt(d2) * (1 - d2 / 6400) * 170 * dt;      /* they part around the pointer */
          b.kx *= Math.exp(-1.7 * dt); b.ky *= Math.exp(-2.4 * dt);
          b.x += (Math.cos(b.p) * b.w + b.kx) * dt;
          b.y += (b.v * (.72 + .4 * Math.abs(Math.cos(b.p))) + b.ky) * dt;      /* quick through the middle of a swing, slow at the ends */
          flat = Math.cos(b.t);
          if (b.y > H - b.down && b.ky > -20) {
            if (resting < lie && b.x > 6 && b.x < W - 6 && Math.random() < .75) { b.lies = rnd(K.rest[0], K.rest[1]); b.y = H - b.down; resting++; }
            else if (b.once || frame.over > 0) { b.off = true; if (!b.once) frame.over--; continue; }
            else { drop(b, true); continue; }
          }
        }
        var rot = b.r + (K.paper ? 0 : Math.sin(b.p) * .75), co = Math.cos(rot) * dpr, si = Math.sin(rot) * dpr, sq = Math.max(.16, Math.abs(flat)), R = b.s.R;
        ctx.globalAlpha = o;
        if (b.lies) ctx.setTransform(co, si * flat, -si, co * flat, b.x * dpr, b.y * dpr);       /* lying down: flattened towards the ground, whatever way it points */
        else ctx.setTransform(co, si, -si * sq, co * sq, b.x * dpr, b.y * dpr);
        ctx.drawImage(flat < 0 ? b.s.back : b.s.front, -R, -R, R * 2, R * 2);
      }
      resting = 0; for (k = 0; k < bits.length; k++) if (bits[k].lies > 0) resting++;
      ctx.globalAlpha = 1; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (batArt) fly(dt, floor);
      clearAds();
    }
    raf = requestAnimationFrame(frame);
    return { burst: function (n) {                                     /* extra pieces that fall once and are gone */
      for (var j = 0; j < n; j++) { var b = drop({ once: true }, true); b.once = true; b.y = -rnd(10, H * .6); b.v *= 2; bits.push(b); }
    } };
  }

  /* Real snow (written for this site, 23 Dec 2026). Six-armed flakes that turn
     as they fall, snow that settles along the bottom of the window and stays,
     and, with a mouse, a snowball to scoop up, roll bigger and throw.
     The canvas ignores the mouse, so the page under it works as always: a
     press only counts on the settled snow itself and never on a link, a
     button, a form or a card. Fingers scroll as usual; no grabbing on touch.
     share: how many flakes against a normal day. lean: sideways drift. */
  function snowfall(share, lean) {
    if (still || !fx) return false;
    var s = sheet('fx-snow');
    if (!s) return false;
    var cv = s.cv, ctx = s.ctx, clearAds = keepClear(ctx);
    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), STEP = 4;
    var pile = [], rest = [], most = 0;
    var flakes = [], bits = [], balls = [], splats = [], held = null;
    var mouse = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };

    /* Nearly all of it is small stuff: soft specks, no two sizes alike. About one
       flake in twelve is a crystal you can make out, and only a few of those are
       big. No two crystals on screen are cut the same: each is grown from its own
       numbers, one of six families, then drawn once and only stamped. */
    function crystal(R, family) {
      var c = document.createElement('canvas'), q = R + 2.5, g = c.getContext('2d'), a;
      c.width = c.height = Math.ceil(q * 2 * dpr);
      g.setTransform(dpr, 0, 0, dpr, q * dpr, q * dpr);
      g.lineCap = 'round'; g.lineJoin = 'round';
      var n = R > 7.5 ? 3 : 2, twigs = [], lean = rnd(.42, .62), hub = 0, tip = '', arm = 1;
      if (family === 0) for (a = 0; a < n; a++) twigs.push([.3 + a * .24 + rnd(-.03, .03), (.36 - a * .09) * rnd(.85, 1.15)]);        /* a fern: long twigs near the middle */
      else if (family === 1) { twigs.push([rnd(.6, .72), rnd(.26, .34)]); hub = rnd(.2, .28); }                                        /* a star with split ends round a small plate */
      else if (family === 2) { hub = rnd(.44, .54); tip = 'dot'; }                                                                     /* a wide plate with short arms */
      else if (family === 3) { twigs.push([rnd(.34, .42), rnd(.3, .36)]); tip = 'gem'; }                                               /* arms that end in a little diamond */
      else if (family === 4) { arm = 2; }                                                                                              /* twelve plain spokes, every other one short */
      else { twigs.push([.5, .2], [.72, .3]); lean = rnd(.62, .78); }                                                                  /* a snow star: twigs that open wide */
      for (var pass = 0; pass < 2; pass++) {                 /* a soft blue edge first, so it reads on the pale sections, then white */
        g.strokeStyle = g.fillStyle = pass ? '#F8FAFF' : 'rgba(78,108,200,.55)';
        g.lineWidth = (R < 7.5 ? .9 : 1.1) + (pass ? 0 : .9);
        if (hub) { g.beginPath(); for (a = 0; a < 6; a++) g.lineTo(Math.sin(a * TAU / 6) * R * hub, -Math.cos(a * TAU / 6) * R * hub); g.closePath(); g.stroke(); }
        for (a = 0; a < 6 * arm; a++) {
          var L = arm === 2 && a % 2 ? R * .56 : R;
          g.save(); g.rotate(a * TAU / 6 / arm);
          g.beginPath(); g.moveTo(0, hub > .4 ? -R * hub : 0); g.lineTo(0, -(tip === 'gem' ? L * .74 : L));
          twigs.forEach(function (w) {
            g.moveTo(-R * w[1] * lean * 1.6, -R * (w[0] + w[1] * (1 - lean))); g.lineTo(0, -R * w[0]); g.lineTo(R * w[1] * lean * 1.6, -R * (w[0] + w[1] * (1 - lean)));
          });
          if (tip === 'gem') { g.moveTo(0, -R * .72); g.lineTo(R * .11, -R * .86); g.lineTo(0, -R); g.lineTo(-R * .11, -R * .86); g.closePath(); }
          g.stroke();
          if (tip === 'dot') { g.beginPath(); g.arc(0, -R, pass ? .9 : 1.4, 0, TAU); g.fill(); }
          g.restore();
        }
      }
      return { c: c, q: q, r: R };
    }
    var families = [0, 1, 2, 3, 4, 5].sort(function () { return Math.random() - .5; }), grown = 0;
    function flake(f, top) {
      f.x = rnd(-.05, 1.05) * W - (top ? lean * 6 : 0); f.y = top ? -14 : rnd(-20, H - 10);
      f.a = rnd(0, TAU); f.sw = rnd(0, TAU); f.sf = rnd(.35, .9); f.px = 0; f.turn = rnd(0, TAU);
      if (f.big === undefined) f.big = false;
      if (!f.big) {
        f.s = null; f.r = .6 + Math.pow(Math.random(), 1.7) * 1.5; f.long = rnd(1, 1.7);          /* a speck, a little longer than wide */
        f.v = 9 + f.r * rnd(3.5, 6.5); f.o = rnd(.5, .95); f.spin = rnd(-.8, .8);
      } else {
        if (!f.s) f.s = crystal(f.big === 2 ? rnd(8, 9.4) : rnd(5.6, 7.2), families[grown++ % 6]);
        f.r = f.s.r; f.v = 15 + f.r * rnd(1.1, 1.8); f.o = rnd(.8, 1); f.spin = rnd(.15, .5) * (Math.random() < .5 ? -1 : 1);
      }
      return f;
    }

    function size() {
      var w0 = W;
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      if (W === w0) return;
      /* the settled snow: as deep as the calendar says, in uneven drifts, and room for what falls */
      var grown = small ? Math.min(deep(), 12) : deep(), n = Math.ceil(W / STEP) + 2, p1 = rnd(0, 9), p2 = rnd(0, 9);
      most = small ? 16 : 44;
      pile = []; rest = [];
      for (var i = 0; i < n; i++) {
        var x = i * STEP;
        rest.push(Math.max(3, grown * (.72 + .3 * Math.sin(x / 170 + p1) + .16 * Math.sin(x / 61 + p2))));
        pile.push(rest[i]);
      }
      var want = Math.round(W * H / 15500 * share);
      want = Math.max(small ? 26 : 50, Math.min(want, 190));
      flakes = flakes.slice(0, want);
      while (flakes.length < want) flakes.push(flake({ big: flakes.length % 12 ? false : flakes.length % 36 ? 1 : 2 }, false));      /* one in twelve is a crystal, one in 36 a big one */
      if (foot) foot.style.paddingBottom = most + 'px';     /* so the last line of the page clears it */
    }
    var foot = document.querySelector('footer') || document.body;
    undo.push(function () { foot.style.paddingBottom = ''; });

    var at = function (x) { return pile[Math.max(0, Math.min(pile.length - 1, Math.round(x / STEP)))] || 0; };
    function put(x, wide, amount) {                            /* amount: px of depth at the middle; a full bank takes less and less */
      var c = x / STEP, w = wide / STEP;
      for (var i = Math.max(0, Math.floor(c - w * 2)); i <= Math.min(pile.length - 1, Math.ceil(c + w * 2)); i++) {
        var d = (i - c) / w, room = Math.max(0, 1 - pile[i] / most);
        pile[i] += amount * Math.exp(-d * d) * (amount > 2 ? Math.max(room, .25) : room);
      }
    }
    function take(x, wide, amount) {
      var c = x / STEP, w = wide / STEP, got = 0;
      for (var i = Math.max(0, Math.floor(c - w * 2)); i <= Math.min(pile.length - 1, Math.ceil(c + w * 2)); i++) {
        var d = (i - c) / w, t = Math.min(Math.max(pile[i] - 1.5, 0), amount * Math.exp(-d * d));
        pile[i] -= t; got += t;
      }
      return got;
    }
    function powder(x, y, n, vx, vy, spread) {
      for (var i = 0; i < n && bits.length < 160; i++) bits.push({ x: x + rnd(-6, 6), y: y + rnd(-4, 4), vx: vx + rnd(-spread, spread), vy: vy - rnd(0, spread), r: rnd(1, 2.8), t: 0, life: rnd(.45, 1) });
    }

    /* the mouse */
    var OFF = 'a,button,input,select,textarea,label,summary,iframe,video,ins,[role="button"],[role="dialog"],.nav,.nudge,.consent,.shot,.demo-frame';
    var free = function (t) { return !(t && t.closest && t.closest(OFF)); };
    var onSnow = function (x, y) { return y > H - at(x) - 5; };
    function move(e) {
      if (e.pointerType === 'touch') return;
      var now = e.timeStamp || 0, dt = Math.max((now - mouse.t) / 1000, .004);
      if (mouse.x > -900 && dt < .2) {
        var k = Math.min(1, dt * 22);
        mouse.vx += ((e.clientX - mouse.x) / dt - mouse.vx) * k; mouse.vy += ((e.clientY - mouse.y) / dt - mouse.vy) * k;
      } else mouse.vx = mouse.vy = 0;
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = now;
      root.classList.toggle('snow-grab', !held && (onSnow(mouse.x, mouse.y) || overKid(mouse.x, mouse.y)) && free(e.target));
    }
    function down(e) {
      if (e.pointerType === 'touch' || e.button !== 0 || !onSnow(e.clientX, e.clientY) || !free(e.target)) return;
      move(e);
      var got = take(e.clientX, 17, 13);
      held = { x: e.clientX, y: e.clientY, r: Math.min(8 + got * .13, 13), a: 0 };
      powder(e.clientX, H - at(e.clientX), 7, 0, -40, 70);
      root.classList.remove('snow-grab'); root.classList.add('snow-hold');
    }
    function hold(e) { if (held) e.preventDefault(); }          /* no text selection while a snowball is in hand */
    function up(e) {
      if (!held) return;
      var b = held, late = e && e.timeStamp ? e.timeStamp - mouse.t > 90 : false, sp = Math.sqrt(mouse.vx * mouse.vx + mouse.vy * mouse.vy), cap = sp > 2200 ? 2200 / sp : 1;
      b.vx = late ? 0 : mouse.vx * cap; b.vy = late ? 0 : mouse.vy * cap;
      if ((kid.was === 'up' || kid.was === 'rise') && Math.abs(b.vx) > 120) {      /* a throw that would nearly have caught him does */
        var T = (kid.x - b.x) / b.vx, ty = H - at(kid.x) - kid.u * .42, off = b.y + b.vy * T + 750 * T * T - ty;
        if (T > .05 && T < 1.1 && Math.abs(off) < 200) b.vy -= off / T;
      }
      balls.push(b); held = null;
      root.classList.remove('snow-hold');
    }
    function gone() { mouse.x = mouse.y = -999; root.classList.remove('snow-grab'); }
    [['pointermove', move], ['pointerdown', down], ['mousedown', hold], ['pointerup', up], ['pointercancel', up], ['blur', up], ['resize', size]].forEach(function (p) { on(window, p[0], p[1]); });
    on(root, 'pointerleave', gone);
    undo.push(function () { root.classList.remove('snow-grab', 'snow-hold'); });

    /* Somebody is in there. Now and then a kid in a green hat looks up out of the settled snow, and once in a while
       throws one. Hit him with a snowball, or tap him, and the page fades into the snowball game. He keeps away from
       anything you can press, comes up six times at most, and gives up if nobody plays. */
    var kid = { up: 0, t: -rnd(small ? 9 : 7, 13), x: 0, was: 'down', seen: 0, hit: 0, look: 0, u: small ? 44 : 54 };
    function spot() {
      for (var i = 0; i < 12; i++) {
        var x = rnd(.1, .9) * W, y = H - at(x), q = kid.u * .55;
        if (Math.abs(x - mouse.x) > 150 && [[0, .5], [-q, .2], [q, .2], [-q, 1], [q, 1]].every(function (p) { return free(document.elementFromPoint(x + p[0], y - kid.u * p[1])); })) return x;
      }
      return 0;
    }
    function overKid(x, y) { return (kid.was === 'up' || kid.was === 'rise') && Math.abs(x - kid.x) < kid.u * .5 && y > H - at(kid.x) - kid.u * 1.05 && y < H - at(kid.x) + 12; }
    function mind(dt) {
      kid.t += dt;
      if (kid.was === 'down') { if (kid.t > 0 && kid.seen < 6 && !held) { kid.x = spot(); if (kid.x) { kid.was = 'rise'; kid.seen++; kid.threw = kid.seen < 2; } kid.t = kid.x ? 0 : -3; } }
      else if (kid.was === 'rise') { kid.up = Math.min(1, kid.t / .32); if (kid.up === 1) { kid.was = 'up'; kid.t = 0; } }
      else if (kid.was === 'up') {
        kid.look += ((kid.t < 1.3 ? -1 : kid.t < 2.7 ? 1 : mouse.x > -900 ? Math.max(-1, Math.min(1, (mouse.x - kid.x) / 260)) : 0) - kid.look) * Math.min(1, dt * 9);
        if (!kid.threw && kid.t > 3) { kid.threw = true; kid.arm = 1; balls.push({ x: kid.x + kid.u * .4, y: H - at(kid.x) - kid.u * .8, vx: (kid.x > W / 2 ? -1 : 1) * rnd(90, 210), vy: -rnd(520, 640), r: 6, a: 0, his: true }); }
        if (kid.arm > 0) kid.arm -= dt * 2.4;
        if (kid.t > 6.5) { kid.was = 'sink'; kid.t = 0; }
      }
      else if (kid.was === 'sink') { kid.up = Math.max(0, 1 - kid.t / .26); if (!kid.up) { kid.was = 'down'; kid.t = -rnd(16, 28) - (kid.fast ? -14 : 0); kid.fast = false; } }
      else if (kid.was === 'hit' && kid.t > 1 && !kid.gone) { kid.gone = true; toGame(); }
    }
    function struck(b, dt) {                                      /* true when this ball caught him: the whole way it moved, so a fast one can't skip past */
      if (b.his || (kid.was !== 'up' && kid.was !== 'rise')) return false;
      var ex = b.vx * dt, ey = b.vy * dt, dx = b.x - kid.x, dy = b.y - (H - at(kid.x) - kid.u * .42 * kid.up), k = Math.max(0, Math.min(1, (dx * ex + dy * ey) / (ex * ex + ey * ey || 1)));
      dx -= ex * k; dy -= ey * k;
      if (dx * dx + dy * dy > Math.pow(b.r + kid.u * .4, 2)) return false;
      powder(b.x, b.y, 26, b.vx * .1, -60, 170); kid.was = 'hit'; kid.t = 0; kid.up = 1; kid.side = b.vx < 0 ? -1 : 1;
      return true;
    }
    function toss(e) {                                            /* a click or a tap on him throws one for you */
      if (!overKid(e.clientX, e.clientY) || !free(e.target) || kid.was === 'hit') return;
      var from = kid.x > W / 2 ? -1 : 1, T = .42, x = kid.x + from * Math.min(170, W * .3), y = H - 4, ty = H - at(kid.x) - kid.u * .4;
      kid.was = 'up'; kid.up = 1; kid.t = Math.min(kid.t, 4); kid.threw = true;
      balls.push({ x: x, y: y, vx: (kid.x - x) / T, vy: (ty - y) / T - 750 * T, r: small ? 9 : 11, a: 0, free: .3 });
    }
    on(window, 'click', toss);
    function toGame() {
      var white = document.createElement('div');
      white.setAttribute('style', 'position:fixed;inset:0;z-index:9999;background:#fff;opacity:0;transition:opacity .55s ease');
      document.body.appendChild(white); undo.push(function () { white.remove(); });
      on(window, 'pageshow', function () { white.remove(); kid.was = 'down'; kid.up = 0; kid.gone = false; kid.t = -60; });      /* back button: the page is as it was */
      requestAnimationFrame(function () { requestAnimationFrame(function () { white.style.opacity = 1; }); });
      setTimeout(function () { location.href = '/games/snowball-fight/?from=snow'; }, 620);
    }
    function drawKid() {
      if (!kid.up) return;
      var c = ctx, ink = 'rgba(40,24,66,.72)', hit = kid.was === 'hit', L = hit ? 0 : kid.look * .07, t = performance.now() / 1000, i;
      function line(fill, w) { if (fill) { c.fillStyle = fill; c.fill(); } c.lineWidth = w || .045; c.strokeStyle = ink; c.stroke(); }
      c.save(); c.translate(kid.x, H - at(kid.x) + kid.u * (1.02 - kid.up)); c.scale(kid.u, kid.u); c.lineJoin = c.lineCap = 'round';
      if (hit) c.rotate(kid.side * .16 * Math.min(1, kid.t * 6));
      c.beginPath(); c.moveTo(-.36, .5); c.quadraticCurveTo(-.36, -.1, 0, -.12); c.quadraticCurveTo(.36, -.1, .36, .5); c.closePath(); line('#2E9E58');
      if (kid.arm > 0) { c.save(); c.rotate(-.2 * kid.arm); c.beginPath(); c.moveTo(.26, 0); c.lineTo(.44, -.42); c.lineWidth = .2; c.strokeStyle = ink; c.stroke(); c.lineWidth = .13; c.strokeStyle = '#1A6E3C'; c.stroke(); c.beginPath(); c.arc(.45, -.46, .09, 0, TAU); line('#F2F7C9'); c.restore(); }
      c.beginPath(); c.arc(0, -.36, .335, 0, TAU); line('#F2C79E');                                                     /* face */
      c.fillStyle = 'rgba(240,96,96,.42)'; c.beginPath(); c.ellipse(-.21 + L, -.26, .075, .05, 0, 0, TAU); c.ellipse(.21 + L, -.26, .075, .05, 0, 0, TAU); c.fill();
      c.fillStyle = c.strokeStyle = '#2A1B3D'; c.lineWidth = .05;
      [-1, 1].forEach(function (q) {
        c.beginPath();
        if (hit) { c.moveTo(q * .13 - .05, -.41); c.lineTo(q * .13 + .05, -.31); c.moveTo(q * .13 + .05, -.41); c.lineTo(q * .13 - .05, -.31); c.stroke(); }
        else if (t % 2.9 < .11) { c.moveTo(q * .13 + L - .05, -.35); c.lineTo(q * .13 + L + .05, -.35); c.stroke(); }
        else { c.ellipse(q * .13 + L * 1.5, -.36, .045, .065, 0, 0, TAU); c.fill(); }
      });
      c.beginPath(); if (hit) { c.ellipse(0, -.2, .07, .055, 0, 0, TAU); c.fill(); } else { c.arc(.02 + L, -.27, .085, .25, Math.PI - .5); c.stroke(); }
      c.save(); if (hit) { c.translate(kid.side * .1, -Math.sin(Math.min(1, kid.t * 2.2) * Math.PI) * .34); c.rotate(kid.side * .3 * Math.min(1, kid.t * 3)); }      /* the hat hops */
      c.beginPath(); c.moveTo(-.33, -.5); c.bezierCurveTo(-.34, -.92, .2, -1.02, .4, -.72); c.quadraticCurveTo(.47, -.6, .43, -.46); c.quadraticCurveTo(.36, -.62, .3, -.5); c.closePath(); line('#2E9E58');
      c.beginPath(); c.arc(.43, -.42, .085, 0, TAU); line('#F2F7C9');
      c.beginPath(); if (c.roundRect) c.roundRect(-.38, -.6, .74, .15, .075); else c.rect(-.38, -.6, .74, .15); line('#F2F7C9'); c.restore();
      if (hit) { c.fillStyle = '#fff'; [[-.12, -.4, .15], [.1, -.28, .13], [-.02, -.5, .11], [.2, -.46, .08], [-.24, -.24, .07]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1] + Math.min(.12, kid.t * .09), p[2], 0, TAU); c.fill(); }); }
      else for (i = -1; i < 2; i += 2) if (!(kid.arm > 0 && i > 0)) { c.beginPath(); c.arc(i * .42, -.03, .1, 0, TAU); line('#F2F7C9'); }                       /* mittens on the edge of the snow */
      c.restore();
    }

    function burst(b, side) {                                    /* against the edge of the window: it sticks, then slides and fades */
      var blobs = [];
      for (var i = 0; i < 11; i++) { var a = rnd(0, TAU), d = Math.pow(Math.random(), .7) * b.r * 1.5; blobs.push([Math.cos(a) * d * .7, Math.sin(a) * d, b.r * rnd(.28, .6)]); }
      splats.push({ x: side < 0 ? 3 : W - 3, y: b.y, t: 0, blobs: blobs });
      powder(b.x, b.y, 16, -side * 60, -40, 150);
    }

    function ballAt(b) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
      var g = ctx.createRadialGradient(-b.r * .35, -b.r * .4, b.r * .1, 0, 0, b.r);
      g.addColorStop(0, '#fff'); g.addColorStop(.65, '#EEF3FF'); g.addColorStop(1, '#BFCDF1');
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(92,118,196,.55)'; ctx.stroke();
      ctx.fillStyle = 'rgba(150,170,226,.2)';                      /* a few soft dents, so you can see it turn */
      [[.42, .12, .3, .2], [-.28, .48, .26, .16], [-.1, -.42, .22, .14]].forEach(function (d) { ctx.beginPath(); ctx.ellipse(d[0] * b.r, d[1] * b.r, d[2] * b.r, d[3] * b.r, d[0] * 3, 0, TAU); ctx.fill(); });
      ctx.restore();
    }

    function step(dt, t) {
      mind(dt);
      var i, k, f, b, gust = lean * (1 + .5 * Math.sin(t / 2900)) + 7 * Math.sin(t / 5200);
      for (i = 0; i < flakes.length; i++) {
        f = flakes[i];
        f.sw += f.sf * dt; f.a += f.spin * dt;
        var dx = f.x - mouse.x, dy = f.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 8100 && d2 > 1) f.px += dx / Math.sqrt(d2) * (1 - d2 / 8100) * 190 * dt;     /* they part around the pointer */
        f.px *= Math.exp(-1.6 * dt);
        f.x += (Math.sin(f.sw) * 9 + gust * (f.s ? 1 : .6) + f.px) * dt; f.turn += dt * .5;
        f.y += f.v * dt;
        if (f.y > H - at(f.x) + (f.s ? 2 : 0)) { if (f.x > 0 && f.x < W) put(f.x, f.s ? 9 : 7, f.s ? f.r * .4 : .4 + f.r * .5); flake(f, true); }
        else if (f.x < -60 - Math.abs(lean) * 8 || f.x > W + 60) flake(f, true);
      }
      /* settled snow slumps until no slope is too steep */
      for (k = 0; k < 2; k++) for (i = 0; i < pile.length - 1; i++) {
        var s = pile[i] - pile[i + 1], over = Math.abs(s) - 2.1;
        if (over > 0) { over *= .24; if (s > 0) { pile[i] -= over; pile[i + 1] += over; } else { pile[i] += over; pile[i + 1] -= over; } }
      }
      /* and a hole left by a snowball fills back in, slowly */
      for (i = 0; i < pile.length; i++) if (pile[i] < rest[i]) pile[i] = Math.min(rest[i], pile[i] + .55 * dt);

      if (held) {
        var hx = mouse.x - held.x;
        held.a += hx / Math.max(held.r, 8); held.x = mouse.x; held.y = Math.min(mouse.y, H - at(mouse.x) - held.r * .35);      /* it rolls on the snow, never under it */
        if (Math.abs(hx) > .5 && mouse.y + held.r > H - at(held.x)) {
          var g = take(held.x, held.r * .7, Math.min(Math.abs(hx) * .09, 3));
          held.r = Math.min(held.r + g * .011, small ? 16 : 27);
        }
      }
      for (i = balls.length - 1; i >= 0; i--) {
        b = balls[i];
        b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt / 40;
        var side = b.x - b.r < 0 ? -1 : b.x + b.r > W ? 1 : 0;
        if (b.free > 0) b.free -= dt;
        if (struck(b, dt)) balls.splice(i, 1);
        else if (side) { burst(b, side); balls.splice(i, 1); }
        else if (!(b.free > 0) && b.y + b.r * .3 > H - at(b.x)) {
          if (!b.his && kid.was === 'up' && Math.abs(b.x - kid.x) < 130) { kid.was = 'sink'; kid.t = 0; kid.fast = true; }      /* close: he ducks, and is back sooner */
          put(b.x, b.r * 1.1, b.r * .85); powder(b.x, H - at(b.x), Math.round(6 + b.r * .7), b.vx * .12, -Math.min(b.vy * .16, 170), 95); balls.splice(i, 1); }
      }
      for (i = bits.length - 1; i >= 0; i--) {
        b = bits[i]; b.t += dt; b.vy += 520 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.t > b.life || b.y > H - at(b.x) + 2) bits.splice(i, 1);
      }
      for (i = splats.length - 1; i >= 0; i--) { splats[i].t += dt; splats[i].y += 9 * splats[i].t * dt; if (splats[i].t > 3.4) splats.splice(i, 1); }
    }

    function paint() {
      var i, f, b;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (i = 0; i < flakes.length; i++) {
        f = flakes[i];
        ctx.globalAlpha = f.o;
        if (f.s) {
          var c = Math.cos(f.a) * dpr, s = Math.sin(f.a) * dpr, flat = .82 + .18 * Math.sin(f.turn);      /* it tips as it falls, so it is not always face on */
          ctx.setTransform(c * flat, s * flat, -s, c, f.x * dpr, f.y * dpr);
          ctx.drawImage(f.s.c, -f.s.q, -f.s.q, f.s.q * 2, f.s.q * 2);
        } else {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * f.long, f.r, f.a, 0, TAU);
          ctx.fillStyle = '#E6ECFE'; ctx.fill(); ctx.lineWidth = .7; ctx.strokeStyle = 'rgba(104,134,216,.4)'; ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      drawKid();

      /* the settled snow */
      ctx.beginPath(); ctx.moveTo(-6, H + 2); ctx.lineTo(-6, H - pile[0]);
      for (i = 0; i < pile.length - 1; i++) ctx.quadraticCurveTo(i * STEP, H - pile[i], (i + .5) * STEP, H - (pile[i] + pile[i + 1]) / 2);
      ctx.lineTo(W + 8, H + 2); ctx.closePath();
      var g = ctx.createLinearGradient(0, H - most, 0, H);
      g.addColorStop(0, '#FFFFFF'); g.addColorStop(.55, '#F5F8FF'); g.addColorStop(1, '#D5DFF8');
      ctx.shadowColor = 'rgba(60,80,150,.34)'; ctx.shadowBlur = 5 * dpr; ctx.shadowOffsetY = -1.5 * dpr;
      ctx.fillStyle = g; ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

      ctx.fillStyle = '#F7FAFF';
      for (i = 0; i < bits.length; i++) { b = bits[i]; ctx.globalAlpha = 1 - b.t / b.life; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); }
      for (i = 0; i < splats.length; i++) {
        b = splats[i]; ctx.globalAlpha = Math.min(1, (3.4 - b.t) / 1.6);
        ctx.fillStyle = '#C9D6F6'; b.blobs.forEach(function (d) { ctx.beginPath(); ctx.arc(b.x + d[0], b.y + d[1] + 1.2, d[2] + .8, 0, TAU); ctx.fill(); });
        ctx.fillStyle = '#FBFCFF'; b.blobs.forEach(function (d) { ctx.beginPath(); ctx.arc(b.x + d[0], b.y + d[1], d[2], 0, TAU); ctx.fill(); });
      }
      ctx.globalAlpha = 1;
      balls.forEach(ballAt);
      if (held) ballAt(held);
      clearAds();
    }

    size();
    var last = 0;
    (function frame(t) {
      raf = requestAnimationFrame(frame);
      if (document.hidden) { last = 0; return; }
      t = t || 0;
      var dt = last ? Math.min((t - last) / 1000, .05) : 0;
      last = t;
      step(dt, t); paint();
    })(0);
    return true;
  }

  /* Fireworks behind the banner's words: one at a time, to the left and right
     of the text on a computer, along the top on a phone. Drawn only while the
     banner is on screen. volley(seconds) is the midnight one. */
  function fireworks(colours, gap) {
    if (still || !fx || !hero) return null;
    var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    if (!ctx) return null;
    add(hero, cv); cv.className = 'fx-sky';
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = 0, H = 0, id = 0, last = 0, wait = .6, party = 0, side = 0, rockets = [], sparks = [];
    function launch() {
      side = 1 - side;
      var wide = W > 900, x = party > 0 ? rnd(.06, .94) : wide ? (side ? rnd(.05, .21) : rnd(.79, .95)) : (side ? rnd(.08, .3) : rnd(.7, .92));
      rockets.push({ x: x * W, y: H + 6, to: H * (wide || party > 0 ? rnd(.2, .5) : rnd(.1, .2)), c: colours[Math.random() * colours.length | 0], c2: colours[Math.random() * colours.length | 0], t: 0, d: rnd(-14, 14) });
    }
    function pop(r) {
      var n = W > 900 ? 84 : 46, v = W > 900 ? rnd(150, 215) : rnd(90, 120);
      for (var i = 0; i < n; i++) {
        var a = rnd(0, 6.2832), far = Math.pow(Math.random(), .45), p = v * far;          /* most fly to the edge, some hang back: a ball, not a ring */
        sparks.push({ x: r.x, y: r.to, vx: Math.cos(a) * p, vy: Math.sin(a) * p, c: far > .55 ? r.c : r.c2, t: 0, life: rnd(1.1, 2) });
      }
    }
    function frame(t) {
      id = requestAnimationFrame(frame);
      var box = hero.getBoundingClientRect();
      if (document.hidden || box.bottom < 60) { last = 0; return; }
      var w = hero.clientWidth, h = hero.clientHeight;
      if (w !== W || h !== H) { W = w; H = h; cv.width = W * dpr; cv.height = H * dpr; }
      var dt = last ? Math.min((t - last) / 1000, .05) : 0, i, s;
      last = t; wait -= dt; if (party > 0) party -= dt;
      if (wait <= 0) { launch(); wait = party > 0 ? rnd(.4, .7) : gap * rnd(.8, 1.3);      /* never three in a second, for people who must avoid flashing */ }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (i = rockets.length - 1; i >= 0; i--) {
        s = rockets[i]; s.t += dt / 1.15;
        if (s.t >= 1) { pop(s); rockets.splice(i, 1); continue; }
        var e = 1 - Math.pow(1 - s.t, 2.2), y = H + (s.to - H) * e, x = s.x + s.d * (e - 1), tail = 26 * (1 - s.t) + 3;
        ctx.globalAlpha = .55; ctx.strokeStyle = s.c; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + tail); ctx.stroke();
      }
      for (i = sparks.length - 1; i >= 0; i--) {
        s = sparks[i]; s.t += dt;
        if (s.t > s.life) { sparks.splice(i, 1); continue; }
        var k = Math.exp(-1.9 * dt); s.vx *= k; s.vy = s.vy * k + 34 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        var left = 1 - s.t / s.life;
        ctx.globalAlpha = Math.min(1, left * 1.5) * (left < .45 ? .55 + .45 * Math.sin(s.t * 38 + i) : 1) * .9;
        ctx.strokeStyle = s.c; ctx.lineWidth = 1.9 * (.5 + left * .5); ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * .13, s.y - s.vy * .13); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    id = requestAnimationFrame(frame);
    undo.push(function () { cancelAnimationFrame(id); });
    return { volley: function (secs) { party = secs; wait = 0; } };
  }


  /* ------------------------------------------------------------------
     The string under the menu bar. One routine, one design per season, so no
     two seasons share a silhouette: gold stars and the year, paper hearts,
     bunting, lanterns, a harvest string. (Christmas has the bulbs: lights().)
     Everything hangs from 0,0 and is drawn downwards.
     ------------------------------------------------------------------ */
  var STAR = 'M0-9.6L2.8-3.2L9.6-2.5L4.5 2L6 8.8L0 5.2L-6 8.8L-4.5 2L-9.6-2.5L-2.8-3.2Z';
  var PUMPKIN = '<ellipse cx="-5.4" cy="12.4" rx="5" ry="6.4" fill="#CF6219"/><ellipse cx="5.4" cy="12.4" rx="5" ry="6.4" fill="#CF6219"/><ellipse cx="-2.6" cy="12.2" rx="4.6" ry="7" fill="#E37A26"/><ellipse cx="2.6" cy="12.2" rx="4.6" ry="7" fill="#E37A26"/><ellipse cy="12.2" rx="3.4" ry="7.2" fill="#F2953D"/><path d="M-1.6 5.8C-1.4 3.4-.8 1.6.2-.4L2.2.4C1.3 2 1.3 4 1.5 5.8Z" fill="#6B7F3A"/>';
  function leafOn(name, colour, k) {
    return '<g transform="translate(0 ' + (9.6 * k).toFixed(1) + ') rotate(180) scale(' + k + ')"><path d="' + ART[name][0] + '" fill="' + colour + '" stroke="rgba(60,18,4,.5)" stroke-width=".7"/><path d="' + ART[name][1] + '" fill="none" stroke="rgba(70,24,8,.5)" stroke-width=".6"/></g>';
  }
  function heartOn(colour, k) {
    return '<path d="M0-1V4" stroke="#F3AFC0"/><g transform="translate(0 ' + (4 + 5.4 * k).toFixed(1) + ') scale(' + k + ')"><path d="' + ART.heart[0] + '" fill="' + colour + '" stroke="rgba(110,8,44,.35)" stroke-width=".8"/><path d="M-6.4-2.8C-6-5-3.8-5.4-2.4-4.4" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.3" stroke-linecap="round"/></g>';
  }
  /* a pennant: plain cloth, or white with red stripes down it. Nothing round or star-like on it: at this size
     a red star on white looked like the flag of Japan. */
  function flag(cloth) {
    var stripes = cloth ? '' : [[-12.5, -8.9], [-5.4, -1.8], [1.8, 5.4], [8.9, 12.5]].map(function (x) {
      var y = function (v) { return Math.max(-.6, 27 - 27.6 * Math.abs(v) / 12.5).toFixed(1); };
      return '<path d="M' + x[0] + '-.6H' + x[1] + 'V' + y(x[1]) + 'L' + x[0] + ' ' + y(x[0]) + 'Z" fill="#C8283C"/>';
    }).join('');
    return '<path d="M-12.5-.6H12.5L0 27Z" fill="' + (cloth || '#fff') + '"/>' + stripes + '<path d="M-12.5-.6H12.5L0 27Z" fill="none" stroke="rgba(8,16,51,.35)" stroke-width=".8"/>';
  }
  var HANG = {
    star:    function () { return '<path d="M0 0V8" stroke="#C9973A" stroke-width="1.4"/><circle cy="17" r="16" fill="url(#dl-glow)"/><g transform="translate(0 17)"><path d="' + STAR + '" fill="#FFDE8A" stroke="#B77A16" stroke-linejoin="round"/><path d="M0-9.6L2.8-3.2L9.6-2.5L0 1.4Z" fill="#FFF6DB"/></g>'; },
    pearl:   function () { return '<path d="M0 0V3" stroke="#C9973A" stroke-width="1.4"/><circle cy="7" r="8" fill="url(#dl-cool)"/><circle cy="7" r="4.5" fill="url(#dl-pearl)"/>'; },
    drop:    function () { return '<path d="M0 0V13" stroke="#C9973A" stroke-width="1.4"/><circle cy="18" r="11" fill="url(#dl-glow)"/><circle cy="18" r="5.5" fill="url(#dl-gold)"/>'; },
    maple:   function (k) { return leafOn('maple', ['#D9402A', '#F08A24', '#C23B22'][k % 3], 1.12); },
    oak:     function (k) { return leafOn('oak', ['#B5702C', '#8F5526'][k % 2], 1); },
    birch:   function (k) { return leafOn('birch', ['#F2B33A', '#E2952B'][k % 2], .92); },
    acorn:   function () { return '<path d="M0-.6V3" stroke="#5B3C20" stroke-width="1.6"/><path d="M-4.4 7C-4.2 12.4-1.8 14.6 0 16.4C1.8 14.6 4.2 12.4 4.4 7Z" fill="#C78A45"/><path d="M-2.6 8C-2.5 10.6-1.8 12.2-1 13.2" fill="none" stroke="rgba(255,240,205,.6)" stroke-linecap="round"/><path d="M-5.5 7.6C-5.7 3.8-2.9 2.2 0 2.2S5.7 3.8 5.5 7.6Z" fill="#6E4A2A"/>'; },
    pumpkin: function () { return '<g transform="scale(1.1)">' + PUMPKIN + '</g>'; },
    berries: function () { return '<g fill="#B3202E"><circle cx="-3.2" cy="3" r="2.7"/><circle cx="3.2" cy="3.2" r="2.7"/><circle cy="6.8" r="2.7"/></g><g fill="rgba(255,255,255,.7)"><circle cx="-4" cy="2.2" r=".7"/><circle cx="2.4" cy="2.4" r=".7"/><circle cx="-.8" cy="6" r=".7"/></g>'; },
    lantern: function () { return '<circle cy="16" r="21" fill="url(#dl-ember)"/><g transform="scale(1.42)">' + PUMPKIN + '<path d="M-5.6 11.4L-3.6 8.2L-1.8 11.4ZM5.6 11.4L3.6 8.2L1.8 11.4ZM-6 13.4L-4 14.4L-2.8 13.5L-1.4 14.8L0 13.7L1.4 14.8L2.8 13.5L4 14.4L6 13.4C5 16.6 2.8 17.8 0 17.8S-5 16.6-6 13.4Z" fill="#FFE68A"/></g>'; },
    ghost:   function () { return '<circle cy="13" r="15" fill="url(#dl-cool)" opacity=".5"/><path d="M0 1C5.4 1 7 5.4 7.2 10L8.2 21L5 18.8L2.6 21.6L0 19L-2.6 21.6L-5 18.8L-8.2 21L-7.2 10C-7 5.4-5.4 1 0 1Z" fill="#F4F0FF"/><g fill="#2A1846"><ellipse cx="-2.6" cy="8.4" rx="1.3" ry="1.9"/><ellipse cx="2.6" cy="8.4" rx="1.3" ry="1.9"/><ellipse cy="13" rx="1.5" ry="2"/></g>'; },
    bat:     function () { return '<path d="M0 0V5" stroke="#8D74B8"/><path d="' + ART.bat[0] + '" transform="translate(0 9.6)" fill="#4A2F78" stroke="#C4A4FF" stroke-width=".7"/>'; },
    ember:   function () { return '<circle cy="4" r="9" fill="url(#dl-ember)"/><circle cy="4" r="2.8" fill="#FFC46B"/>'; },
    heart:   function (k) { return heartOn(['#E5304F', '#F58AA6', '#C81E45', '#FFD9E0'][k % 4], 1.12); },
    little:  function (k) { return heartOn(['#FFD9E0', '#E5304F', '#F58AA6'][k % 3], .72); },
    bow:     function () { return '<g fill="#E8507A" stroke="rgba(110,8,44,.35)" stroke-width=".7"><path d="M0 2C-3-2.6-8.6-2.4-8.4 1.6C-8.2 5.4-3 5 0 2Z"/><path d="M0 2C3-2.6 8.6-2.4 8.4 1.6C8.2 5.4 3 5 0 2Z"/><path d="M-1 3L-4.2 11.6L-1.6 10.4L0 4L1.6 10.4L4.2 11.6L1 3Z"/><circle cy="2" r="1.9" fill="#C81E45"/></g>'; },
    flag:    function (k) { return [flag('#1F3FA8'), flag(''), flag('#C8283C')][k % 3]; }
  };
  /* swag and dip in px on a computer; hang: [what, how far along the swag], a new set for each swag in turn; still: what does not sway */
  var STRINGS = {
    newyear:      { wire: [['#C9973A', 1.6]], swag: 150, dip: 11, year: true, move: 'glow', knot: 'drop', hang: [[['pearl', .2], ['star', .5], ['pearl', .8]]] },
    valentine:    { wire: [['#F3AFC0', 2]], swag: 146, dip: 10, move: 'sway', knot: 'bow', hang: [[['little', .23], ['heart', .5], ['little', .77]]] },
    fourth:       { wire: [['#F4F6FF', 1.8]], swag: 190, dip: 9, move: '', tilt: true, hang: [[['flag', .1], ['flag', .3], ['flag', .5], ['flag', .7], ['flag', .9]]] },
    halloween:    { wire: [['#2A1846', 2.6], ['#8D74B8', 1]], swag: 168, dip: 11, move: 'sway', knot: 'ember', webs: true, hang: [[['bat', .22], ['lantern', .5], ['bat', .78]], [['ember', .22], ['ghost', .5], ['ember', .78]]] },
    thanksgiving: { wire: [['#7C5530', 2.8], ['#D9B27C', 1.3, '3.2 2.6']], swag: 176, dip: 12, move: 'sway', knot: 'berries', hang: [
      [['maple', .15], ['acorn', .32], ['pumpkin', .5], ['acorn', .68], ['birch', .85]], [['oak', .15], ['acorn', .32], ['maple', .5], ['acorn', .68], ['oak', .85]]] }
  };

  function garland(kind, year, strength) {
    var nav = document.querySelector('.nav'), S = STRINGS[kind];
    if (!nav || !S) return;
    var box = add(nav, document.createElement('div'));
    box.className = 'lights lights--hung hung-' + kind;
    if (strength < 1) box.style.opacity = (.45 + .55 * strength).toFixed(2);
    function build() {
      var W = nav.clientWidth || innerWidth, tight = W < 700, mid = S.year ? (tight ? 136 : 176) : 0, each = S.swag * (tight ? .84 : 1);
      var n = Math.max(1, Math.round((W - mid) / (S.year ? 2 : 1) / each)), sw = (W - mid) / (S.year ? 2 : 1) / n, total = S.year ? n * 2 + 1 : n;
      var dip = S.dip * (tight ? .85 : 1), path = 'M0 1', out = '', x = 0, count = {};
      function hang(what, w, t, moves) {
        var y = 1 + 4 * dip * t * (1 - t), lean = S.tilt ? Math.atan(4 * dip * (1 - 2 * t) / w) * 57.3 : 0;
        out += '<g transform="translate(' + (x + w * t).toFixed(1) + ' ' + y.toFixed(1) + ')' + (lean ? ' rotate(' + lean.toFixed(1) + ')' : '') + '"><g' +
          (moves && S.move ? ' class="h-' + S.move + '" style="animation-delay:' + (-rnd(0, 6)).toFixed(2) + 's"' : '') + '>' + (HANG[what] ? HANG[what]((count[what] = (count[what] || 0) + 1) - 1) : what) + '</g></g>';
      }
      for (var k = 0; k < total; k++) {
        var centre = S.year && k === n, w = centre ? mid : sw;
        path += 'Q' + (x + w / 2).toFixed(1) + ' ' + (1 + dip * 2).toFixed(1) + ' ' + (x + w).toFixed(1) + ' 1';
        if (centre) String(year).split('').forEach(function (c, i) {
          hang('<path d="M0 0V5" stroke="#C9973A" stroke-width="1.4"/><circle cy="16" r="17" fill="url(#dl-glow)"/><circle cy="16" r="11.6" fill="url(#dl-night)" stroke="#E9BE5A" stroke-width="1.6"/><text y="20.4" text-anchor="middle">' + c + '</text>', w, .17 + .22 * i, false);
        });
        else S.hang[(S.year && k > n ? k - n - 1 : k) % S.hang.length].forEach(function (h) { hang(h[0], w, h[1], true); });
        x += w;
        if (S.knot && k < total - 1) hang(S.knot, 0, 1, false);
      }
      var web = '<path d="M0 0H62M0 0L52 20M0 0L34 34M0 0L14 44M0 0V48M46 0Q40 9 39 15Q29 18 25 25Q16 26 10 33Q5 33 0 36M31 0Q27 6 26 10Q20 12 17 17Q11 18 7 22Q3 22 0 24M17 0Q15 3 14 5.4Q11 6.5 9 9Q6 10 4 12Q2 12 0 13" fill="none" stroke="rgba(226,214,255,.5)" stroke-width=".9"/>';
      box.innerHTML = '<svg width="' + W + '" height="58" aria-hidden="true"><defs>' +
        '<radialGradient id="dl-glow"><stop offset="0" stop-color="#FFD77A" stop-opacity=".8"/><stop offset="1" stop-color="#FFC95C" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="dl-cool"><stop offset="0" stop-color="#BED0FF" stop-opacity=".75"/><stop offset="1" stop-color="#BED0FF" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="dl-ember"><stop offset="0" stop-color="#FF9A2E" stop-opacity=".75"/><stop offset="1" stop-color="#FF7A1A" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="dl-pearl" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#DCE6FF"/><stop offset="1" stop-color="#93A9E6"/></radialGradient>' +
        '<radialGradient id="dl-gold" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#FFF8E2"/><stop offset=".5" stop-color="#FFD36B"/><stop offset="1" stop-color="#C98A1E"/></radialGradient>' +
        '<radialGradient id="dl-night" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#3B2484"/><stop offset="1" stop-color="#170D3B"/></radialGradient></defs>' +
        (S.webs ? web + '<g transform="translate(' + W + ' 0) scale(-1 1)">' + web + '</g>' : '') +
        S.wire.map(function (l) { return '<path d="' + path + '" fill="none" stroke="' + l[0] + '" stroke-width="' + l[1] + '"' + (l[2] ? ' stroke-dasharray="' + l[2] + '"' : '') + '/>'; }).join('') + out + '</svg>';
    }
    build();
    var late = 0;
    on(window, 'resize', function () { clearTimeout(late); late = setTimeout(build, 200); });
    undo.push(function () { clearTimeout(late); });
  }

  /* Christmas: coloured bulbs on a run of pine */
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
  }

  /* how deep the settled snow starts: a little more each day until Christmas */
  function deep() { return 6 + Math.round(Math.min(d.getMonth() === 11 ? d.getDate() : 25, 25) * .6); }

  /* the still snowbank, for devices that ask for less motion and visitors who switched effects off */
  function snowbank() {
    if (calm) return;
    var bank = add(document.body, document.createElement('span'));
    bank.className = 'snowbank snowbank-page';
    var grown = small ? Math.min(deep(), 12) : deep();
    bank.style.height = grown + 'px';
    document.body.style.paddingBottom = grown + 'px';     /* so the last line of the footer clears it */
  }

  /* New Year winds down instead of stopping: full to 2 January, then less each
     day, and by the 7th it is gone. A visitor who picked it gets all of it. */
  function winding(auto) {
    if (!auto || d.getMonth() !== 0 || d.getDate() < 3) return 1;
    return Math.max(0, (7 - d.getDate()) / 5);           /* 3rd: .8, 4th: .6, 5th: .4, 6th: .2 */
  }

  var SEASON = {
    winter: function () { if (!snowfall(1, 0)) snowbank(); },
    christmas: function (auto) {
      var storm = auto && d.getMonth() === 11 && d.getDate() >= 21 && d.getDate() <= 25;   /* a proper snowfall for Christmas week */
      if (storm) root.classList.add('season-storm');
      if (!snowfall(storm ? 1.4 : 1, storm ? -14 : 0)) snowbank();
      lights(['#FF4D5E', '#34D17A', '#FFC83D', '#4DA3FF', '#FF7AD9']);
    },
    newyear: function (auto) {
      var m = d.getMonth(), left = winding(auto);
      garland('newyear', d.getFullYear() + (m > 5 ? 1 : 0), left);      /* the year that is starting, or the one that just did */
      var paper = fall('confetti', left);
      var sky = left > .5 ? fireworks(['#FFD98A', '#FFF3D0', '#C9D8FF', '#F2B84B'], 3.2 / left) : null;
      if (auto && m === 11 && d.getDate() === 31 && !still) {            /* midnight on the visitor's own clock, if they are here for it */
        var bell = setTimeout(function () { if (sky) sky.volley(9); if (paper) paper.burst(small ? 40 : 110); }, new Date(d.getFullYear() + 1, 0, 1) - d);
        undo.push(function () { clearTimeout(bell); });
      }
    },
    valentine: function () { garland('valentine', 0, 1); fall('petal', 1); },
    fourth: function () { garland('fourth', 0, 1); fireworks(['#FF5C7A', '#FFFFFF', '#6FA8FF'], 2); },
    halloween: function () { garland('halloween', 0, 1); fall('haunt', 1); },
    thanksgiving: function () { garland('thanksgiving', 0, 1); fall('leaf', .8); },
    autumn: function () { fall('leaf', 1); }
  };

  window.dlSeasons = {
    stop: stop,
    /* o: now (the day to show), auto (by the calendar, not picked), still (less motion), fx (falling things allowed) */
    start: function (season, o) {
      stop();
      if (!SEASON[season]) return;
      hero = document.querySelector('main .hero'); d = o.now; still = o.still; fx = o.fx; small = innerWidth < 700;
      if (document.getElementById('snow-game')) { calm = true; fx = false; } else calm = false;      /* the snowball game's own page: it has its own weather */
      SEASON[season](o.auto);
    }
  };
})();
