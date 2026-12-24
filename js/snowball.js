/* Snow Day Standoff, by Dlonem. Joined by claude-tools/build_snowball.py from claude-tools/snowball/: edit there. */
/* Snow Day Standoff: the rules of the game, with no drawing and no sound in here.
   ------------------------------------------------------------------
   The snow is W wide and D deep. y = 0 is the far edge, where the green team
   starts, and y = D is the near edge, by your thumb. Everything is measured in
   steps: a kid is about one step wide and one and a half tall.

   A snowball flies in an arc. It only hits a kid while it is low enough, so a
   throw that is too strong sails over someone close by.

   game.js calls step() sixty times a second and reads the list of events to
   know what to draw, play and count. Nothing in here looks at a clock.
   ------------------------------------------------------------------ */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;

  /* hp: hits to be out. cool: seconds between throws. wind: how long the arm goes back first. */
  const KINDS = {
    thrower: { hp: 2, speed: 1.6, cool: [2.0, 3.4], wind: .80, size: 1,    worth: 100 },
    runner:  { hp: 1, speed: 3.3, cool: [1.8, 3.0], wind: .55, size: .84, worth: 120 },
    shield:  { hp: 2, speed: 1.2, cool: [2.4, 3.8], wind: .95, size: 1.04, worth: 180, sled: 3 },
    lobber:  { hp: 2, speed: 1.1, cool: [3.0, 4.6], wind: 1.0, size: 1,    worth: 160 },
    captain: { hp: 3, speed: 2.0, cool: [1.6, 2.6], wind: .62, size: 1.12, worth: 250 },
    mini:    { hp: 1, speed: 2.4, cool: [2.2, 3.4], wind: .60, size: .74, worth: 60 },
    big:     { hp: 10, speed: 1.1, cool: [2.0, 2.8], wind: 1.0, size: 1.8, worth: 1500, boss: true },
    snowman: { hp: 16, speed: 1.3, cool: [1.8, 2.6], wind: .85, size: 2.0, worth: 2000, boss: true },
    blower:  { hp: 34, speed: 2.2, cool: [1.4, 1.8], wind: .7,  size: 1.9, worth: 3000, boss: true }
  };
  const BOSS_NAME = { big: 'Big Barry', snowman: 'The Snowman', blower: 'Snowblower Stan' };

  /* t thrower, r runner, s shield, l lobber, c captain, m mini snowman. now: who is there at the start.
     then: who climbs over the fence once only two are left standing. walls: snow walls, [side, across 0..1, how far back]. */
  const LEVELS = [
    { place: 'yard',  name: 'First snow',         now: 'ttt',    then: [],             err: 1.25, pace: 1.35, fly: 1.25 },
    { place: 'yard',  name: 'Over the fence',     now: 'ttt',    then: ['tt'],         err: 1.15, pace: 1.25, fly: 1.2 },
    { place: 'yard',  name: 'Little cousins',     now: 'ttr',    then: ['rr'],         err: 1.2,  pace: 1.2,  fly: 1.15 },
    { place: 'yard',  name: 'They built walls',   now: 'tttt',   then: ['rt'],         err: 1.05, pace: 1.15, fly: 1.12, walls: [['g', .27, 3.1], ['g', .73, 3.1], ['r', .5, 2.6]] },
    { place: 'yard',  name: 'Big Barry',          now: 'tt',     then: [],             err: 1.0,  pace: 1.15, fly: 1.1,  boss: 'big', walls: [['r', .25, 2.6], ['r', .75, 2.6]] },
    { place: 'pond',  name: 'Thin ice',           now: 'ttsr',   then: ['ts'],         err: 1.0,  pace: 1.12, fly: 1.1 },
    { place: 'pond',  name: 'Sled shields',       now: 'sstt',   then: ['sr'],         err: .95,  pace: 1.08, fly: 1.08, walls: [['r', .5, 2.6]] },
    { place: 'pond',  name: 'Look up',            now: 'lttr',   then: ['lt', 'ts'],   err: .88,  pace: 1.05, fly: 1.06, walls: [['r', .3, 2.6], ['r', .7, 2.6], ['g', .5, 3.2]] },
    { place: 'pond',  name: 'Recess',             now: 'rrrrt',  then: ['srr'],        err: .9,   pace: 1.05, fly: 1.05 },
    { place: 'pond',  name: 'The Snowman',        now: '',       then: [],             err: .9,   pace: 1,    fly: 1.05, boss: 'snowman', walls: [['r', .25, 2.6], ['r', .75, 2.6]] },
    { place: 'woods', name: 'Lanterns',           now: 'ctt',    then: ['rrt'],        err: .85,  pace: 1,    fly: 1.02, walls: [['g', .5, 3.1]] },
    { place: 'woods', name: 'The big fort',       now: 'lctt',   then: ['ts', 'ltr'],  err: .8,   pace: 1,    fly: 1,    walls: [['g', .2, 3.2], ['g', .5, 3.4], ['g', .8, 3.2], ['r', .3, 2.6], ['r', .7, 2.6]] },
    { place: 'woods', name: 'Blizzard',           now: 'sttr',   then: ['ctr', 'tt'],  err: .8,   pace: .98,  fly: 1,    wind: 1 },
    { place: 'woods', name: 'Everybody on them',  now: 'cttrr',  then: ['slt', 'rrt'], err: .8,   pace: .98,  fly: 1,    walls: [['r', .5, 2.6]] },
    { place: 'woods', name: 'Snowblower Stan',    now: 'tts',    then: [],             err: .78,  pace: .95,  fly: 1,    boss: 'blower', walls: [['r', .22, 2.6], ['r', .5, 2.4], ['r', .78, 2.6]] }
  ];
  const LETTER = { t: 'thrower', r: 'runner', s: 'shield', l: 'lobber', c: 'captain', m: 'mini' };
  const PLACES = { yard: 'The backyard', pond: 'The frozen pond', woods: 'The north woods' };

  /* pick one after every level. most: how many times it can be taken */
  const PERKS = {
    coat:   { name: 'Thicker coats',    text: 'Everyone can take one more hit.',                         most: 2 },
    mitts:  { name: 'Better mittens',   text: 'Throws power up a quarter faster.',                       most: 3 },
    boots:  { name: 'Good boots',       text: 'Everyone runs faster.',                                   most: 2 },
    packed: { name: 'Bigger snowballs', text: 'Snowballs are a third bigger, so near misses hit.',       most: 2 },
    twin:   { name: 'Two at once',      text: 'Every third throw sends two snowballs side by side.',     most: 2 },
    skid:   { name: 'Skidders',         text: 'A miss keeps sliding and can still catch someone.',       most: 1 },
    cocoa:  { name: 'More cocoa',       text: 'The green team drops hot cocoa twice as often.',          most: 2 },
    wall:   { name: 'Wall builders',    text: 'You get an extra snow wall, and yours last twice as long.', most: 2 },
    shake:  { name: 'Shake it off',     text: 'Your kids get back up in half the time.',                 most: 1 },
    friend: { name: 'One more friend',  text: 'A fourth kid joins your team.',                           most: 1, from: 3 }
  };
  const MODES = {
    easy:   { name: 'Easygoing', cool: 1.55, err: 1.5, fly: 1.22, hearts: 5, dodge: .4, pay: .7 },
    normal: { name: 'Normal',    cool: 1,    err: 1,   fly: 1,    hearts: 3, dodge: 1,  pay: 1 },
    hard:   { name: 'Hard',      cool: .74,  err: .72, fly: .9,   hearts: 3, dodge: 1.5, pay: 1.5 }
  };

  /* Endless: a budget that grows with every wave, spent on whoever is allowed yet */
  function endlessWave(n, rnd) {
    const price = { t: 2, r: 2, s: 3, l: 3, c: 5 }, allowed = 'tt' + (n > 1 ? 'r' : '') + (n > 2 ? 's' : '') + (n > 3 ? 'l' : '') + (n > 5 ? 'c' : '');
    let left = 5 + n * 1.7, out = '';
    while (left >= 2 && out.length < 11) { const k = allowed[Math.floor(rnd() * allowed.length)]; if (price[k] <= left) { out += k; left -= price[k]; } else if (left < 3) break; }
    const now = out.slice(0, Math.min(3 + Math.floor(n / 3), 6)), rest = out.slice(now.length), then = [];
    for (let i = 0; i < rest.length; i += 3) then.push(rest.slice(i, i + 3));
    const f = Math.min(n / 16, 1), places = ['yard', 'pond', 'woods'];
    return { place: places[Math.floor((n - 1) / 3) % 3], name: 'Wave ' + n, now: now, then: then, err: mix(1.1, .68, f), pace: mix(1.15, .8, f), fly: mix(1.12, .92, f),
      wind: n % 5 === 4 ? 1 : 0, boss: n % 6 === 0 ? ['big', 'snowman', 'blower'][(n / 6 - 1) % 3] : '', walls: n % 2 ? [['r', .3, 2.6], ['r', .7, 2.6]] : [['r', .5, 2.6], ['g', .3, 3.1], ['g', .7, 3.1]], wave: n };
  }

  /* o: level (a row of LEVELS), w, d, perks {name: times}, mode, seed, gold (the captain's hat) */
  function Match(o) {
    let seed = (o.seed || 1) >>> 0;
    const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const span = (a, b) => a + (b - a) * rnd(), pick = l => l[Math.floor(rnd() * l.length)];
    const L = o.level, P = o.perks || {}, M = MODES[o.mode || 'normal'], has = k => P[k] || 0;
    const S = { W: o.w, D: o.d, t: 0, level: L, reds: [], greens: [], balls: [], walls: [], items: [], events: [], over: '', overT: 0, score: 0, streak: 0, best: 0, thrown: 0, landed: 0, lost: 0, waves: L.then.slice(), wind: 0, dragon: null, throws: 0, mode: M, ko: 0 };
    let ids = 1, bossDone = false, dragonDropped = false;
    const say = (type, e) => { const v = e || {}; v.type = type; S.events.push(v); return v; };

    /* ---- setting up ---- */
    const redN = 3 + has('friend'), hearts = M.hearts + has('coat');
    for (let i = 0; i < redN; i++) S.reds.push({ id: ids++, team: 'red', look: i, x: S.W * (i + 1) / (redN + 1), y: S.D * (.8 + (i % 2) * .06), vx: 0, vy: 0, hp: hearts, max: hearts, size: 1, charge: -1, held: false, want: null, dazed: 0, safe: 0, out: false, run: 0, swing: 9, hurt: 9, hdx: 0 });
    function newcomer(kind, x, y, late) {
      const K = KINDS[kind];
      const g = { id: ids++, team: 'green', kind: kind, look: ids % 5, x: x, y: y, vx: 0, vy: 0, hp: K.hp + (K.boss && o.mode === 'hard' ? 5 : K.boss && o.mode === 'easy' ? -4 : 0), size: K.size, charge: -1, aim: null, dazed: 0, safe: 0, out: false, run: 0, swing: 9, hurt: 9, hdx: 0,
        cool: span(K.cool[0], K.cool[1]) * (late ? .5 : .75) + (S.t < 1 ? .9 : 0), way: null, wait: 0, sled: K.sled || 0, boss: !!K.boss, enter: late ? 1 : 0, dodgeT: 0, dodgeX: 0, knows: {}, phase: 0, jam: 0, spray: 0, sprayN: 0, called: 0 };
      g.max = g.hp; S.greens.push(g); if (late) say('climb', { x: x, y: y, id: g.id }); return g;
    }
    function bring(letters, late) {
      const n = letters.length;
      for (let i = 0; i < n; i++) newcomer(LETTER[letters[i]], S.W * (i + 1) / (n + 1) + span(-.3, .3), late ? .15 : span(1.1, S.D * .3), late);
    }
    bring(L.now, false);
    if (L.boss) newcomer(L.boss, S.W / 2, 2, false);
    const wall = (side, x, back) => S.walls.push({ side: side, x: x * S.W, y: side === 'g' ? back : S.D - back, w: 1.9, hp: side === 'r' && has('wall') ? 8 : 4, max: side === 'r' && has('wall') ? 8 : 4, shake: 9 });
    (L.walls || []).forEach(w => wall(w[0], w[1], w[2]));
    for (let i = 0; i < has('wall'); i++) wall('r', [.12, .88][i], 3.1);
    if (L.wind) S.wind = pick([-1, 1]) * 1.1;

    /* ---- snowballs ---- */
    const flyTime = (dist, mult) => (.46 + dist * .052) * mult;
    function toss(b) {
      const d = Math.hypot(b.x1 - b.x0, b.y1 - b.y0);
      b.t = 0; b.x = b.x0; b.y = b.y0; b.z = 1; b.dist = d; b.rise = b.rise === undefined ? .55 + d * .115 : b.rise; b.id = ids++;
      b.r = b.r || .17; b.dmg = b.dmg || 1; b.slide = 0; S.balls.push(b); return b;
    }
    const heightOf = b => mix(1, 0, b.t) + 4 * b.rise * b.t * (1 - b.t);

    function reach(charge) { return mix(1.3, S.D * .95, Math.pow(clamp(charge, 0, 1), .92)); }
    function redThrow(k) {
      const c = clamp(k.charge, 0, 1), far = reach(c), big = k.mega; k.charge = -1; k.swing = 0; k.mega = false;
      S.thrown++; S.throws++;
      const base = { team: 'red', by: k.id, y0: k.y - .3, y1: k.y - far, T: flyTime(far, 1), r: .17 * (1 + has('packed') / 3) * (big ? 2.6 : 1), dmg: big ? 3 : 1, power: c, mega: !!big, from: k.y };
      const every = has('twin') === 2 ? 2 : 3, two = has('twin') && S.throws % every === 0;
      (two ? [-.42, .42] : [0]).forEach(off => toss(Object.assign({}, base, { x0: k.x + off * .5, x1: k.x + off })));
      say('throw', { x: k.x, y: k.y, team: 'red', power: c, mega: !!big });
    }

    /* ---- the player's hands ---- */
    const able = k => k && !k.out && k.dazed <= 0;
    const api = {
      S: S, reach: reach, KINDS: KINDS,
      grab(id) { const k = S.reds.find(r => r.id === id); if (!able(k) || k.held || S.over) return false; k.held = true; k.charge = 0; k.want = { x: k.x, y: k.y }; say('grab', { id: id }); return true; },
      move(id, x, y) { const k = S.reds.find(r => r.id === id); if (k && k.held) k.want = { x: clamp(x, .45, S.W - .45), y: clamp(y, 1.6, S.D - .25) }; },
      let(id) { const k = S.reds.find(r => r.id === id); if (!k || !k.held) return; k.held = false; k.want = null; if (able(k) && k.charge >= 0 && !S.over) redThrow(k); k.charge = -1; },
      drop(id) { const k = S.reds.find(r => r.id === id); if (k && k.held) { k.held = false; k.want = null; k.charge = -1; } },      /* put the snowball down without throwing */
      nearest(x, y) { let best = null, bd = 1e9; S.reds.forEach(k => { if (!able(k) || k.held) return; const d = Math.hypot(k.x - x, (k.y - y) * .8); if (d < bd) { bd = d; best = k; } }); return best; },
      step: step
    };

    /* ---- getting hit ---- */
    function strike(k, b, dir) {
      if (k.team === 'red') {
        k.hp -= b.dmg > 1 ? 2 : 1; k.dazed = has('shake') ? .55 : 1.1; k.safe = k.dazed + .9; k.held = false; k.want = null; k.charge = -1; k.hurt = 0; k.hdx = dir; S.streak = 0;
        k.vy += 2.2;
        if (k.hp <= 0) { k.out = true; S.lost++; say('out', { id: k.id, x: k.x, y: k.y, team: 'red' }); } else say('hit', { id: k.id, x: k.x, y: k.y, team: 'red', z: 1 });
        return;
      }
      const near = b.from !== undefined && b.from - k.y < 1.9 && b.power > .75, dmg = b.dmg * (near ? 3 : 1) * (k.jam > 0 ? 2 : 1);
      k.hp -= dmg; k.hurt = 0; k.hdx = dir; S.landed++; S.streak++; S.best = Math.max(S.best, S.streak);
      if (!k.boss) { k.dazed = Math.max(k.dazed, near ? 1.4 : .85); k.charge = -1; k.aim = null; k.vy -= near ? 9 : 2.4; }
      const times = Math.min(1 + Math.floor(S.streak / 3), 5), K = KINDS[k.kind];
      let pay = 50 * times * (near ? 3 : 1);
      if (k.hp <= 0) {
        k.out = true; k.held = false; S.ko++; pay += K.worth * times;
        say('out', { id: k.id, x: k.x, y: k.y, team: 'green', kind: k.kind, boss: k.boss, near: near });
        if (!k.boss) drop(k);
        if (k.boss) { bossDone = true; S.greens.forEach(g => { if (g !== k && !g.out && g.kind === 'mini') { g.out = true; say('out', { id: g.id, x: g.x, y: g.y, team: 'green', kind: 'mini' }); } }); }
      } else say('hit', { id: k.id, x: k.x, y: k.y, team: 'green', near: near, boss: k.boss, z: k.size });
      pay = Math.round(pay * M.pay); S.score += pay; say('points', { x: k.x, y: k.y, n: pay, times: times, near: near });
    }
    function drop(k) {
      const roll = rnd(), late = L.wave ? L.wave > 4 : LEVELS.indexOf(L) >= 5, chance = .16 * (1 + has('cocoa'));
      let kind = roll < chance ? 'cocoa' : roll < chance + .09 ? 'mega' : '';
      if (!kind && late && !dragonDropped && rnd() < .16) { kind = 'dragon'; dragonDropped = true; }
      if (kind) { S.items.push({ id: ids++, kind: kind, x: clamp(k.x, .8, S.W - .8), y: Math.min(k.y + 2.2, S.D * .62), t: 0 }); say('drop', { kind: kind }); }
    }

    /* ---- one step ---- */
    function walk(k, tx, ty, speed, dt, grip) {
      const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy), v = Math.min(speed, d * 9);
      const wx = d > .02 ? dx / d * v : 0, wy = d > .02 ? dy / d * v : 0, a = 1 - Math.exp(-grip * dt);
      k.vx += (wx - k.vx) * a; k.vy += (wy - k.vy) * a;
    }
    const slick = k => L.place === 'pond' && Math.pow((k.x - S.W / 2) / (S.W * .4), 2) + Math.pow((k.y - S.D * .5) / (S.D * .2), 2) < 1;      /* the ice in the middle */
    function settle(k, dt, top, bottom) {
      k.x += k.vx * dt; k.y += k.vy * dt;
      k.x = clamp(k.x, .45, S.W - .45); k.y = clamp(k.y, top, bottom);
      k.run += Math.hypot(k.vx, k.vy) * dt; k.swing += dt; k.hurt += dt;
      if (k.dazed > 0) k.dazed -= dt; if (k.safe > 0) k.safe -= dt;
    }
    function apart(list, dt) {
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j]; if (a.out || b.out) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, need = (a.size + b.size) * .46;
        if (d < need) { const p = (need - d) * 5 * dt / d; if (!a.held) { a.x -= dx * p; a.y -= dy * p; } if (!b.held) { b.x += dx * p; b.y += dy * p; } }
      }
    }

    function step(dt) {
      S.t += dt; if (S.over) S.overT += dt;
      S.wind = L.wind ? S.wind + (Math.sin(S.t * .35) * 1.5 - S.wind) * dt * .5 : 0;
      /* your team */
      S.reds.forEach(k => {
        const fast = 5.6 * (1 + has('boots') * .22), grip = slick(k) ? 2.6 : 15;
        if (k.out) { k.vx *= .9; k.vy *= .9; }
        else if (k.dazed > 0) walk(k, k.x, k.y, 0, dt, 5);
        else if (k.held) { if (k.charge < 1) { k.charge = Math.min(1, k.charge + dt / (.95 / (1 + has('mitts') * .28))); if (k.charge === 1) say('full', { id: k.id }); } walk(k, k.want.x, k.want.y, fast, dt, grip); }
        else walk(k, k.x, k.y, 0, dt, grip);
        settle(k, dt, 1.4, S.D - .2);
      });
      apart(S.reds, dt);
      /* theirs */
      const captain = S.greens.some(g => g.kind === 'captain' && !g.out);
      S.greens.forEach(g => { if (!g.out) think(g, dt, captain); else { g.vx *= Math.exp(-4 * dt); g.vy *= Math.exp(-4 * dt); settle(g, dt, .3, S.D); } });
      apart(S.greens, dt);
      fly(dt); things(dt);
      /* is it over? */
      if (!S.over) {
        const up = S.greens.filter(g => !g.out).length;
        if (S.reds.every(k => k.out)) { S.over = 'lost'; say('lost'); }
        else if (up <= (L.boss ? 0 : 2) && S.waves.length) bring(S.waves.shift(), true);
        else if (!up && !S.waves.length) {
          S.over = 'won'; S.reds.forEach(k => { k.held = false; k.charge = -1; k.want = null; });
          const clean = S.lost === 0, sharp = S.thrown ? S.landed / S.thrown : 0;
          S.stars = 1 + (clean ? 1 : 0) + (sharp >= .5 ? 1 : 0); S.clean = clean; S.sharp = sharp;
          S.bonus = Math.round((clean ? 500 : 0) + sharp * 500) * M.pay | 0; S.score += S.bonus; say('won');
        }
      }
    }

    function think(g, dt, captain) {
      const K = KINDS[g.kind], pace = L.pace * M.cool * (captain && g.kind !== 'captain' ? .82 : 1);
      if (g.enter > 0) { g.enter -= dt * 1.2; g.vy = 1.6; settle(g, dt, 0, S.D); return; }
      if (g.jam > 0) { g.jam -= dt; if (g.jam <= 0) say('clear', { id: g.id }); }
      if (g.dazed > 0) { walk(g, g.x, g.y, 0, dt, 6); settle(g, dt, .5, S.D * .7); return; }
      if (S.over) { walk(g, g.x, g.y, 0, dt, 8); settle(g, dt, .5, S.D * .7); return; }
      /* sidestep a snowball that is about to land on you. Each one is noticed or not, once. */
      if (!g.boss) S.balls.forEach(b => {
        if (b.team !== 'red' || g.knows[b.id] || b.t < .35) return;
        if (Math.abs(b.x1 - g.x) < .75 && Math.abs(b.y1 - g.y) < 1.3) {
          g.knows[b.id] = 1;
          const quick = { runner: .34, captain: .42, thrower: .16, lobber: .1, shield: 0, mini: .12 }[g.kind] * M.dodge * (L.wave ? 1.1 : 1) * mix(.5, 1.1, clamp(LEVELS.indexOf(L) / 12, 0, 1) || (L.wave ? .8 : 0));
          if (rnd() < quick) { g.dodgeT = .34; g.dodgeX = (g.x > b.x1 ? 1 : -1) * 5.4; say('dodge', { id: g.id, x: g.x, y: g.y }); }
        }
      });
      if (g.dodgeT > 0) { g.dodgeT -= dt; g.vx = g.dodgeX; g.vy *= .8; g.charge = -1; settle(g, dt, .5, S.D * .6); return; }

      if (g.boss) { boss(g, dt, K, pace); return; }

      if (g.charge >= 0) {                                       /* arm back: you can see it coming */
        g.charge += dt / (K.wind * mix(1, L.pace, .5)); walk(g, g.x, g.y, 0, dt, 8);
        if (g.charge >= 1) { g.charge = -1; g.swing = 0; greenThrow(g, g.aim); g.cool = span(K.cool[0], K.cool[1]) * pace; g.way = null; }
        settle(g, dt, .5, S.D * .62); return;
      }
      g.cool -= dt;
      if (!g.way || Math.hypot(g.way.x - g.x, g.way.y - g.y) < .25) {
        if (g.way) { g.way = null; g.wait = g.kind === 'runner' ? span(0, .25) : span(.1, .9); }
        else if ((g.wait -= dt) <= 0) {
          const mine = S.walls.filter(w => w.side === 'g' && w.hp > 0), deep = g.kind === 'runner' ? .56 : .36;
          if (mine.length && g.kind !== 'runner' && rnd() < .5) { const w = pick(mine); g.way = { x: clamp(w.x + span(-.6, .6), .5, S.W - .5), y: w.y - .75 }; }
          else g.way = { x: clamp(g.x + span(-3.4, 3.4), .6, S.W - .6), y: span(.9, S.D * deep) };
        }
        walk(g, g.x, g.y, 0, dt, 8);
      } else walk(g, g.way.x, g.way.y, K.speed, dt, slick(g) ? 3 : 9);
      settle(g, dt, .5, S.D * .62);
      const busy = S.greens.filter(x => x.charge >= 0).length;
      if (g.cool <= 0 && busy < 3) { const t = target(); if (t) { g.charge = 0; g.aim = t.id; if (g.kind === 'lobber') { const k = t; g.mark = { x: clamp(k.x + span(-.5, .5), .6, S.W - .6), y: clamp(k.y + span(-.4, .4), S.D * .4, S.D - .4) }; } say('wind', { id: g.id }); } }
    }
    function target() { const l = S.reds.filter(k => !k.out && k.safe <= 0); return l.length ? pick(l) : pick(S.reds.filter(k => !k.out)); }
    function greenThrow(g, id) {
      const k = S.reds.find(r => r.id === id && !r.out) || target(); if (!k) return;
      const err = L.err * M.err;
      if (g.kind === 'lobber') { const m = g.mark; toss({ team: 'green', by: g.id, x0: g.x, y0: g.y, x1: m.x, y1: m.y, T: 1.75 * mix(1, M.fly, .7), rise: 4.6, r: .3, dmg: 1, lob: true, burst: 1.05 }); say('throw', { x: g.x, y: g.y, team: 'green', lob: true }); return; }
      const d = Math.hypot(k.x - g.x, k.y - g.y), T = flyTime(d, L.fly * M.fly * 1.12), lead = clamp(1.25 - L.err, 0, .5);
      const x1 = k.x + k.vx * T * lead + (rnd() + rnd() - 1) * err, y1 = k.y + .1 + (rnd() + rnd() - 1) * err * .8;
      toss({ team: 'green', by: g.id, x0: g.x, y0: g.y + .2, x1: x1, y1: y1, T: T }); say('throw', { x: g.x, y: g.y, team: 'green' });
    }

    function boss(g, dt, K, pace) {
      const low = g.hp / g.max;
      if (g.kind === 'big' && low < .5 && !g.called) { g.called = 1; bring('rr', true); say('shout', { id: g.id, text: 'Cousins! Get out here!' }); }
      if (g.kind === 'snowman') { const part = low < .34 ? 2 : low < .67 ? 1 : 0; if (part > g.phase) { g.phase = part; say('part', { id: g.id, x: g.x, y: g.y, part: part }); for (let i = 0; i < 2 + (part - 1); i++) newcomer('mini', clamp(g.x + (i - .5) * 1.6, .6, S.W - .6), g.y + .6, false).cool = 2 + i; } }
      const speed = K.speed * (1 + (1 - low) * .7);
      if (g.kind === 'blower') {
        if (low < .5 && !g.called) { g.called = 1; bring('trr', true); say('shout', { id: g.id, text: 'Everybody, now!' }); }
        if (g.jam > 0) { walk(g, g.x, g.y, 0, dt, 5); settle(g, dt, 1.4, S.D * .4); return; }
        if (g.spray > 0) {
          g.spray -= dt; if (!g.way) g.way = { x: g.x < S.W / 2 ? S.W - 1.4 : 1.4, y: 1.6 };
          walk(g, g.way.x, 1.6, speed * 1.25, dt, 6);
          if ((g.sprayT = (g.sprayT || 0) - dt) <= 0) { g.sprayT = .15 * mix(1, M.cool, .6); const f = g.sprayN++, x1 = clamp(g.x + Math.sin(f * .9) * 1.7, .3, S.W - .3); toss({ team: 'green', by: g.id, x0: g.x, y0: g.y + .5, x1: x1, y1: S.D * (.6 + .34 * ((f * .37) % 1)), T: 1.0 * L.fly * M.fly, r: .2, rise: 1.9 }); say('throw', { x: g.x, y: g.y, team: 'green', spray: true }); }
          if (g.spray <= 0) { g.jam = 2.7; g.way = null; g.cool = .5; say('jam', { id: g.id, x: g.x, y: g.y }); }
          settle(g, dt, 1.4, S.D * .4); return;
        }
        g.cool -= dt; if (!g.way || Math.abs(g.way.x - g.x) < .3) g.way = { x: span(1.4, S.W - 1.4), y: span(1.3, 2.2) };
        walk(g, g.way.x, g.way.y, speed, dt, 5); settle(g, dt, 1.4, S.D * .4);
        if (g.cool <= 0) { g.spray = 2.6; g.sprayN = 0; g.way = { x: g.x < S.W / 2 ? S.W - 1.2 : 1.2, y: 1.6 }; say('rev', { id: g.id }); }
        return;
      }
      if (g.charge >= 0) {
        g.charge += dt / K.wind; walk(g, g.x, g.y, 0, dt, 6);
        if (g.charge >= 1) {
          g.charge = -1; g.swing = 0; g.turn = (g.turn || 0) + 1; g.cool = span(K.cool[0], K.cool[1]) * pace * mix(.7, 1, low); const k = target();
          if (k) {
            const d = Math.hypot(k.x - g.x, k.y - g.y), e = L.err * M.err * .5;
            if (g.kind === 'big' && g.turn % 3 === 0) toss({ team: 'green', by: g.id, x0: g.x, y0: g.y + .3, x1: g.mark.x, y1: g.mark.y, T: 1.7 * mix(1, M.fly, .7), rise: 3.4, r: .62, dmg: 2, lob: true, burst: 1.5 });
            else { const n = g.kind === 'snowman' ? 4 + (g.phase ? 1 : 0) : 3, wide = g.kind === 'snowman' ? 1.5 : 1.25; for (let i = 0; i < n; i++) toss({ team: 'green', by: g.id, x0: g.x, y0: g.y + .3, x1: k.x + (i - (n - 1) / 2) * wide + span(-e, e), y1: k.y + span(-.3, .5), T: flyTime(d, L.fly * M.fly * 1.28) }); }
            say('throw', { x: g.x, y: g.y, team: 'green', boss: true });
          }
          g.way = null; g.mark = null;
        }
        settle(g, dt, 1.5, S.D * .42); return;
      }
      g.cool -= dt;
      if (!g.way || Math.hypot(g.way.x - g.x, g.way.y - g.y) < .3) g.way = { x: span(1.3, S.W - 1.3), y: span(1.7, S.D * .33) };
      walk(g, g.way.x, g.way.y, speed, dt, 5); settle(g, dt, 1.5, S.D * .42);
      if (g.cool <= 0) { g.charge = 0; if (g.kind === 'big' && (g.turn || 0) % 3 === 2) { const k = target(); if (k) g.mark = { x: k.x, y: k.y }; else g.mark = { x: S.W / 2, y: S.D * .8 }; } say('wind', { id: g.id }); }
    }

    function fly(dt) {
      for (let i = S.balls.length - 1; i >= 0; i--) {
        const b = S.balls[i];
        if (b.slide > 0) { b.slide -= dt; b.y -= 4.2 * dt * b.slide / .5; b.z = .12; if (b.slide <= 0) { S.balls.splice(i, 1); say('splat', { x: b.x, y: b.y, r: b.r * .7, soft: true }); continue; } }
        else {
          const py = b.y; b.t += dt / b.T;
          b.x = mix(b.x0, b.x1, b.t) + S.wind * b.t * b.t * (b.team === 'red' ? 1 : .6); b.y = mix(b.y0, b.y1, b.t); b.z = heightOf(b);
          /* snow walls stop anything that is low enough */
          let stopped = false;
          for (const w of S.walls) if (w.hp > 0 && !b.lob && Math.abs(b.x - w.x) < w.w / 2 + b.r * .5 && (py - w.y) * (b.y - w.y) <= 0 && py !== b.y && b.z < .85 * mix(.55, 1, w.hp / w.max) && b.t > .12) {
            w.hp -= b.mega ? 3 : 1; w.shake = 0; say(w.hp > 0 ? 'wall' : 'crumble', { x: b.x, y: w.y, w: w }); stopped = true; break;
          }
          if (stopped) { S.balls.splice(i, 1); if (b.team === 'red') S.streak = 0; continue; }
        }
        /* anyone in the way? */
        const foes = b.team === 'red' ? S.greens : S.reds; let done = false;
        if (!b.lob) for (const k of foes) {
          if (k.out || k.enter > 0 || (k.team === 'red' && k.safe > 0)) continue;
          if (Math.abs(b.x - k.x) < .4 * k.size + b.r && Math.abs(b.y - k.y) < .36 * Math.max(1, k.size * .8) + b.r * .5 && b.z < 1.42 * k.size && b.z > -.1) {
            if (b.team === 'red' && k.sled > 0 && k.charge < 0 && k.dazed <= 0) { k.sled -= b.mega ? 3 : 1; k.hurt = 0; k.vy -= 1.4; say(k.sled > 0 ? 'block' : 'unsled', { x: k.x, y: k.y, id: k.id }); S.streak = Math.max(0, S.streak); done = true; break; }
            if (b.team === 'red' && k.kind === 'blower' && k.jam <= 0) { say('block', { x: k.x, y: k.y, id: k.id }); done = true; break; }
            strike(k, b, b.x < k.x ? 1 : -1); say('splat', { x: b.x, y: k.y + .05, z: Math.max(b.z, .3), r: b.r, on: k.team }); done = true; if (b.mega) splash(b, 1.3); break;
          }
        }
        if (done) { S.balls.splice(i, 1); continue; }
        if (b.t >= 1 && b.slide <= 0) {
          if (b.burst) splash(b, b.burst);
          else if (b.mega) splash(b, 1.3);
          else if (b.team === 'red') {
            if (has('skid') && !b.slid) { b.slid = true; b.slide = .5; say('splat', { x: b.x, y: b.y, r: b.r * .6, soft: true }); continue; }
            S.streak = 0; say('miss', { x: b.x, y: b.y });
          }
          say('splat', { x: b.x, y: b.y, r: b.r, z: 0 }); S.balls.splice(i, 1);
        }
      }
    }
    function splash(b, wide) {
      say('boom', { x: b.x, y: b.y, r: wide });
      (b.team === 'red' ? S.greens : S.reds).forEach(k => { if (!k.out && !(k.enter > 0) && !(k.team === 'red' && k.safe > 0) && Math.hypot(k.x - b.x, (k.y - b.y) * 1.15) < wide && k.hurt > .05 && !(k.kind === 'blower' && k.jam <= 0)) strike(k, b, k.x > b.x ? 1 : -1); });
    }

    function things(dt) {
      S.walls.forEach(w => { w.shake += dt; });
      for (let i = S.items.length - 1; i >= 0; i--) {
        const it = S.items[i]; it.t += dt;
        const k = S.reds.find(r => !r.out && r.dazed <= 0 && Math.hypot(r.x - it.x, r.y - it.y) < .85);
        if (k && it.t > .35) {
          S.items.splice(i, 1); S.score += 25; say('take', { kind: it.kind, x: it.x, y: it.y, id: k.id });
          if (it.kind === 'cocoa') S.reds.forEach(r => { if (!r.out && (r === k || has('cocoa') > 1)) r.hp = Math.min(r.max, r.hp + (r === k ? 2 : 1)); });
          else if (it.kind === 'mega') k.mega = true;
          else { S.dragon = { t: 0, dir: k.x < S.W / 2 ? 1 : -1, hit: {} }; say('dragon'); }
        } else if (it.t > 11) { S.items.splice(i, 1); say('gone', { x: it.x, y: it.y }); }
      }
      const d = S.dragon;
      if (d) {
        d.t += dt / 3.1; d.x = d.dir > 0 ? mix(-2.5, S.W + 2.5, d.t) : mix(S.W + 2.5, -2.5, d.t); d.y = S.D * .27;
        S.greens.forEach(g => { if (!g.out && !d.hit[g.id] && !(g.enter > 0) && Math.abs(g.x - d.x) < .8) { d.hit[g.id] = 1; const jam = g.jam; if (g.kind === 'blower') g.jam = Math.max(g.jam, .01); g.sled = 0; strike(g, { dmg: g.boss ? 2 : 3, power: 0 }, d.dir); if (g.kind === 'blower') g.jam = jam; } });
        S.walls.forEach(w => { if (w.side === 'g' && w.hp > 0 && Math.abs(w.x - d.x) < .8) { w.hp = 0; w.shake = 0; say('crumble', { x: w.x, y: w.y, w: w, melt: true }); } });
        if (d.t >= 1) S.dragon = null;
      }
    }
    return api;
  }

  /* three perks to choose from: never one you have all of, never the same three */
  function offer(perks, levelIndex, rnd) {
    const l = Object.keys(PERKS).filter(k => (perks[k] || 0) < PERKS[k].most && levelIndex >= (PERKS[k].from || 0)), out = [];
    if (levelIndex === 4 && !perks.friend) { out.push('friend'); l.splice(l.indexOf('friend'), 1); }
    while (out.length < 3 && l.length) out.push(l.splice(Math.floor(rnd() * l.length), 1)[0]);
    return out;
  }

  root.SnowRules = { KINDS: KINDS, BOSS_NAME: BOSS_NAME, LEVELS: LEVELS, PLACES: PLACES, PERKS: PERKS, MODES: MODES, Match: Match, offer: offer, endlessWave: endlessWave };
})(typeof window === 'undefined' ? module.exports : window);
/* Snow Day Standoff: everything you see, drawn in code. No picture files.
   ------------------------------------------------------------------
   Kids are drawn standing on 0,0 in steps (one step is about one kid wide),
   so the same drawing works at any size. Red are your friends: bobble hats and
   long scarves, seen from behind while they throw. Green faces you, and each
   kind has its own hat, so you can tell them apart without the colours.
   ------------------------------------------------------------------ */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const INK = 'rgba(48,30,84,.62)';
  const SKIN = ['#F9D2B2', '#C98A5E', '#FFE0C6', '#8A5636', '#E8B48C'], HAIR = ['#6B3B1F', '#231815', '#E2A23C', '#1D1718', '#9A3F1D'];
  const RED = { a: '#DB3549', b: '#A91F3B', c: '#F4808C', trim: '#FFF1DE', leg: '#3B3470', boot: '#6A4028' };
  const GREEN = { a: '#2E9E58', b: '#1A6E3C', c: '#7FD69B', trim: '#F2F7C9', leg: '#2D3A56', boot: '#3E2F2A' };

  function shape(c, fill, line, w) { if (fill) { c.fillStyle = fill; c.fill(); } if (line !== 0) { c.lineWidth = w || .038; c.strokeStyle = line || INK; c.stroke(); } }
  function ball(c, x, y, r) {
    c.beginPath(); c.arc(x, y, r, 0, TAU); shape(c, '#FFFFFF', 'rgba(82,104,186,.75)', .035);
    c.beginPath(); c.arc(x + r * .18, y + r * .22, r * .72, .1, 2.2); c.lineWidth = r * .3; c.strokeStyle = 'rgba(152,172,232,.45)'; c.stroke();
  }
  function limb(c, x0, y0, x1, y1, w, col) { c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = w + .07; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }

  /* ---- hats: drawn round a head at 0,-1.06 ---- */
  const HAT = {
    bobble(c, T, k, gold) {
      const col = gold ? '#F4B72E' : T.a, dark = gold ? '#C4841A' : T.b;
      c.beginPath(); c.moveTo(-.36, -1.16); c.bezierCurveTo(-.4, -1.62, .4, -1.62, .36, -1.16); c.closePath(); shape(c, col);
      c.save(); c.clip(); c.strokeStyle = k.look % 2 ? T.trim : dark; c.lineWidth = k.look % 2 ? .07 : .035; c.beginPath();
      if (k.look % 2) { c.moveTo(-.4, -1.33); c.lineTo(.4, -1.33); } else for (let i = -3; i < 4; i++) { c.moveTo(i * .1, -1.6); c.lineTo(i * .115, -1.1); } c.stroke(); c.restore();
      c.beginPath(); c.roundRect(-.4, -1.24, .8, .17, .085); shape(c, T.trim);
      c.beginPath(); c.arc(0, -1.57, .125, 0, TAU); shape(c, gold ? '#FFF6D2' : T.trim);
    },
    flaps(c, T) {
      c.beginPath(); c.roundRect(-.43, -1.2, .19, .4, .09); shape(c, T.b); c.beginPath(); c.roundRect(.24, -1.2, .19, .4, .09); shape(c, T.b);
      c.beginPath(); c.moveTo(-.38, -1.14); c.bezierCurveTo(-.42, -1.6, .42, -1.6, .38, -1.14); c.closePath(); shape(c, T.a);
      c.beginPath(); c.roundRect(-.36, -1.36, .72, .25, .1); shape(c, T.trim);
    },
    stocking(c, T, k, t) {
      const w = Math.sin(t * 3 + k.look) * .05 - clamp(k.vx || 0, -3, 3) * .05;
      c.beginPath(); c.moveTo(-.36, -1.15); c.bezierCurveTo(-.36, -1.6, -.06, -1.72, .22 + w, -1.62); c.bezierCurveTo(.46 + w, -1.52, .52 + w, -1.3, .5 + w, -1.16); c.bezierCurveTo(.44, -1.3, .36, -1.36, .36, -1.15); c.closePath(); shape(c, T.a);
      c.beginPath(); c.roundRect(-.4, -1.24, .8, .16, .08); shape(c, T.trim); c.beginPath(); c.arc(.5 + w, -1.1, .085, 0, TAU); shape(c, T.trim);
    },
    propeller(c, T, k, t) {
      c.beginPath(); c.moveTo(-.36, -1.14); c.bezierCurveTo(-.4, -1.56, .4, -1.56, .36, -1.14); c.closePath(); shape(c, T.c);
      c.beginPath(); c.moveTo(0, -1.45); c.bezierCurveTo(-.14, -1.4, -.16, -1.2, -.14, -1.14); c.lineTo(.14, -1.14); c.bezierCurveTo(.16, -1.2, .14, -1.4, 0, -1.45); shape(c, T.a, 0);
      c.beginPath(); c.moveTo(0, -1.45); c.lineTo(0, -1.56); c.lineWidth = .05; c.strokeStyle = INK; c.stroke();
      const s = Math.cos(t * (k.kind === 'runner' ? 22 : 9)); c.beginPath(); c.ellipse(.15 * s, -1.57, .17 * Math.abs(s) + .02, .05, 0, 0, TAU); shape(c, '#FFD45C', INK, .025); c.beginPath(); c.ellipse(-.15 * s, -1.57, .17 * Math.abs(s) + .02, .05, 0, 0, TAU); shape(c, '#F2675E', INK, .025);
    },
    pan(c) {                                                     /* a saucepan, handle and all */
      c.beginPath(); c.roundRect(.3, -1.33, .48, .09, .04); shape(c, '#4A4660');
      c.beginPath(); c.moveTo(-.4, -1.12); c.lineTo(-.37, -1.5); c.quadraticCurveTo(0, -1.58, .37, -1.5); c.lineTo(.4, -1.12); c.closePath(); shape(c, '#A9B4CC');
      c.beginPath(); c.moveTo(-.28, -1.46); c.lineTo(-.3, -1.18); c.lineWidth = .07; c.strokeStyle = 'rgba(255,255,255,.65)'; c.stroke();
      c.beginPath(); c.ellipse(0, -1.12, .42, .07, 0, 0, TAU); shape(c, '#C9D2E6');
    },
    goggles(c, T) {
      HAT.flaps(c, T); c.beginPath(); c.roundRect(-.3, -1.4, .27, .19, .08); shape(c, '#FFC23D'); c.beginPath(); c.roundRect(.03, -1.4, .27, .19, .08); shape(c, '#FFC23D');
      c.beginPath(); c.moveTo(-.22, -1.36); c.lineTo(-.14, -1.26); c.moveTo(.11, -1.36); c.lineTo(.19, -1.26); c.lineWidth = .035; c.strokeStyle = '#FFF6DA'; c.stroke();
    },
    tall(c, T) {
      c.beginPath(); c.moveTo(-.31, -1.18); c.lineTo(-.34, -1.72); c.quadraticCurveTo(0, -1.8, .34, -1.72); c.lineTo(.31, -1.18); c.closePath(); shape(c, T.b);
      c.beginPath(); c.moveTo(-.4, -1.16); c.quadraticCurveTo(0, -1.02, .4, -1.16); c.lineTo(.36, -1.27); c.lineTo(-.36, -1.27); c.closePath(); shape(c, '#F4B72E');
      star(c, 0, -1.49, .13, '#FFD45C');
    },
    muffs(c) {
      c.beginPath(); c.arc(0, -1.08, .4, Math.PI * 1.1, Math.PI * 1.9); c.lineWidth = .1; c.strokeStyle = INK; c.stroke(); c.lineWidth = .06; c.strokeStyle = '#F2675E'; c.stroke();
      [-1, 1].forEach(s => { c.beginPath(); c.arc(s * .37, -1.03, .13, 0, TAU); shape(c, '#F2675E'); });
      c.beginPath(); c.moveTo(-.3, -1.24); c.bezierCurveTo(-.32, -1.5, -.05, -1.42, 0, -1.52); c.bezierCurveTo(.05, -1.42, .32, -1.5, .3, -1.24); c.quadraticCurveTo(0, -1.4, -.3, -1.24); shape(c, '#C9632B');
    }
  };
  function star(c, x, y, r, col) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); shape(c, col, INK, .025); }

  function face(c, mood, t, k) {
    const blink = (t * .7 + k.look * 1.7) % 3.4 < .1;
    c.fillStyle = 'rgba(240,96,96,.42)'; c.beginPath(); c.ellipse(-.21, -.95, .075, .05, 0, 0, TAU); c.ellipse(.21, -.95, .075, .05, 0, 0, TAU); c.fill();
    c.strokeStyle = c.fillStyle = '#2A1B3D'; c.lineCap = 'round'; c.lineWidth = .045;
    if (mood === 'dazed') { [-1, 1].forEach(s => { c.beginPath(); c.moveTo(s * .13 - .05, -1.08); c.lineTo(s * .13 + .05, -.99); c.moveTo(s * .13 + .05, -1.08); c.lineTo(s * .13 - .05, -.99); c.stroke(); }); c.beginPath(); c.ellipse(0, -.86, .07, .055, 0, 0, TAU); c.fill(); return; }
    if (blink || mood === 'joy') [-1, 1].forEach(s => { c.beginPath(); c.arc(s * .13, -1.01, .055, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); });
    else [-1, 1].forEach(s => { c.beginPath(); c.ellipse(s * .13, -1.03, .043, .062, 0, 0, TAU); c.fill(); });
    if (mood === 'sly') { c.beginPath(); c.moveTo(-.22, -1.15); c.lineTo(-.08, -1.11); c.moveTo(.22, -1.15); c.lineTo(.08, -1.11); c.stroke(); }
    if (mood === 'joy') { c.beginPath(); c.arc(0, -.92, .1, 0, Math.PI); c.closePath(); c.fillStyle = '#8E2036'; c.fill(); }
    else if (mood === 'effort') { c.beginPath(); c.roundRect(-.08, -.91, .16, .07, .03); shape(c, '#fff', '#2A1B3D', .025); }
    else { c.beginPath(); c.arc(mood === 'sly' ? .03 : 0, -.94, .08, .25, Math.PI - .5); c.stroke(); }
  }

  /* one kid. o: up (seen from behind), mood, gold */
  function kid(c, k, t, o) {
    o = o || {};
    const T = k.team === 'red' ? RED : GREEN, up = !!o.up, still = Math.hypot(k.vx || 0, k.vy || 0) < .35, ph = (k.run || 0) * 4.4;
    const step = still ? 0 : Math.sin(ph), bob = still ? Math.sin(t * 2.6 + k.look) * .012 : Math.abs(Math.cos(ph)) * .06, ch = k.charge > 0 ? clamp(k.charge, 0, 1) : 0, sw = k.swing === undefined ? 9 : k.swing;
    const lean = clamp((k.vx || 0) * .028, -.16, .16) + (k.hurt < .3 ? k.hdx * .22 * (1 - k.hurt / .3) : 0), squash = k.hurt < .22 ? 1 - .18 * Math.sin(k.hurt / .22 * Math.PI) : 1;
    c.save(); c.lineJoin = 'round'; c.rotate(lean); c.scale(2 - squash, squash);
    /* legs */
    [-1, 1].forEach(s => { const f = s * step * .14; limb(c, s * .14, -.36, s * .15 + f * .4, -.13 - Math.max(0, f) * .7, .17, T.leg); c.beginPath(); c.roundRect(s * .15 + f * .4 - .12, -.17 - Math.max(0, f) * .7, .24, .17, .07); shape(c, T.boot); });
    c.translate(0, -bob);
    /* where the mittens are. The right one throws. */
    let hx = .43, hy = -.46, ox = -.43, oy = -.46 + step * .06;
    if (!still) { hy -= step * .1; }
    if (ch) { const e = Math.sqrt(ch), shake = ch >= 1 ? Math.sin(t * 46) * .012 : 0; hx = mix(.43, .52, e) + shake; hy = mix(-.46, -1.3, e); ox = mix(-.43, -.5, e); oy = mix(-.46, up ? -.98 : -.7, e); }
    else if (sw < .3) { const e = sw / .3; hx = mix(.18, .43, e * e); hy = up ? mix(-1.42, -.46, e * e) : mix(-.5, -.46, e); }
    if (o.wave) { hx = .5 + Math.sin(t * 9) * .07; hy = -1.34; }
    if (o.cheer) { hx = .46; ox = -.46; hy = oy = -1.36 - Math.abs(Math.sin(t * 8 + k.look)) * .08; }
    if (k.dazed > 0) { hx = .5; hy = -.62 + Math.sin(t * 7) * .05; ox = -.5; oy = -.62 - Math.sin(t * 7) * .05; }
    const arm = (sx, x, y) => { limb(c, sx, -.74, x, y, .19, T.b); c.beginPath(); c.arc(x, y, .115, 0, TAU); shape(c, T.trim); };
    if (up) arm(-.27, ox, oy);
    /* coat */
    c.beginPath(); c.moveTo(-.24, -.84); c.bezierCurveTo(-.42, -.72, -.44, -.44, -.38, -.27); c.quadraticCurveTo(0, -.19, .38, -.27); c.bezierCurveTo(.44, -.44, .42, -.72, .24, -.84); c.closePath(); shape(c, T.a);
    c.save(); c.clip();
    c.fillStyle = T.b; c.globalAlpha = .55; c.fillRect(.14, -1, .4, 1); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(48,20,60,.22)'; c.lineWidth = .035; c.beginPath(); c.moveTo(-.5, -.63); c.quadraticCurveTo(0, -.55, .5, -.63); c.moveTo(-.5, -.45); c.quadraticCurveTo(0, -.37, .5, -.45); c.stroke();
    if (k.kind === 'big') { c.strokeStyle = 'rgba(20,40,26,.55)'; c.lineWidth = .06; c.beginPath(); for (let i = -2; i < 3; i++) { c.moveTo(i * .16, -1); c.lineTo(i * .16, 0); } c.moveTo(-.5, -.7); c.lineTo(.5, -.7); c.moveTo(-.5, -.52); c.lineTo(.5, -.52); c.moveTo(-.5, -.35); c.lineTo(.5, -.35); c.stroke(); }
    c.fillStyle = T.trim; c.fillRect(-.5, -.31, 1, .1);
    if (!up) { c.fillRect(-.03, -.9, .06, .62); c.fillStyle = '#4A2E1C'; [-.62, -.44].forEach(y => { c.beginPath(); c.arc(.07, y, .028, 0, TAU); c.fill(); }); }
    c.restore();
    /* scarf */
    const flap = Math.sin(t * 5 + k.look) * .05 - (k.vx || 0) * .045;
    const tail = () => { [[-.02, .5], [.1, .4]].forEach((q, i) => { c.beginPath(); c.moveTo(q[0], -.8); c.quadraticCurveTo(q[0] + flap * .5, -.65, q[0] + flap + (i ? .05 : -.03), -.8 + q[1]); c.lineWidth = .17; c.lineCap = 'butt'; c.strokeStyle = INK; c.stroke(); c.lineWidth = .125; c.strokeStyle = i ? T.c : T.trim; c.stroke(); }); };
    if (k.kind !== 'mini') { if (up || k.team === 'red') tail(); c.beginPath(); c.ellipse(0, -.81, .29, .1, 0, 0, TAU); shape(c, T.trim); c.beginPath(); c.moveTo(-.12, -.75); c.lineTo(-.09, -.88); c.moveTo(.08, -.74); c.lineTo(.11, -.88); c.lineWidth = .05; c.strokeStyle = T.a; c.stroke(); }
    /* head */
    const skin = SKIN[k.look % 5], hair = HAIR[k.look % 5];
    c.save(); c.translate(0, k.dazed > 0 ? Math.sin(t * 9) * .012 : 0); c.rotate(k.dazed > 0 ? Math.sin(t * 5) * .09 : 0);
    if (up) {
      const s = o.side || 1;
      c.beginPath(); c.arc(0, -1.06, .335, 0, TAU); shape(c, skin);
      c.save(); c.clip(); c.fillStyle = hair; c.beginPath(); c.ellipse(-s * .1, -1.04, .34, .36, 0, 0, TAU); c.fill(); c.restore();
      c.fillStyle = 'rgba(240,96,96,.45)'; c.beginPath(); c.ellipse(s * .27, -.95, .045, .05, 0, 0, TAU); c.fill(); c.fillStyle = '#2A1B3D'; c.beginPath(); c.ellipse(s * .275, -1.05, .024, .05, 0, 0, TAU); c.fill();
      if (k.look === 2) [-1, 1].forEach(q => { c.beginPath(); c.ellipse(q * .33, -.8, .075, .17, q * .25, 0, TAU); shape(c, hair); });
    } else {
      if (k.look === 2) [-1, 1].forEach(q => { c.beginPath(); c.ellipse(q * .35, -.83, .08, .18, -q * .2, 0, TAU); shape(c, hair); });
      c.beginPath(); c.arc(0, -1.05, .335, 0, TAU); shape(c, skin);
      c.save(); c.clip(); c.fillStyle = hair; c.beginPath(); c.ellipse(0, -1.3, .36, .19, 0, 0, TAU); c.fill(); c.restore();
      face(c, k.dazed > 0 ? 'dazed' : o.mood || (ch ? 'effort' : k.team === 'green' ? 'sly' : 'smile'), t, k);
    }
    const hat = k.team === 'red' ? (k.look % 5 === 1 ? 'flaps' : 'bobble') : { thrower: 'stocking', runner: 'propeller', shield: 'pan', lobber: 'goggles', captain: 'tall', big: 'muffs' }[k.kind] || 'stocking';
    if (o.nohat !== true) HAT[k.team === 'red' && o.gold ? 'bobble' : hat](c, T, k, k.team === 'red' ? !!o.gold : t, t);
    if (up && k.look % 5 === 1 && o.nohat !== true && !o.gold) { c.beginPath(); c.moveTo(-.31, -1.2); c.quadraticCurveTo(-.36, -.84, -.2, -.79); c.lineTo(.2, -.79); c.quadraticCurveTo(.36, -.84, .31, -1.2); c.closePath(); shape(c, T.a); c.beginPath(); c.moveTo(0, -1.18); c.lineTo(0, -.81); c.lineWidth = .035; c.strokeStyle = 'rgba(70,10,30,.45)'; c.stroke(); }      /* the flapped hat covers the back of the head */
    c.restore();
    if (!up) arm(-.27, ox, oy);
    /* what they carry */
    if (k.kind === 'lobber' && !up) { limb(c, hx, hy, hx + .06, hy - .52, .06, '#B4763E'); c.beginPath(); c.ellipse(hx + .07, hy - .62, .17, .13, 0, 0, TAU); shape(c, '#D8A05E'); if (ch) ball(c, hx + .07, hy - .68, .13); }
    else if (ch) ball(c, hx + .02, hy - .13, (k.mega ? .2 : .1) + ch * (k.mega ? .22 : .08));
    else if (k.mega) ball(c, hx + .04, hy - .1, .2);
    arm(.27, hx, hy);
    if (k.sled > 0 && ch === 0 && !(k.dazed > 0)) sled(c, k.sled, k.hurt);
    if (k.kind === 'captain') { c.beginPath(); c.arc(.06, -.58, .06, 0, TAU); shape(c, '#FFD45C'); }
    c.restore();
    if (k.dazed > 0) for (let i = 0; i < 3; i++) { const a = t * 5 + i * TAU / 3; c.save(); c.translate(Math.cos(a) * .42, -1.62 + Math.sin(a) * .1); star(c, 0, 0, .09, '#FFD45C'); c.restore(); }
  }
  function sled(c, left, hurt) {
    const j = hurt < .2 ? Math.sin(hurt * 60) * .04 : 0;
    c.save(); c.translate(j, 0); c.beginPath(); c.moveTo(-.42, -.06); c.lineTo(-.42, -.62); c.quadraticCurveTo(-.42, -.84, 0, -.86); c.quadraticCurveTo(.42, -.84, .42, -.62); c.lineTo(.42, -.06); c.closePath(); shape(c, '#C9813F');
    c.beginPath(); [-.2, 0, .2].forEach(x => { c.moveTo(x, -.82); c.lineTo(x, -.08); }); c.lineWidth = .03; c.strokeStyle = 'rgba(70,34,12,.5)'; c.stroke();
    c.fillStyle = '#8C4F22'; c.fillRect(-.42, -.64, .84, .09); c.fillRect(-.42, -.27, .84, .09);
    if (left < 3) { c.beginPath(); c.moveTo(.1, -.82); c.lineTo(-.02, -.58); c.lineTo(.12, -.42); if (left < 2) { c.lineTo(-.1, -.14); c.moveTo(-.3, -.72); c.lineTo(-.14, -.46); } c.lineWidth = .045; c.strokeStyle = '#4A2710'; c.stroke(); }
    c.restore();
  }

  /* out of the fight: snowed under, hat on top, waving a white flag */
  function snowed(c, k, t, age, o) {
    const T = k.team === 'red' ? RED : GREEN;
    if (age < .42) { const e = age / .42; c.save(); c.translate(0, -Math.sin(e * Math.PI) * .7); c.rotate((k.hdx || 1) * e * 1.5); kid(c, Object.assign({}, k, { dazed: 1, hurt: 9, charge: -1, swing: 9, sled: 0 }), t, { up: false }); c.restore(); return; }
    const g = Math.min(1, (age - .42) / .25), pop = 1 + Math.sin(g * Math.PI) * .18;
    c.save(); c.scale(pop, g * pop);
    c.beginPath(); c.moveTo(-.66, 0); c.bezierCurveTo(-.6, -.34, -.34, -.62, 0, -.62); c.bezierCurveTo(.36, -.62, .62, -.32, .66, 0); c.quadraticCurveTo(0, .12, -.66, 0); shape(c, '#F7FAFF', 'rgba(82,104,186,.6)', .035);
    c.beginPath(); c.moveTo(.1, -.56); c.bezierCurveTo(.4, -.46, .52, -.24, .56, -.02); c.lineTo(.2, .03); c.closePath(); c.fillStyle = 'rgba(150,172,232,.32)'; c.fill();
    c.save(); c.translate(-.06, .34); c.rotate(-.14); c.beginPath(); c.arc(0, -1.02, .31, Math.PI * .93, Math.PI * 2.07); c.closePath(); shape(c, SKIN[k.look % 5]);
    c.fillStyle = '#2A1B3D'; if ((t + k.look) % 2.6 > .12) [-1, 1].forEach(s => { c.beginPath(); c.arc(s * .11, -1.04, .038, 0, TAU); c.fill(); });
    c.translate(0, -.04); if (k.team === 'red') HAT.bobble(c, T, k, o && o.gold); else (HAT[{ runner: 'propeller', shield: 'pan', lobber: 'goggles', captain: 'tall', big: 'muffs' }[k.kind]] || HAT.stocking)(c, T, k, t); c.restore();
    const w = Math.sin(t * 4 + k.look) * .13; c.save(); c.translate(.42, -.3); c.rotate(w); limb(c, 0, .1, 0, -.62, .04, '#8C5A32'); c.beginPath(); c.moveTo(0, -.62); c.quadraticCurveTo(.16, -.7 + w * .3, .34, -.6); c.lineTo(.32, -.36); c.quadraticCurveTo(.16, -.46 + w * .3, 0, -.38); c.closePath(); shape(c, '#FFFFFF'); c.restore();
    c.restore();
  }

  function snowman(c, k, t) {
    const part = k.phase || 0, ch = k.charge > 0 ? clamp(k.charge, 0, 1) : 0, hop = Math.abs(Math.sin((k.run || 0) * 2.4)) * .12, sq = k.hurt < .22 ? 1 - .12 * Math.sin(k.hurt / .22 * Math.PI) : 1;
    c.save(); c.lineJoin = 'round'; c.scale(2 - sq, sq);
    const lump = (y, r) => { c.beginPath(); c.arc(0, y, r, 0, TAU); shape(c, '#FBFCFF', 'rgba(82,104,186,.75)', .035); c.save(); c.clip(); c.beginPath(); c.arc(-r * .32, y - r * .34, r * 1.12, 0, TAU); c.rect(r * 2, y - r * 2, -r * 4, r * 4); c.fillStyle = 'rgba(146,168,230,.38)'; c.fill('evenodd'); c.restore(); };
    let y = -.38; lump(y, .44); c.translate(0, -hop * .6);
    if (part < 2) { y -= .5; if (part < 1) { lump(y, .35); y -= .05; } else lump(y, .33); }
    const sy = part < 2 ? y : -.5, reach = mix(.62, .5, ch), lift = mix(.12, .62, ch);
    [-1, 1].forEach(s => { c.beginPath(); c.moveTo(s * .28, sy); c.lineTo(s * reach, sy - lift - (s > 0 ? ch * .2 : 0)); c.moveTo(s * (reach - .06), sy - lift * .75); c.lineTo(s * (reach + .1), sy - lift * .8 - .06); c.lineWidth = .06; c.lineCap = 'round'; c.strokeStyle = '#5B3B22'; c.stroke(); });
    if (ch) ball(c, reach, sy - lift - .32, .1 + ch * .1);
    y -= part < 2 ? .4 : .42; const hy = y; lump(hy, .27);
    c.beginPath(); c.ellipse(0, hy + .24, .25, .075, 0, 0, TAU); shape(c, GREEN.a); c.beginPath(); c.moveTo(.12, hy + .26); c.quadraticCurveTo(.2, hy + .4, .15 + Math.sin(t * 4) * .03, hy + .56); c.lineWidth = .1; c.strokeStyle = GREEN.b; c.stroke();
    c.fillStyle = '#231A33'; [-1, 1].forEach(s => { c.beginPath(); c.arc(s * .1, hy - .05, .038, 0, TAU); c.fill(); });
    c.lineWidth = .035; c.strokeStyle = '#231A33'; c.beginPath(); c.moveTo(-.17, hy - .15); c.lineTo(-.05, hy - .11); c.moveTo(.17, hy - .15); c.lineTo(.05, hy - .11); c.stroke();
    for (let i = 0; i < 5; i++) { const a = .5 + i * .54; c.beginPath(); c.arc(Math.cos(a) * .13, hy + .02 + Math.sin(a) * .11, .02, 0, TAU); c.fill(); }
    c.beginPath(); c.moveTo(-.02, hy - .02); c.lineTo(.26, hy + .05); c.lineTo(-.02, hy + .06); c.closePath(); shape(c, '#FF8A2A', INK, .025);
    c.save(); c.translate(0, hy - .2); c.rotate(-.1); c.beginPath(); c.roundRect(-.18, -.36, .36, .36, .03); shape(c, '#2B2347'); c.fillStyle = GREEN.a; c.fillRect(-.18, -.1, .36, .08); c.beginPath(); c.ellipse(0, 0, .3, .055, 0, 0, TAU); shape(c, '#2B2347'); c.restore();
    c.restore();
  }

  function blower(c, k, t) {
    const jam = k.jam > 0, run = k.spray > 0, j = run ? Math.sin(t * 60) * .014 : jam ? Math.sin(t * 22) * .01 : 0;
    c.save(); c.lineJoin = 'round'; c.translate(j, j);
    c.save(); c.translate(0, -.36); c.scale(.62, .62); kid(c, { team: 'green', kind: 'lobber', look: 4, run: 0, vx: 0, vy: 0, charge: 0, swing: 9, hurt: k.hurt, hdx: k.hdx, dazed: 0, sled: 0, nospoon: true }, t, { mood: jam ? 'dazed' : 'sly', cheer: run }); c.restore();
    c.beginPath(); c.roundRect(-.4, -.56, .8, .4, .08); shape(c, '#F2782E'); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-.34, -.52, .68, .06);
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-.2, -.44, .4, .18, .03); c.fill(); star(c, 0, -.35, .075, '#2E9E58');
    [-1, 1].forEach(s => { c.beginPath(); c.arc(s * .33, -.12, .15, 0, TAU); shape(c, '#2B2347'); c.beginPath(); c.arc(s * .33, -.12, .06, 0, TAU); shape(c, '#C9D2E6', 0); });
    c.beginPath(); c.moveTo(-.5, .06); c.lineTo(-.46, -.27); c.lineTo(.46, -.27); c.lineTo(.5, .06); c.closePath(); shape(c, '#D9572A');
    c.save(); c.clip(); c.beginPath(); for (let i = 0; i < 6; i++) { const x = -.45 + ((i * .16 + (run ? t * 1.6 : 0)) % .92); c.moveTo(x, .04); c.lineTo(x + .1, -.24); } c.lineWidth = .05; c.strokeStyle = '#FFD45C'; c.stroke(); c.restore();
    c.save(); c.translate(.3, -.5); c.scale(.8, .8); c.rotate(run ? Math.sin(t * 5) * .4 : -.2); c.beginPath(); c.moveTo(-.08, 0); c.lineTo(-.1, -.38); c.lineTo(.13, -.46); c.lineTo(.09, 0); c.closePath(); shape(c, '#D9572A'); if (jam) { c.beginPath(); c.arc(.01, -.44, .14, 0, TAU); shape(c, '#fff', 'rgba(82,104,186,.7)', .03); } c.restore();
    c.restore();
  }

  function wall(c, w, t) {
    const f = w.hp / w.max, h = .85 * mix(.5, 1, f), j = w.shake < .25 ? Math.sin(w.shake * 70) * .035 * (1 - w.shake / .25) : 0, hw = w.w / 2;
    c.save(); c.translate(j, 0);
    c.beginPath(); c.moveTo(-hw - .06, .06); c.quadraticCurveTo(-hw, -h * .9, -hw + .16, -h);
    const n = 6; for (let i = 1; i < n; i++) { const x = -hw + w.w * i / n, dent = (1 - f) * (i % 2 ? .3 : .05) * h; c.quadraticCurveTo(x - w.w / n / 2, -h - .07 + dent, x, -h + dent * .6); }
    c.quadraticCurveTo(hw, -h * .9, hw + .06, .06); c.quadraticCurveTo(0, .16, -hw - .06, .06); c.closePath(); shape(c, '#F4F8FF', 'rgba(82,104,186,.65)', .035);
    c.save(); c.clip(); c.fillStyle = 'rgba(134,160,226,.3)'; c.fillRect(-hw - .1, -h * .45, w.w + .2, 1); c.strokeStyle = 'rgba(96,122,200,.42)'; c.lineWidth = .035; c.beginPath();
    for (let r = 0; r < 3; r++) { const y = -h + .28 * (r + 1); c.moveTo(-hw - .1, y); c.lineTo(hw + .1, y); for (let i = 0; i < 6; i++) { const x = -hw + (i + (r % 2) * .5) * .4; c.moveTo(x, y); c.lineTo(x, y - .28); } } c.stroke(); c.restore();
    if (f > .3) { const s = hw - .22; limb(c, s, -h + .1, s, -h - .5, .035, '#8C5A32'); c.beginPath(); c.moveTo(s, -h - .5); c.quadraticCurveTo(s + .14, -h - .52 + Math.sin(t * 5) * .03, s + .3, -h - .4); c.lineTo(s, -h - .28); c.closePath(); shape(c, w.side === 'r' ? RED.a : GREEN.a, INK, .025); }
    c.restore();
  }

  function item(c, kind, t) {
    const up = Math.sin(t * 3) * .05;
    c.save(); c.translate(0, -.12 + up);
    const g = c.createRadialGradient(0, -.2, .05, 0, -.2, .62); g.addColorStop(0, kind === 'dragon' ? 'rgba(255,120,70,.55)' : 'rgba(255,214,110,.6)'); g.addColorStop(1, 'rgba(255,214,110,0)'); c.fillStyle = g; c.fillRect(-.7, -.9, 1.4, 1.4);
    if (kind === 'cocoa') {
      c.beginPath(); c.arc(.25, -.2, .11, -1.4, 1.4); c.lineWidth = .1; c.strokeStyle = INK; c.stroke(); c.lineWidth = .055; c.strokeStyle = '#F2675E'; c.stroke();
      c.beginPath(); c.moveTo(-.24, -.4); c.lineTo(-.2, 0); c.quadraticCurveTo(0, .07, .2, 0); c.lineTo(.24, -.4); c.closePath(); shape(c, '#F2675E'); c.fillStyle = '#fff'; c.fillRect(-.21, -.24, .42, .07);
      c.beginPath(); c.ellipse(0, -.4, .24, .075, 0, 0, TAU); shape(c, '#6B3B1F'); c.beginPath(); c.roundRect(-.12, -.46, .11, .08, .02); shape(c, '#fff', INK, .02); c.beginPath(); c.roundRect(.03, -.44, .1, .07, .02); shape(c, '#fff', INK, .02);
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = .04; [-.08, .08].forEach((x, i) => { c.beginPath(); c.moveTo(x, -.52); c.bezierCurveTo(x - .08, -.62, x + .08, -.68, x + Math.sin(t * 3 + i) * .04, -.8); c.stroke(); });
    } else if (kind === 'mega') { ball(c, 0, -.24, .3); [[-.34, -.52, .08], [.36, -.34, .07], [.2, -.66, .06]].forEach((s, i) => star(c, s[0], s[1], s[2] * (1 + Math.sin(t * 6 + i * 2) * .25), '#FFD45C')); }
    else { c.beginPath(); c.moveTo(0, -.66); c.bezierCurveTo(.3, -.62, .34, -.1, 0, .04); c.bezierCurveTo(-.34, -.1, -.3, -.62, 0, -.66); shape(c, '#D8443E'); c.fillStyle = '#FFB13D'; [[-.1, -.42, .055], [.1, -.3, .065], [-.06, -.16, .05], [.05, -.54, .035]].forEach(s => { c.beginPath(); c.arc(s[0], s[1], s[2], 0, TAU); c.fill(); }); }
    c.restore();
  }

  /* the little red dragon from Tiny Dragon Hoard, on a visit */
  function dragon(c, t, dir) {
    c.save(); c.scale(dir, 1); c.lineJoin = 'round'; c.translate(0, Math.sin(t * 7) * .08);
    const f = Math.sin(t * 15) * .5;
    for (let i = 0; i < 7; i++) { const q = i / 6, w = .1 + q * .34; c.beginPath(); c.ellipse(1.05 + q * 1.15, -.28 + q * .62 + Math.sin(t * 30 + i) * .04, w, w * .72, .3, 0, TAU); c.fillStyle = ['rgba(255,244,190,.95)', 'rgba(255,214,102,.9)', 'rgba(255,178,62,.8)', 'rgba(255,138,46,.7)', 'rgba(255,110,50,.55)', 'rgba(255,96,60,.4)', 'rgba(255,90,70,.25)'][i]; c.fill(); }
    const wing = (s, col) => { c.save(); c.translate(-.1, -.55); c.rotate(s * .2 - f * .8); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-.3, -.8, -1, -.95); c.quadraticCurveTo(-.86, -.62, -.98, -.42); c.quadraticCurveTo(-.7, -.42, -.62, -.16); c.quadraticCurveTo(-.36, -.24, 0, 0); shape(c, col); c.restore(); };
    wing(1, '#8E2436');
    c.beginPath(); c.moveTo(-.5, -.3); c.bezierCurveTo(-.95, -.1, -1.2, -.36, -1.42, -.12); c.bezierCurveTo(-1.2, .06, -.9, .1, -.42, -.06); shape(c, '#C9363F'); c.beginPath(); c.moveTo(-1.36, -.24); c.lineTo(-1.66, -.18); c.lineTo(-1.42, 0); c.closePath(); shape(c, '#F2B84B');
    c.beginPath(); c.ellipse(-.05, -.28, .58, .4, 0, 0, TAU); shape(c, '#D8443E'); c.save(); c.clip(); c.beginPath(); c.ellipse(.05, -.02, .5, .26, 0, 0, TAU); c.fillStyle = '#FFDf9C'; c.fill(); c.restore();
    [-.3, .16].forEach(x => { c.beginPath(); c.roundRect(x, .02, .18, .18, .07); shape(c, '#C9363F'); });
    [[.36, -.98], [.62, -.99]].forEach(h => { c.beginPath(); c.moveTo(h[0] - .06, h[1] + .18); c.quadraticCurveTo(h[0] - .1, h[1] - .06, h[0] - .22, h[1] - .14); c.quadraticCurveTo(h[0] + .08, h[1] - .1, h[0] + .1, h[1] + .16); shape(c, '#FFF0CE'); });
    c.beginPath(); c.ellipse(.55, -.58, .38, .33, 0, 0, TAU); shape(c, '#D8443E'); c.beginPath(); c.ellipse(.8, -.47, .23, .18, 0, 0, TAU); shape(c, '#EE6A58');
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(.62, -.68, .11, .13, 0, 0, TAU); c.fill(); c.fillStyle = '#231A33'; c.beginPath(); c.arc(.66, -.67, .065, 0, TAU); c.arc(.9, -.53, .024, 0, TAU); c.fill();
    wing(-1, '#B02D3E'); c.restore();
  }

  /* ------------------------------------------------------------------
     The places. Painted once per screen size, then only copied.
     ------------------------------------------------------------------ */
  const LOOK = {
    yard:  { sky: ['#7FB6E8', '#CFE6F7', '#FFE9D2'], hill: ['#C9DCEF', '#DDE9F6'], snow: ['#E6EFFB', '#FFFFFF', '#EFF4FF'], shade: '120,146,214', dark: false },
    pond:  { sky: ['#5B4B9A', '#E07A86', '#FFD08A'], hill: ['#8E6AA6', '#C98CA4'], snow: ['#F0DCE8', '#FFF6F2', '#F3E8F6'], shade: '150,110,180', dark: false },
    woods: { sky: ['#0E1238', '#1E2A62', '#3A4C8C'], hill: ['#1B2450', '#28346A'], snow: ['#8FA2D8', '#C3D0F4', '#AEBEEA'], shade: '52,62,130', dark: true }
  };
  function pine(c, x, y, h, col, snow) {
    c.fillStyle = '#4A2F22'; c.fillRect(x - h * .035, y - h * .1, h * .07, h * .12);
    for (let i = 0; i < 4; i++) { const w = h * (.33 - i * .062), b = y - h * (.07 + i * .2), top = b - h * .34;
      c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x + w * .4, b - h * .1, x + w, b); c.quadraticCurveTo(x, b + h * .05, x - w, b); c.quadraticCurveTo(x - w * .4, b - h * .1, x, top); c.fillStyle = col; c.fill();
      c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x - w * .4, b - h * .1, x - w, b); c.quadraticCurveTo(x - w * .5, b - h * .035, x - w * .26, b - h * .07); c.quadraticCurveTo(x - w * .05, b - h * .16, x, top); c.fillStyle = snow; c.fill(); }
  }
  function bare(c, x, y, h, col) {
    c.strokeStyle = col; c.lineCap = 'round';
    (function arm(x, y, a, l, w, n) { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x1, y1); c.stroke(); if (n) { arm(x1, y1, a - .42 - n * .03, l * .7, w * .66, n - 1); arm(x1, y1, a + .36, l * .74, w * .66, n - 1); if (n > 2) arm(x1, y1, a - .04, l * .6, w * .5, n - 2); } })(x, y, -Math.PI / 2, h * .3, h * .05, 4);
  }
  /* The Dlonem mark, traced from assets/logo.png (1 = the inside of the ring). Hidden once in each place: the attic window
     of one house in the backyard, cut into the ice of the pond by somebody's skates, and on a trail sign in the woods. */
  const MARK = 'M-.53 -.59L-.59 -.55L-.64 -.50L-.58 -.51L-.44 -.50L-.36 -.48L-.28 -.45L-.22 -.42L-.17 -.37L-.14 -.34L-.01 -.34L.05 -.33L.13 -.31L.23 -.27L.32 -.23L.41 -.16L.47 -.11L.52 -.04L.57 .05L.59 .12L.59 .23L.56 .32L.52 .41L.44 .49L.39 .53L.33 .57L.25 .61L.27 .61L.35 .58L.46 .53L.53 .48L.57 .44L.64 .37L.68 .32L.72 .25L.75 .16L.77 .05L.77 -.09L.76 -.17L.74 -.22L.68 -.34L.60 -.44L.51 -.53L.39 -.61L.25 -.67L.12 -.71L-.04 -.73L-.17 -.72L-.28 -.70L-.39 -.67L-.45 -.64ZM-.48 -.46L-.55 -.44L-.58 -.42L-.61 -.39L-.65 -.34L-.66 -.30L-.66 -.27L-.65 -.26L-.64 -.27L-.62 -.31L-.58 -.35L-.53 -.38L-.47 -.39L-.44 -.38L-.40 -.36L-.40 .66L-.39 .69L-.36 .70L-.34 .69L-.32 .67L-.32 -.32L-.31 -.33L-.17 -.32L-.16 -.32L-.23 -.38L-.30 -.42L-.41 -.46Z';
  function mark(c, x, y, r, how) {
    c.save(); c.translate(x, y); c.lineJoin = c.lineCap = 'round';
    if (how === 'sign') {      /* a trail sign: post, plank, snow on top */
      c.scale(r, r); c.fillStyle = '#3B2A3E'; c.fillRect(-.16, .2, .32, 2.3); c.beginPath(); c.roundRect(-1.5, -1.05, 3, 2.1, .22); c.fillStyle = '#8A5F43'; c.fill(); c.lineWidth = .12; c.strokeStyle = '#2B2347'; c.stroke();
      c.strokeStyle = 'rgba(43,35,71,.28)'; c.lineWidth = .06; [-.36, .36].forEach(q => { c.beginPath(); c.moveTo(-1.4, q); c.lineTo(1.4, q); c.stroke(); });
      c.fillStyle = '#FFE9BE'; c.fill(new Path2D(MARK)); c.beginPath(); c.moveTo(-1.62, -.98); c.quadraticCurveTo(-1.5, -1.42, -.8, -1.32); c.quadraticCurveTo(0, -1.5, .8, -1.32); c.quadraticCurveTo(1.5, -1.42, 1.62, -.98); c.closePath(); c.fillStyle = '#E9F0FF'; c.fill();
    } else if (how === 'ice') {
      c.scale(r, r * .5); c.rotate(-.1); c.lineWidth = .045; c.strokeStyle = 'rgba(255,255,255,.72)'; c.fillStyle = 'rgba(255,255,255,.2)'; const p = new Path2D(MARK); c.fill(p); c.stroke(p); c.beginPath(); c.arc(0, 0, .97, .35, TAU + .1); c.stroke();
    } else {
      c.scale(r, r); c.beginPath(); c.arc(0, 0, 1.16, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(0, 0, .97, 0, TAU); c.fillStyle = '#FFCF6B'; c.fill(); c.fillStyle = '#4A2E7E'; c.fill(new Path2D(MARK));
    }
    c.restore();
  }
  function house(c, x, y, s, wallCol, roof, attic) {
    const w = s, h = s * .55; c.fillStyle = wallCol; c.fillRect(x - w / 2, y - h, w, h); c.fillStyle = 'rgba(40,30,90,.14)'; c.fillRect(x + w * .16, y - h, w * .34, h);
    c.fillStyle = '#8A5A52'; c.fillRect(x + w * .2, y - h * 1.85, w * .11, h * .6); c.fillStyle = '#fff'; c.fillRect(x + w * .185, y - h * 1.88, w * .14, h * .1);
    c.beginPath(); c.moveTo(x - w * .6, y - h * .95); c.lineTo(x - w * .02, y - h * 1.75); c.lineTo(x + w * .6, y - h * .95); c.closePath(); c.fillStyle = roof; c.fill();
    c.beginPath(); c.moveTo(x - w * .64, y - h * .93); c.lineTo(x - w * .02, y - h * 1.84); c.lineTo(x + w * .64, y - h * .93); c.quadraticCurveTo(x + w * .5, y - h * .98, x + w * .43, y - h * 1.08); c.lineTo(x - w * .02, y - h * 1.6); c.lineTo(x - w * .42, y - h * 1.08); c.quadraticCurveTo(x - w * .52, y - h * .92, x - w * .64, y - h * .93); c.fillStyle = '#fff'; c.fill();
    c.fillStyle = '#FFCF6B'; [-.3, .24].forEach(q => c.fillRect(x + w * q, y - h * .72, w * .16, h * .34)); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, s * .018); [-.3, .24].forEach(q => { c.strokeRect(x + w * q, y - h * .72, w * .16, h * .34); c.beginPath(); c.moveTo(x + w * (q + .08), y - h * .72); c.lineTo(x + w * (q + .08), y - h * .38); c.stroke(); });
    c.fillStyle = '#7A3B45'; c.fillRect(x - w * .06, y - h * .56, w * .15, h * .56); c.beginPath(); c.arc(x + w * .015, y - h * .36, w * .042, 0, TAU); c.lineWidth = w * .022; c.strokeStyle = '#2E9E58'; c.stroke();
    if (attic) mark(c, x - w * .02, y - h * 1.2, w * .098);
  }
  function lights(c, pts, u) {
    const cols = ['#FF5C6C', '#FFD45C', '#4FC3F7', '#6BD68A', '#FF9AD5'];
    c.strokeStyle = '#2B2347'; c.lineWidth = Math.max(1, u * .03);
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], my = Math.max(a[1], b[1]) + u * .42; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo((a[0] + b[0]) / 2, my, b[0], b[1]); c.stroke();
      for (let k = 1; k < 7; k++) { const t = k / 7, x = mix(mix(a[0], (a[0] + b[0]) / 2, t), mix((a[0] + b[0]) / 2, b[0], t), t), y = mix(mix(a[1], my, t), mix(my, b[1], t), t) + u * .07, col = cols[(i * 2 + k) % 5]; c.save(); c.shadowColor = col; c.shadowBlur = u * .22; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, u * .055, u * .08, 0, 0, TAU); c.fill(); c.restore(); } }
  }
  /* w,h in pixels; hy where the snow meets the sky; u pixels to a step; seedless on purpose: the same place looks the same every time */
  function place(name, w, h, hy, u) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), L = LOOK[name];
    let s = 7 + name.length; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    let g = c.createLinearGradient(0, 0, 0, hy); L.sky.forEach((q, i) => g.addColorStop(i / 2, q)); c.fillStyle = g; c.fillRect(0, 0, w, hy + 2);
    if (name === 'woods') {
      for (let i = 0; i < w / 9; i++) { c.fillStyle = `rgba(255,255,255,${.25 + r() * .6})`; c.beginPath(); c.arc(r() * w, r() * hy * .8, r() * u * .025 + .4, 0, TAU); c.fill(); }
      const sm = document.createElement('canvas'), k = 6; sm.width = Math.ceil(w / k); sm.height = Math.ceil(hy / k); const a = sm.getContext('2d'); a.globalCompositeOperation = 'lighter';      /* the northern lights: painted small, so they come out soft */
      [['70,240,170', .3, .5], ['80,190,255', .18, .64], ['180,120,255', .16, .36]].forEach((q, n) => { for (let i = -4; i < sm.width + 4; i++) { const f = i / sm.width, y = sm.height * (q[2] + Math.sin(f * 5.5 + n * 2) * .13), t = sm.height * (.42 + .16 * Math.sin(f * 13 + n * 3)), g2 = a.createLinearGradient(0, y - t, 0, y + sm.height * .08); g2.addColorStop(0, `rgba(${q[0]},0)`); g2.addColorStop(.82, `rgba(${q[0]},${q[1] * (.75 + .25 * Math.sin(f * 31 + n))})`); g2.addColorStop(1, `rgba(${q[0]},0)`); a.fillStyle = g2; a.fillRect(i, y - t, 2, t + sm.height * .08); } });
      c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingQuality = 'high'; c.drawImage(sm, 0, 0, w, hy); c.restore();
    }
    if (name === 'pond') { const x = w * .74, y = hy * .74; const gg = c.createRadialGradient(x, y, 0, x, y, hy * .9); gg.addColorStop(0, 'rgba(255,246,206,1)'); gg.addColorStop(.12, 'rgba(255,226,150,.95)'); gg.addColorStop(.16, 'rgba(255,200,130,.4)'); gg.addColorStop(1, 'rgba(255,180,120,0)'); c.fillStyle = gg; c.fillRect(0, 0, w, hy); }
    if (name === 'yard') for (let i = 0; i < 4; i++) { const x = w * (.1 + i * .28 + r() * .06), y = hy * (.2 + r() * .22), q = u * (.5 + r() * .3); c.fillStyle = 'rgba(255,255,255,.72)'; c.beginPath(); [[0, 0, 1], [.9, .12, .72], [-.9, .16, .66], [.35, -.32, .7]].forEach(b => { c.moveTo(x + b[0] * q + q * b[2] * .7, y + b[1] * q); c.arc(x + b[0] * q, y + b[1] * q, q * b[2] * .62, 0, TAU); }); c.fill(); }
    /* hills */
    [[.5, .3, L.hill[0]], [.28, .22, L.hill[1]]].forEach((q, n) => { c.beginPath(); c.moveTo(0, hy + 2); for (let x = 0; x < w + 8; x += 8) c.lineTo(x, hy - hy * q[0] * (.55 + .45 * Math.sin(x / w * (4 + n * 3) + n * 2.2 + 1)) * .7); c.lineTo(w, hy + 2); c.closePath(); c.fillStyle = q[2]; c.fill(); });
    const dark = { yard: '#4F7F78', pond: '#4B3A6B', woods: '#141B42' }[name], tip = { yard: '#F4FAFF', pond: '#F6C9CF', woods: '#5D70B4' }[name];
    if (name !== 'yard') { for (let i = 0; i < w / u * 1.5; i++) pine(c, (i + r() * .7) * u * .72, hy + u * .04, u * (.9 + r() * .75), name === 'pond' ? '#6A4F88' : '#1D2756', name === 'pond' ? '#C893B4' : '#3A4988'); }
    if (name === 'yard') { const n = Math.max(2, Math.round(w / u / 5)); for (let i = 0; i < n; i++) house(c, w * (i + .5) / n + (r() - .5) * u, hy - u * .1, u * 2.5, ['#E9B8A2', '#B9CFE4', '#EAD9A8', '#C6DDB9'][i % 4], ['#A4566A', '#5C6FA6', '#8A6A4C', '#4F8A80'][i % 4], i === (n > 3 ? 1 : 0)); for (let i = 0; i <= n; i++) bare(c, w * i / n + (r() - .5) * u * .8, hy + u * .05, u * 2.1, '#5E4A5C'); }
    /* the snow */
    g = c.createLinearGradient(0, hy, 0, h); g.addColorStop(0, L.snow[0]); g.addColorStop(.4, L.snow[1]); g.addColorStop(1, L.snow[2]); c.fillStyle = g;
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, hy + u * .04); for (let x = 0; x < w + 10; x += 10) c.lineTo(x, hy + Math.sin(x / u * .8) * u * .05); c.lineTo(w + 10, h); c.closePath(); c.fill();
    for (let i = 0; i < 26; i++) { const x = r() * w, y = hy + (.05 + r() * .95) * (h - hy), q = u * (1 + r() * 2.4), gg = c.createRadialGradient(x, y, 0, x, y, q); gg.addColorStop(0, `rgba(${i % 2 ? L.shade : '255,255,255'},${i % 2 ? .1 : L.dark ? .16 : .5})`); gg.addColorStop(1, 'rgba(255,255,255,0)'); c.save(); c.translate(0, y * .62); c.scale(1, .38); c.fillStyle = gg; c.fillRect(x - q, y - q, q * 2, q * 2); c.restore(); }
    c.strokeStyle = `rgba(${L.shade},.2)`; c.lineCap = 'round'; for (let i = 0; i < 20; i++) { const x = r() * w, y = hy + (.08 + r() * .9) * (h - hy), q = u * (.4 + r() * .9); c.lineWidth = u * .035; c.beginPath(); c.moveTo(x - q, y); c.quadraticCurveTo(x, y - u * .13, x + q, y + u * .02); c.stroke(); }
    if (name === 'pond') {
      const x = w / 2, y = hy + (h - hy) * .5, rx = w * .4, ry = (h - hy) * .2; c.save(); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU);
      const gg = c.createLinearGradient(0, y - ry, 0, y + ry); gg.addColorStop(0, '#F6B9A8'); gg.addColorStop(.5, '#BFB6E6'); gg.addColorStop(1, '#8FB4E0'); c.fillStyle = gg; c.fill(); c.clip();
      const sh = c.createLinearGradient(x + rx * .2, 0, x + rx * .85, 0); sh.addColorStop(0, 'rgba(255,240,200,0)'); sh.addColorStop(.5, 'rgba(255,240,200,.5)'); sh.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = sh; c.fillRect(x - rx, y - ry, rx * 2, ry * 2); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = u * .03;
      for (let i = 0; i < 9; i++) { let px = x + (r() - .5) * rx * 1.6, py = y + (r() - .5) * ry * 1.5; c.beginPath(); c.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (r() - .4) * u * .9; py += (r() - .5) * u * .4; c.lineTo(px, py); } c.stroke(); }
      c.strokeStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(x + (r() - .5) * rx, y + (r() - .5) * ry, u * (.5 + r()), u * (.16 + r() * .2), r() * 3, 0, 4); c.stroke(); }
      mark(c, x - rx * .56, y + ry * .06, Math.min(ry * .74, rx * .3), 'ice'); c.restore();
      c.beginPath(); c.ellipse(x, y, rx + u * .03, ry + u * .03, 0, 0, TAU); c.lineWidth = u * .16; c.strokeStyle = '#FFFDFC'; c.stroke(); c.beginPath(); c.ellipse(x, y + u * .07, rx - u * .04, ry - u * .02, 0, Math.PI, TAU); c.lineWidth = u * .07; c.strokeStyle = 'rgba(120,90,170,.3)'; c.stroke();
    }
    /* the line between the snow and the world behind it */
    if (name === 'yard') {
      const y = hy + u * .16; for (let x = -u * .1; x < w; x += u * .27) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - u * .58); c.lineTo(x + u * .1, y - u * .7); c.lineTo(x + u * .2, y - u * .58); c.lineTo(x + u * .2, y); c.closePath(); c.fillStyle = '#B98B6A'; c.fill(); c.fillStyle = 'rgba(60,30,50,.2)'; c.fillRect(x + u * .13, y - u * .6, u * .07, u * .6); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x + u * .1, y - u * .66, u * .1, u * .055, 0, 0, TAU); c.fill(); }
      c.fillStyle = '#9C7053'; c.fillRect(0, y - u * .45, w, u * .08); c.fillRect(0, y - u * .2, w, u * .08); c.fillStyle = '#fff'; c.fillRect(0, y - u * .48, w, u * .05); c.beginPath(); for (let x = 0; x <= w + u; x += u * .6) c.ellipse(x, y + u * .02, u * .42, u * .12, 0, 0, TAU); c.fillStyle = L.snow[0]; c.fill();
      const n = Math.max(3, Math.round(w / u / 3)); lights(c, Array.from({ length: n + 1 }, (_, i) => [w * i / n, y - u * .72 - (i % 2) * u * .1]), u);
    } else {
      const n = Math.max(2, Math.round(w / u / 4)), pts = [];
      for (let i = 0; i <= n; i++) { const x = w * i / n; pine(c, x + (r() - .5) * u * .6, hy + u * .22, u * (2 + r() * .7), dark, tip); pts.push([x, hy - u * (1.1 + (i % 2) * .15)]); }
      if (name === 'woods') { mark(c, w * 1.25 / n, hy - u * .28, u * .27, 'sign'); lights(c, pts, u); for (let i = 0; i < n; i++) { const x = w * (i + .5) / n, y = hy + u * .22; const gg = c.createRadialGradient(x, y - u * .62, 0, x, y - u * .4, u * 2.2); gg.addColorStop(0, 'rgba(255,206,120,.6)'); gg.addColorStop(1, 'rgba(255,180,90,0)'); c.fillStyle = gg; c.fillRect(x - u * 2.2, y - u * 2.6, u * 4.4, u * 4.4); c.fillStyle = '#2B2347'; c.fillRect(x - u * .04, y - u * .5, u * .08, u * .52); c.beginPath(); c.roundRect(x - u * .13, y - u * .82, u * .26, u * .34, u * .04); c.fillStyle = '#FFE2A0'; c.fill(); c.lineWidth = u * .045; c.strokeStyle = '#2B2347'; c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y - u * .84, u * .18, u * .07, 0, 0, TAU); c.fill(); } }
      else lights(c, pts.map(p => [p[0], p[1] + u * .2]), u);
    }
    return cv;
  }

  root.SnowArt = { kid: kid, snowed: snowed, snowman: snowman, blower: blower, wall: wall, item: item, dragon: dragon, ball: ball, star: star, place: place, LOOK: LOOK, RED: RED, GREEN: GREEN };
})(window);
/* Snow Day Standoff: every sound, made on the spot with Web Audio. Nothing to download.
   Silent until the player's first press, as browsers require. */
(function (root) {
  'use strict';
  let ac = null, out = null, noise = null, on = true;
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch (e) { return; }
    build(ac);
  }
  function build(c) {
    ac = c; out = c.createGain(); out.gain.value = on ? .8 : 0;
    const squash = c.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 5; out.connect(squash); squash.connect(c.destination);
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const vary = (v, by) => v * (1 + (Math.random() * 2 - 1) * by);
  function env(g, t, a, peak, len) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + len); }
  function hiss(t, type, f0, f1, q, peak, len) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); env(g, t, .006, peak * 3.4, len); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .8); s.stop(t + len + .02);
  }
  function tone(t, type, f0, f1, peak, len, a) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); env(g, t, a || .005, peak * 1.3, len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02); }
  function bell(t, f, peak, len) { tone(t, 'sine', f, f, peak, len); tone(t, 'sine', f * 2.76, f * 2.76, peak * .28, len * .5); tone(t, 'triangle', f * 2, f * 2, peak * .2, len * .7); }
  /* a small cartoon voice: a buzz through two mouth shapes, with the pitch drawn as a curve */
  function voice(t, curve, len, peak, wobble, open) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), v = ac.createOscillator(), vg = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'triangle';
    curve.forEach((f, i) => { const at = t + len * i / (curve.length - 1); if (!i) { o.frequency.setValueAtTime(f, at); o2.frequency.setValueAtTime(f, at); } else { o.frequency.exponentialRampToValueAtTime(f, at); o2.frequency.exponentialRampToValueAtTime(f, at); } });
    v.frequency.value = 8.5; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(wobble, t + len * .7); v.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + .025); g.gain.setValueAtTime(peak, t + len * .55); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    [[open ? 950 : 620, 1], [open ? 1500 : 1050, .6], [2900, .16]].forEach(m => { const f = ac.createBiquadFilter(), k = ac.createGain(); f.type = 'bandpass'; f.frequency.value = m[0]; f.Q.value = 5; k.gain.value = m[1] * 1.7; o.connect(f); o2.connect(f); f.connect(k); k.connect(g); });
    g.connect(out); [o, o2, v].forEach(x => { x.start(t); x.stop(t + len + .03); });
  }
  const FX = {
    throw: (t, p) => hiss(t, 'bandpass', vary(700, .1), vary(1900 + p * 900, .1), 1.1, .16 + p * .1, .16),
    splat: (t, p) => { hiss(t, 'lowpass', vary(2600, .15), 320, .7, .34, .15); tone(t, 'sine', vary(170, .1), 62, .3, .11); },
    soft:  t => hiss(t, 'lowpass', 1300, 260, .7, .12, .12),
    boom:  t => { hiss(t, 'lowpass', 1800, 110, .8, .6, .42); tone(t, 'sine', 130, 38, .55, .34); },
    yelp:  (t, p) => { const b = 420 * p; voice(t, [vary(b, .06), b * 1.55, b * .95], .2, .3, 0, true); },
    out:   (t, p) => { const b = 470 * p; voice(t, [vary(b, .05), b * 1.5, b * 1.35, b * .62, b * .38], vary(.74, .12), .34, 26 * p, true); },
    ow:    (t, p) => { const b = 330 * p; voice(t, [b * 1.2, b * .8], .17, .26, 0, false); },
    block: t => { tone(t, 'triangle', vary(330, .05), 210, .4, .09); tone(t, 'square', vary(840, .05), 640, .06, .05); hiss(t, 'highpass', 3000, 2200, .7, .08, .05); },
    crack: t => { [0, .05, .09].forEach(d => { hiss(t + d, 'bandpass', vary(1700, .3), 700, 2, .3, .07); tone(t + d, 'triangle', vary(260, .2), 120, .2, .06); }); },
    wall:  t => { hiss(t, 'lowpass', 1100, 240, .8, .3, .13); tone(t, 'sine', 120, 70, .26, .1); },
    crumble: t => { [0, .06, .13, .2].forEach(d => hiss(t + d, 'lowpass', vary(1300, .3), 200, .8, .3, .16)); },
    full:  t => tone(t, 'sine', 1180, 1180, .07, .07),
    grab:  t => hiss(t, 'bandpass', 1500, 700, 1.4, .1, .07),
    take:  t => [880, 1108.7, 1318.5].forEach((f, i) => bell(t + i * .07, f, .16, .4)),
    dragon: t => { hiss(t, 'bandpass', 300, 900, .8, .3, 1.6); tone(t, 'sawtooth', 210, 90, .09, .7, .1); [660, 880, 990].forEach((f, i) => bell(t + .1 + i * .09, f, .12, .5)); },
    rev:   t => { tone(t, 'sawtooth', 60, 150, .16, .6, .1); hiss(t, 'lowpass', 300, 900, .8, .2, .6); },
    jam:   t => { tone(t, 'sawtooth', 150, 42, .2, .5); [0, .12, .24].forEach(d => tone(t + d, 'square', 90, 70, .12, .06)); },
    climb: t => hiss(t, 'highpass', 1400, 2600, .7, .07, .16),
    click: t => tone(t, 'sine', 720, 900, .1, .06),
    star:  (t, p) => bell(t, 784 * Math.pow(2, p * 4 / 12), .2, .6),
    won:   t => [[0, 523.25], [.13, 659.25], [.26, 783.99], [.42, 1046.5], [.58, 987.77], [.72, 1174.66]].forEach(n => { bell(t + n[0], n[1], .2, .9); tone(t + n[0], 'triangle', n[1] / 2, n[1] / 2, .1, .3); }),
    lost:  t => [[0, 392], [.26, 370], [.52, 349.2], [.78, 311.1]].forEach((n, i) => voice(t + n[0], [n[1], n[1] * (i === 3 ? .8 : .985)], i === 3 ? .8 : .24, .16, i === 3 ? 14 : 0, false))
  };
  root.SnowSound = {
    wake: wake,
    get on() { return on; },
    set on(v) { on = !!v; if (out) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .02); },
    play(name, p) { if (!ac || !on || ac.state !== 'running' || !FX[name]) return; try { FX[name](ac.currentTime + .004, p === undefined ? 1 : p); } catch (e) {} },
    /* for the checks: draw a sound into any audio context */
    into(c, name, p, at) { const k = [ac, out, noise]; build(c); FX[name](at || 0, p === undefined ? 1 : p); [ac, out, noise] = k; }, names: Object.keys(FX)
  };
})(window);
/* Snow Day Standoff: the screen, the hands and the menus.
   ------------------------------------------------------------------
   rules.js decides what happens, art.js draws it, sound.js plays it.
   This file ties them to a box on the page:

     SnowGame.mount(element, { full: fn, start: fn, home: url, tdh: '/apps/tiny-dragon-hoard/#play-the-demo', secret: bool })

   One finger or the mouse: press to pick the nearest kid and power up, slide to
   move them, let go to throw. Two thumbs can run two kids at once.
   Keyboard: arrows move, space throws (hold it for further), 1 to 4 pick a kid,
   P pauses. Progress stays in this browser under "dl-snow" and goes nowhere.
   ------------------------------------------------------------------ */
(function (root) {
  'use strict';
  const R = root.SnowRules, A = root.SnowArt, Z = root.SnowSound, TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, num = n => Math.round(n).toLocaleString('en-US');

  const TIPS = {
    3: 'Little cousins are quick, and one hit sends them home. Throw where they are going.',
    4: 'Snow walls stop low throws. Yours cover you too, until they crumble.',
    5: 'Big Barry throws three at a time. When a red circle shows, get out of it.',
    6: 'The ice is slippery. Give yourself room to stop.',
    7: 'Sleds block snowballs. Hit them when the arm goes back, or break the sled with three.',
    8: 'Goggles means a high throw. It lands in the red circle.',
    9: 'Lots of runners. Two kids can cover each other.',
    10: 'The Snowman loses a piece as you wear him down, and each piece comes for you.',
    11: 'The one in the tall hat makes the others throw faster. Get them first.',
    12: 'A strong throw goes over a wall. A weak one knocks it down.',
    13: 'The wind carries everything sideways, theirs too.',
    15: 'Snowballs bounce off the snowblower. Wait until it jams, then throw everything.'
  };
  const ICON = {
    pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', full: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
    sound: '<path d="M4 10v4h4l5 4V6L8 10z" fill="currentColor"/><path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>', mute: '<path d="M4 10v4h4l5 4V6L8 10z" fill="currentColor"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>',
    coat: '<path d="M8 4l4 3 4-3 4 4-2.5 3V20h-11v-9L4 8zM12 7v13"/>', mitts: '<path d="M8 20v-3c-2-1-3-3-3-6V7a3 3 0 016 0v3M11 9V6a3 3 0 016 0v7c0 2-.6 3-2 4v3zM17 12l1.6-1.6a1.7 1.7 0 012.4 2.4L17 16.6"/>', boots: '<path d="M7 4h6v8l5 2.4c1.300.6 2 1.700 2 3.100V20H7zM7 16h13"/>',
    packed: '<circle cx="12" cy="12" r="8"/><path d="M8.500 9a5 5 0 013-2"/>', twin: '<circle cx="8" cy="13" r="5"/><circle cx="17" cy="9" r="4"/>', skid: '<circle cx="16" cy="13" r="5"/><path d="M3 9h6M2 13h6M4 17h6"/>',
    cocoa: '<path d="M5 9h11v7a4 4 0 01-4 4H9a4 4 0 01-4-4zM16 11h1.500a2.500 2.500 0 010 5H16M8 6V4M12.500 6V4"/>', wall: '<path d="M3 20V9h18v11zM3 14.500h18M9 9v5.500M15 9v5.500M6 14.500V20M12 14.500V20M18 14.500V20"/>', shake: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.600 5.600l2.800 2.800M15.600 15.600l2.800 2.800M5.600 18.400l2.800-2.800M15.600 8.400l2.800-2.800"/>',
    friend: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-4 2.500-6.500 6-6.500s6 2.500 6 6.500M18 8v6M15 11h6"/>'
  };
  const icon = (n, s) => `<svg viewBox="0 0 24 24" width="${s || 20}" height="${s || 20}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;
  const starIcon = on => `<svg viewBox="0 0 24 24" class="sg-star${on ? ' is-on' : ''}" aria-hidden="true"><path d="M12 2.600l2.900 6.100 6.700.800-4.900 4.600 1.300 6.600L12 17.400l-6 3.300 1.300-6.600L2.400 9.500l6.700-.800z"/></svg>`;

  /* ---- what is remembered ---- */
  const KEY = 'dl-snow', FRESH = { v: 1, far: 0, perks: {}, stars: [], best: [], endless: 0, wave: 0, mode: 'normal', sound: true, taught: false, gold: false, dragon: false };
  function recall() { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) return Object.assign({}, FRESH, s); } catch (e) {} return Object.assign({}, FRESH, { perks: {}, stars: [], best: [] }); }

  function mount(el, opt) {
    opt = opt || {};
    const calm = root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let save = recall(); const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
    const found = opt.secret && !save.gold; if (found) { save.gold = true; keep(); }
    Z.on = save.sound;

    el.classList.add('sg');
    el.innerHTML = `<canvas class="sg-c" tabindex="0" aria-label="Snow Day Standoff, a snowball fight. Press Play to start. Arrow keys move, space throws."></canvas>
      <div class="sg-hud"><div class="sg-l"><b class="sg-lv"></b><span class="sg-nm"></span></div><div class="sg-m"><b class="sg-sc">0</b><span class="sg-st"></span></div>
      <div class="sg-r"><button type="button" data-do="sound" aria-label="Sound"></button>${opt.full ? `<button type="button" data-do="full" aria-label="Full screen">${icon('full')}</button>` : ''}<button type="button" data-do="pause" aria-label="Pause">${icon('pause')}</button></div></div>
      <div class="sg-boss" hidden><span></span><i><i></i></i></div><p class="sg-coach" hidden role="status"></p><div class="sg-veil" role="dialog" aria-label="Snow Day Standoff"></div><p class="sg-live" aria-live="polite"></p>`;
    const $ = s => el.querySelector(s), cv = $('.sg-c'), ctx = cv.getContext('2d'), veil = $('.sg-veil'), coach = $('.sg-coach'), bossBar = $('.sg-boss');

    /* ---- the camera ---- */
    let w = 0, h = 0, dpr = 1, sharp = 2, beat = 0, beats = 0, u = 40, hy = 80, uy = 40, W = 8, D = 10, bg = null, bgName = '', marks = null, mctx = null;
    function measure() {
      const b = el.getBoundingClientRect(); w = Math.max(240, b.width); h = Math.max(300, b.height); dpr = Math.min(root.devicePixelRatio || 1, sharp);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
      u = Math.min(w / 8.1, h / 12.7); D = clamp(h / u - 2.75, 9.6, 12.6); W = clamp(w / u - .35, 7.6, 17);
      hy = Math.max(u * 2.15, h - u * (D + .75) - u * .2); uy = (h - hy - u * .8) / D; bgName = '';
      marks = document.createElement('canvas'); marks.width = Math.round(w * Math.min(dpr, 1.5)); marks.height = Math.round(h * Math.min(dpr, 1.5)); mctx = marks.getContext('2d'); mctx.scale(Math.min(dpr, 1.5), Math.min(dpr, 1.5));
      el.classList.toggle('is-small', w < 560); el.classList.toggle('is-short', h < 560);
    }
    const near = y => mix(.86, 1.08, clamp(y / D, -.1, 1.1)), PX = (x, y) => w / 2 + (x - W / 2) * u * mix(.93, 1, clamp(y / D, 0, 1)), PY = y => hy + u * .35 + y * uy;
    const back = (px, py) => { const y = (py - hy - u * .35) / uy; return { x: (px - w / 2) / (u * mix(.93, 1, clamp(y / D, 0, 1))) + W / 2, y: y }; };
    function scenery(name) { if (bgName === name) return; bg = A.place(name, cv.width, cv.height, Math.round(hy * dpr), u * dpr); bgName = name; }

    /* ---- one match ---- */
    let M = null, S = null, level = 0, endless = false, wave = 0, total = 0, state = 'menu', perks = {}, tries = {}, lead = 0, slow = 0, freeze = 0, shake = 0, clock = 0, shown = 0, endlessPerks = {};
    let bits = [], pops = [], rings = [], lastStep = {}, outAt = {}, flakes = [];
    function begin(n, isWave) {
      endless = !!isWave; const L = endless ? R.endlessWave(wave = n, Math.random) : R.LEVELS[level = n];
      if (!endless) { perks = save.perks; total = 0; }
      M = R.Match({ level: L, w: W, d: D, perks: endless ? endlessPerks : perks, mode: save.mode, seed: (Math.random() * 1e9) | 0 }); S = M.S;
      bits = []; pops = []; rings = []; lastStep = {}; outAt = {}; hands.clear(); shown = total; slow = 0; freeze = 0; shake = 0; mctx.clearRect(0, 0, w, h);
      scenery(L.place); weather(L); state = 'play'; lead = 1.5; close(); el.classList.add('is-on'); el.classList.remove('is-menu'); cv.focus({ preventScroll: true }); if (opt.start) opt.start();
      $('.sg-lv').textContent = endless ? 'Wave ' + n : 'Level ' + (n + 1); $('.sg-nm').textContent = endless ? R.PLACES[L.place] : L.name;
      const b = S.greens.find(g => g.boss); bossBar.hidden = !b; if (b) bossBar.firstChild.textContent = R.BOSS_NAME[b.kind];
      const tip = !endless && TIPS[n + 1]; teach = !save.taught && !endless && n === 0 ? 1 : 0;
      banner(endless ? 'Wave ' + n : L.name, endless ? R.PLACES[L.place] : `Level ${n + 1} · ${R.PLACES[L.place]}`, tip); say((endless ? 'Wave ' : 'Level ') + (endless ? n : n + 1) + '. ' + L.name + '. ' + (tip || ''));
    }
    function weather(L) { flakes = []; const n = calm ? 0 : L.wind ? 110 : 38; for (let i = 0; i < n; i++) flakes.push({ x: Math.random(), y: Math.random(), r: .5 + Math.pow(Math.random(), 1.8) * 1.6, v: .02 + Math.random() * .03, s: Math.random() * TAU }); }

    let bannerEl = null, bannerT = 0;
    function banner(title, sub, tip) { if (bannerEl) bannerEl.remove(); bannerEl = document.createElement('div'); bannerEl.className = 'sg-banner'; bannerEl.innerHTML = '<span></span><b></b><p></p>'; bannerEl.children[0].textContent = sub; bannerEl.children[1].textContent = title; if (tip) bannerEl.children[2].textContent = tip; else bannerEl.children[2].remove(); el.appendChild(bannerEl); bannerT = tip ? 3.6 : 2; lead = tip ? 2.3 : 1.4; }
    function say(t) { $('.sg-live').textContent = t; }

    /* ---- the first lesson, given while playing ---- */
    let teach = 0;
    function lesson() {
      const t = !teach || state !== 'play' || lead > 0 ? '' : teach === 1 ? (touchy ? 'Press and hold near one of your kids' : 'Press and hold on one of your kids') : teach === 2 ? 'Slide to line up. The ring is where it will land' : teach === 3 ? 'Now let go' : teach === 4 ? 'When their snowballs come, slide out of the way' : '';
      if (coach.textContent !== t) coach.textContent = t; coach.hidden = !t;
    }

    /* ---- hands: each finger holds one kid ---- */
    const hands = new Map(); let touchy = !!(root.matchMedia && matchMedia('(pointer: coarse)').matches), keyKid = null; const keys = {};
    function spot(e) { const b = cv.getBoundingClientRect(); return back(e.clientX - b.left, e.clientY - b.top); }
    cv.addEventListener('pointerdown', e => {
      if (state !== 'play' || e.button > 0) return; Z.wake(); touchy = e.pointerType === 'touch'; e.preventDefault(); if (lead > .25) lead = .25; if (bannerT > .5) bannerT = .5;
      const p = spot(e), k = M.nearest(p.x, p.y); if (!k || !M.grab(k.id)) return;
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      hands.set(e.pointerId, { id: k.id, sx: p.x, sy: p.y, kx: k.x, ky: k.y, gain: touchy ? 1.2 : 1 }); Z.play('grab');
    });
    cv.addEventListener('pointermove', e => { const g = hands.get(e.pointerId); if (!g || state !== 'play') return; const p = spot(e); M.move(g.id, g.kx + (p.x - g.sx) * g.gain, g.ky + (p.y - g.sy) * g.gain); if (teach === 2 && Math.abs(p.x - g.sx) > .5) teach = 3; });
    const up = e => { const g = hands.get(e.pointerId); if (!g) return; hands.delete(e.pointerId); if (state === 'play') M.let(g.id); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { const g = hands.get(e.pointerId); if (g) { hands.delete(e.pointerId); M && M.drop(g.id); } }); cv.addEventListener('contextmenu', e => { if (state === 'play') e.preventDefault(); });
    cv.addEventListener('touchmove', e => { if (state === 'play') e.preventDefault(); }, { passive: false });

    const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
    function pickKid(i) { const k = S.reds[i]; if (k && !k.out) { if (keyKid && keyKid !== k) M.drop(keyKid.id); keyKid = k; } }
    cv.addEventListener('keydown', e => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (key === 'p' || key === 'Escape') { if (state === 'play') { pause(); e.preventDefault(); } return; }
      if (state !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (DIR[key] || key === ' ') { e.preventDefault(); keys[key] = true; Z.wake(); if (lead > .25) lead = .25; if (!keyKid || keyKid.out || S.reds.indexOf(keyKid) < 0) keyKid = S.reds.find(k => !k.out) || null; }
      else if (/^[1-4]$/.test(key)) { pickKid(+key - 1); e.preventDefault(); } else if (key === 'q' || key === 'e') { const up = S.reds.filter(k => !k.out), i = up.indexOf(keyKid); if (up.length) pickKid(S.reds.indexOf(up[(i + (key === 'e' ? 1 : up.length - 1)) % up.length])); }
    });
    cv.addEventListener('keyup', e => { const key = e.key.length === 1 ? e.key.toLowerCase() : e.key; keys[key] = false; if (key === ' ' && state === 'play' && keyKid && keyKid.held) { const was = keyKid; M.let(keyKid.id); keyKid = was; } });
    function keyboard() {
      if (!keyKid) return; if (keyKid.out || S.reds.indexOf(keyKid) < 0) { keyKid = null; return; }
      let dx = 0, dy = 0; for (const k in DIR) if (keys[k]) { dx += DIR[k][0]; dy += DIR[k][1]; }
      const space = keys[' ']; if ((dx || dy || space) && !keyKid.held) M.grab(keyKid.id);
      if (keyKid.held && !Array.from(hands.values()).some(g => g.id === keyKid.id)) { if (dx || dy) M.move(keyKid.id, keyKid.x + dx * 1.1, keyKid.y + dy * 1.1); else M.move(keyKid.id, keyKid.x, keyKid.y); if (!space) { keyKid.charge = 0; if (!dx && !dy) M.drop(keyKid.id); } }
    }
    cv.addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (keyKid && keyKid.held && M) M.drop(keyKid.id); });

    /* ---- snow in the air, words in the air ---- */
    function puff(x, y, z, n, v, r) { if (bits.length > 260) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = v * (.3 + Math.random() * .7); bits.push({ x: x, y: y, z: z, vx: Math.cos(a) * q, vy: Math.sin(a) * q * .5, vz: 1.2 + Math.random() * v * .9, r: r * (.5 + Math.random() * .8), t: 0, life: .35 + Math.random() * .4 }); } }
    function pop(x, y, text, cls) { pops.push({ x: x, y: y, text: text, big: cls === 'big', bad: cls === 'bad', t: 0 }); if (pops.length > 14) pops.shift(); }
    function mark(x, y, r, a) { const L = A.LOOK[S.level.place]; mctx.fillStyle = `rgba(${L.shade},${a})`; mctx.beginPath(); mctx.ellipse(PX(x, y), PY(y), r * u, r * u * .5, 0, 0, TAU); mctx.fill(); }
    const pitch = id => .82 + ((id * 7) % 10) * .055;

    function hear() {
      for (const e of S.events) switch (e.type) {
        case 'grab': if (teach === 1) teach = 2; break;
        case 'full': Z.play('full'); break;
        case 'throw': Z.play(e.lob ? 'soft' : 'throw', e.power || .5); if (e.team === 'red' && teach && teach < 4) { teach = 4; setTimeout(() => { if (teach === 4) { teach = 0; save.taught = true; keep(); } }, 5200); } break;
        case 'splat': Z.play(e.soft ? 'soft' : 'splat'); puff(e.x, e.y, e.z || .05, e.soft ? 4 : 11, e.soft ? 1.3 : 2.6, (e.r || .17) * .55); if (!e.on) mark(e.x, e.y, (e.r || .17) * 1.7, .2); break;
        case 'hit': if (e.team === 'green') { freeze = Math.max(freeze, .035); Z.play(e.boss ? 'ow' : 'yelp', pitch(e.id)); shake = Math.max(shake, e.boss ? .1 : .05); } else { Z.play('ow', pitch(e.id) * 1.2); shake = Math.max(shake, .22); buzz(30); pop(e.x, e.y - .2, 'Ouch!', 'bad'); } break;
        case 'out': outAt[e.id] = clock; Z.play('out', e.team === 'red' ? pitch(e.id) * 1.15 : e.boss ? .62 : pitch(e.id)); puff(e.x, e.y, .6, 22, 3.4, .13); shake = Math.max(shake, e.boss ? .45 : .14); if (e.team === 'red') { buzz(60); pop(e.x, e.y - .2, 'Snowed under!', 'bad'); } if (e.near) pop(e.x, e.y - .5, 'Point blank!', 'big'); if (e.team === 'green' && !S.waves.length && S.greens.every(g => g.out)) slow = e.boss ? 1.1 : .55; break;
        case 'points': pop(e.x + .3, e.y - .1, '+' + num(e.n), ''); if (e.times > 1 && S.streak % 3 === 0) { pop(e.x, e.y - .7, S.streak + ' in a row', 'big'); } break;
        case 'block': Z.play('block'); pop(e.x, e.y, 'Blocked', ''); puff(e.x, e.y, .5, 8, 2, .08); break;
        case 'unsled': Z.play('crack'); pop(e.x, e.y - .3, 'Sled broken!', 'big'); puff(e.x, e.y, .5, 14, 3, .1); break;
        case 'wall': Z.play('wall'); puff(e.x, e.y, .6, 9, 1.9, .11); break;
        case 'crumble': Z.play('crumble'); for (let i = -2; i < 3; i++) puff(e.x + i * .35, e.y, .4, 7, 2.1, .15); break;
        case 'boom': Z.play('boom'); puff(e.x, e.y, .1, 34, 4.6, .16); mark(e.x, e.y, e.r * .8, .16); shake = Math.max(shake, .25); rings.push({ x: e.x, y: e.y, r: e.r, t: 0 }); break;
        case 'part': Z.play('boom'); puff(e.x, e.y, 1, 40, 4, .2); pop(e.x, e.y - 1, 'He lost a piece!', 'big'); break;
        case 'jam': Z.play('jam'); pop(e.x, e.y - .6, 'Jammed! Throw!', 'big'); break;
        case 'rev': Z.play('rev'); break; case 'climb': Z.play('climb'); puff(e.x, .1, .5, 8, 1.6, .1); break;
        case 'shout': { const g = S.greens.find(q => q.id === e.id); if (g) pop(g.x, g.y - 1.4, e.text, 'big'); break; }
        case 'take': Z.play('take'); pop(e.x, e.y - .4, e.kind === 'cocoa' ? 'Cocoa! Warmed up' : e.kind === 'mega' ? 'Giant snowball!' : 'The dragon is coming!', 'big'); break;
        case 'dragon': Z.play('dragon'); if (!save.dragon) { save.dragon = true; keep(); } break;
        case 'won': won(); break; case 'lost': lost(); break;
      }
      S.events.length = 0;
    }
    const buzz = ms => { try { if (touchy && navigator.vibrate && save.sound) navigator.vibrate(ms); } catch (e) {} };

    /* ---- the end of a match ---- */
    let ending = 0, after = null;
    function won() { hands.clear(); ending = slow > .8 ? 2.6 : 1.9; Z.play('won'); say('Level cleared.'); after = () => endless ? waveCard() : winCard(); }
    function lost() { hands.clear(); ending = 1.7; Z.play('lost'); say('Your team is snowed under.'); after = loseCard; }

    /* ---- the picture ---- */
    function draw() {
      const c = ctx, sh = calm ? 0 : shake * u * .16; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!S) { idle(c); return; }
      c.save(); if (sh > .2) c.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh);
      c.drawImage(bg, 0, 0, w, h); c.drawImage(marks, 0, 0, w, h);
      const L = A.LOOK[S.level.place], sha = (x, y, rx, a) => { c.fillStyle = `rgba(${L.shade},${a})`; c.beginPath(); c.ellipse(PX(x, y), PY(y) + 1, rx * u * near(y), rx * u * near(y) * .36, 0, 0, TAU); c.fill(); };
      /* where high throws will land */
      S.balls.forEach(b => { if (b.lob) circle(c, b.x1, b.y1, b.burst, 'rgba(226,44,62,', .35 + .4 * b.t, b.t); });
      S.greens.forEach(g => { if (g.mark && g.charge >= 0 && !g.out) circle(c, g.mark.x, g.mark.y, g.kind === 'big' ? 1.5 : 1.05, 'rgba(226,44,62,', .35, 0); });
      rings.forEach(r => { c.strokeStyle = `rgba(255,255,255,${.9 * (1 - r.t)})`; c.lineWidth = u * .12 * (1 - r.t); c.beginPath(); c.ellipse(PX(r.x, r.y), PY(r.y), r.r * u * (.4 + r.t), r.r * u * .45 * (.4 + r.t), 0, 0, TAU); c.stroke(); });
      /* your aim */
      S.reds.forEach(k => {
        if (!k.held || k.out) { if (keyKid === k && !k.out && !touchy) { c.strokeStyle = 'rgba(219,53,73,.8)'; c.setLineDash([u * .16, u * .12]); c.lineWidth = u * .05; c.beginPath(); c.ellipse(PX(k.x, k.y), PY(k.y), u * .56, u * .24, 0, 0, TAU); c.stroke(); c.setLineDash([]); } return; }
        const x = PX(k.x, k.y), y = PY(k.y), ch = clamp(k.charge, 0, 1);
        c.lineCap = 'round'; c.lineWidth = u * .12; c.strokeStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(x, y, u * .6, u * .27, 0, 0, TAU); c.stroke();
        if (ch > .02) { c.strokeStyle = ch >= 1 ? '#F4A62E' : '#DB3549'; c.beginPath(); c.ellipse(x, y, u * .6, u * .27, 0, Math.PI / 2, Math.PI / 2 + TAU * ch); c.stroke(); }
        const ty = k.y - M.reach(ch), tx = k.x + S.wind; const hot = S.greens.some(g => !g.out && Math.abs(g.x - tx) < .5 * g.size + .1 && ty < g.y + .5 && ty > g.y - 1.7);
        if (ch > .02 || !keys[' ']) { c.setLineDash([u * .1, u * .16]); c.lineWidth = u * .045; c.strokeStyle = hot ? 'rgba(244,166,46,.95)' : `rgba(${L.dark ? '255,255,255' : '90,70,150'},.45)`; c.beginPath(); c.moveTo(x, y - u * 1.5); c.quadraticCurveTo(PX(k.x, (k.y + ty) / 2), PY((k.y + ty) / 2) - u * .6, PX(tx, ty), PY(ty)); c.stroke(); c.setLineDash([]); circle(c, tx, ty, .42, hot ? 'rgba(244,166,46,' : L.dark ? 'rgba(255,255,255,' : 'rgba(90,70,150,', hot ? .95 : .55, 1); }
      });
      /* everyone, back to front */
      const all = [];
      S.walls.forEach(q => { if (q.hp > 0) all.push([q.y, () => at(c, q.x, q.y, 1, () => A.wall(c, q, clock)), q.x, .9]); });
      S.items.forEach(q => { if (q.t < 8 || q.t % .4 < .26) all.push([q.y, () => at(c, q.x, q.y, 1, () => A.item(c, q.kind, clock + q.id)), q.x, .3]); });
      S.greens.concat(S.reds).forEach(k => {
        const red = k.team === 'red', dead = k.out, z = k.size;
        all.push([k.y - (dead ? .3 : 0), () => {
          const lift = k.enter > 0 ? Math.sin(k.enter * Math.PI) * 1.1 : 0;
          at(c, k.x, k.y, z, () => {
            if (lift) c.translate(0, -lift);
            if (k.kind === 'snowman') { if (dead) melted(c, k); else A.snowman(c, k, clock); }
            else if (k.kind === 'blower') { if (dead) c.globalAlpha = .96; A.blower(c, dead ? Object.assign({}, k, { jam: 1 }) : k, clock); c.globalAlpha = 1; }
            else if (dead) A.snowed(c, k, clock, clock - (outAt[k.id] || -9), { gold: save.gold && red && k.look === 0 });
            else A.kid(c, k, clock, red ? { up: S.over !== 'won' && !(k.dazed > 0), side: k.x < W / 2 ? 1 : -1, cheer: S.over === 'won', mood: S.over === 'won' ? 'joy' : '', gold: save.gold && k.look === 0 } : { mood: S.over === 'lost' ? 'joy' : '', cheer: S.over === 'lost' });
          });
          if (red && !dead && (k.hp < k.max || k.held)) hearts(c, k);
        }, k.x, dead ? .55 : .4 * z]);
      });
      if (S.dragon) all.push([S.dragon.y, () => { const d = S.dragon; c.save(); c.translate(PX(d.x, d.y), PY(d.y) - u * 1.7); c.scale(u * 1.25, u * 1.25); A.dragon(c, clock, d.dir); c.restore(); }, S.dragon.x, 1.1]);
      all.forEach(q => sha(q[2], q[0], q[3], .3)); S.balls.forEach(b => sha(b.x, b.y, b.r * (1.1 - Math.min(b.z, 5) * .1), .34));
      S.balls.forEach(b => all.push([b.y, () => { const s = near(b.y); c.save(); c.translate(PX(b.x, b.y), PY(b.y) - b.z * u * s); c.scale(u * s, u * s); if (!calm && b.slide <= 0) { c.globalAlpha = .28; A.ball(c, (b.x0 - b.x1) * .02, b.team === 'red' ? .2 : -.2, b.r * .8); c.globalAlpha = 1; } A.ball(c, 0, 0, b.r); c.restore(); }]));
      all.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());
      bits.forEach(b => { const s = near(b.y) * u; c.globalAlpha = 1 - b.t / b.life; c.fillStyle = '#fff'; c.beginPath(); c.arc(PX(b.x, b.y), PY(b.y) - b.z * s, b.r * s, 0, TAU); c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(110,132,206,.5)'; c.stroke(); }); c.globalAlpha = 1;
      if (L.dark) { c.fillStyle = 'rgba(24,32,96,.16)'; c.fillRect(0, hy, w, h - hy); }
      sky(c); c.restore();
      pops.forEach(p => { const e = Math.min(1, p.t * 7), a = p.t > .8 ? 1 - (p.t - .8) / .4 : 1, z = u * (p.big ? .5 : .36) * (.6 + .4 * e) * clamp(560 / w, .9, 1.25); c.globalAlpha = Math.max(0, a); c.font = `700 ${Math.max(12, z)}px Unbounded, Sora, sans-serif`; c.textAlign = 'center'; const tw = c.measureText(p.text).width / 2 + 6, x = clamp(PX(p.x, p.y), tw, w - tw), y = Math.max(u * 1.3, PY(p.y) - u * (1.7 + p.t * .7)); c.lineJoin = 'round'; c.lineWidth = Math.max(4, z * .26); c.strokeStyle = 'rgba(36,20,72,.92)'; c.strokeText(p.text, x, y); c.fillStyle = p.bad ? '#FFB3BC' : p.big ? '#FFD667' : '#fff'; c.fillText(p.text, x, y); }); c.globalAlpha = 1;
    }
    function at(c, x, y, z, f) { const s = u * near(y) * z; c.save(); c.translate(PX(x, y), PY(y)); c.scale(s, s); f(); c.restore(); }
    function circle(c, x, y, r, col, a, fill) { c.lineWidth = u * .07; c.strokeStyle = col + a + ')'; c.fillStyle = col + a * .28 + ')'; const X = PX(x, y), Y = PY(y); c.beginPath(); c.ellipse(X, Y, r * u, r * u * .46, 0, 0, TAU); c.fill(); c.stroke(); if (fill < 1 && fill > 0) { c.beginPath(); c.ellipse(X, Y, r * u * fill, r * u * .46 * fill, 0, 0, TAU); c.fill(); } }
    function hearts(c, k) { const s = u * .2, n = k.max, x0 = PX(k.x, k.y) - (n - 1) * s * .55, y = PY(k.y) + u * .3; for (let i = 0; i < n; i++) { const x = x0 + i * s * 1.1; c.beginPath(); c.moveTo(x, y + s * .42); c.bezierCurveTo(x - s * .8, y - s * .15, x - s * .35, y - s * .65, x, y - s * .18); c.bezierCurveTo(x + s * .35, y - s * .65, x + s * .8, y - s * .15, x, y + s * .42); c.fillStyle = i < k.hp ? '#E5344B' : 'rgba(255,255,255,.75)'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = 'rgba(48,30,84,.75)'; c.stroke(); } }
    function melted(c, k) { c.beginPath(); c.ellipse(0, -.05, .62, .2, 0, 0, TAU); c.fillStyle = '#F7FAFF'; c.fill(); c.lineWidth = .03; c.strokeStyle = 'rgba(82,104,186,.6)'; c.stroke(); c.save(); c.translate(.1, -.16); c.rotate(.2); c.beginPath(); c.roundRect(-.18, -.36, .36, .36, .03); c.fillStyle = '#2B2347'; c.fill(); c.fillStyle = A.GREEN.a; c.fillRect(-.18, -.1, .36, .08); c.fillStyle = '#2B2347'; c.beginPath(); c.ellipse(0, 0, .3, .055, 0, 0, TAU); c.fill(); c.restore(); c.beginPath(); c.moveTo(-.4, -.12); c.lineTo(-.12, -.06); c.lineTo(-.4, -.02); c.fillStyle = '#FF8A2A'; c.fill(); }
    function sky(c) { const wind = S ? S.wind : 0; c.fillStyle = 'rgba(255,255,255,.9)'; flakes.forEach(f => { c.globalAlpha = .35 + f.r * .28; c.beginPath(); c.arc(((f.x + Math.sin(clock * .6 + f.s) * .008) % 1 + 1) % 1 * w, f.y * h, f.r * (wind ? 1.3 : 1), 0, TAU); c.fill(); }); c.globalAlpha = 1; }
    /* behind the title: both teams, waiting */
    function idle(c) {
      scenery(R.LEVELS[Math.min(save.far, 14)].place); c.drawImage(bg, 0, 0, w, h);
      const row = [[.14, .3, 'green', 'thrower', 0], [.86, .28, 'green', 'captain', 4], [.3, .2, 'green', 'runner', 1], [.7, .2, 'green', 'shield', 2], [.12, .9, 'red', '', 1], [.88, .9, 'red', '', 2], [.5, .97, 'red', '', 0]];
      row.forEach(q => { const x = W * q[0], y = D * q[1], k = { team: q[2], kind: q[3], look: q[4], vx: 0, vy: 0, run: 0, charge: -1, swing: 9, hurt: 9, hdx: 0, dazed: 0, sled: 0 }; c.fillStyle = `rgba(${A.LOOK[bgName].shade},.3)`; c.beginPath(); c.ellipse(PX(x, y), PY(y), u * .4, u * .15, 0, 0, TAU); c.fill(); at(c, x, y, 1, () => A.kid(c, k, clock, q[2] === 'red' ? { wave: q[4] !== 2, mood: 'joy', gold: save.gold && q[4] === 0 } : { mood: 'sly' })); }); sky(c);
    }

    /* ---- time ---- */
    let last = 0, spare = 0, raf = 0, seen = true;
    function frame(t) {
      raf = requestAnimationFrame(frame); const real = last ? Math.min((t - last) / 1000, .1) : 0; last = t; if (!seen || document.hidden) return;
      tick(real); draw();
      if (state === 'play' && real > 0) { beat += (real - beat) * .04; if (++beats > 150 && beat > 1 / 40 && dpr > 1) { sharp = Math.max(1, dpr * .7); beats = 0; beat = 1 / 60; measure(); if (S) scenery(S.level.place); } }      /* a phone that can't keep up gets a softer picture, not a slower game */
    }
    function tick(real) {
      if (state === 'pause') return; clock += real;
      flakes.forEach(f => { f.y += f.v * real * (S && S.wind ? 3 : 1.4); f.x += (S ? S.wind : 0) * real * .14; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); } if (f.x > 1.02) f.x -= 1.04; if (f.x < -.02) f.x += 1.04; });
      if (bannerEl && (bannerT -= real) < 0) { bannerEl.remove(); bannerEl = null; } else if (bannerEl) bannerEl.classList.toggle('is-off', bannerT < .4);
      for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += real) > 1.2) pops.splice(i, 1);
      for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].t += real * 2.4) >= 1) rings.splice(i, 1);
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += real; b.vz -= 9 * real; b.x += b.vx * real; b.y += b.vy * real; b.z = Math.max(0, b.z + b.vz * real); if (b.t > b.life) bits.splice(i, 1); }
      shake = Math.max(0, shake - real * 1.1);
      if (!S || state !== 'play') return;
      if (lead > 0) { lead -= real; lesson(); return; }
      if (freeze > 0) { freeze -= real; return; }
      let dt = real; if (slow > 0) { slow -= real; dt *= .32; } spare += dt;
      let n = 0; while (spare >= 1 / 60 && n++ < 6) { spare -= 1 / 60; keyboard(); M.step(1 / 60); hear(); if (!S) return; prints(); } if (n >= 6) spare = 0;
      if (teach === 2 && S.reds.some(k => k.held && k.charge > .75)) teach = 3; lesson(); board(real);
      if (S.over && (ending -= real) <= 0 && after) { const f = after; after = null; f(); }
    }
    function prints() { S.reds.concat(S.greens).forEach(k => { if (k.out || k.enter > 0) return; const n = Math.floor(k.run / .42); if (n !== (lastStep[k.id] || 0)) { lastStep[k.id] = n; if (k.kind === 'snowman') mark(k.x, k.y, .3, .1); else mark(k.x + (n % 2 ? .13 : -.13) * k.size, k.y + .02, .11 * k.size, .24); } }); }
    let fadeT = 0, lastSc = -1, lastSt = -1;
    function board(real) {
      if ((fadeT += real) > 1.4) { fadeT = 0; mctx.save(); mctx.globalCompositeOperation = 'destination-out'; mctx.fillStyle = 'rgba(0,0,0,.07)'; mctx.fillRect(0, 0, w, h); mctx.restore(); }
      const goal = total + S.score; shown = Math.abs(goal - shown) < 2 ? goal : mix(shown, goal, 1 - Math.exp(-real * 12)); const s = Math.round(shown);
      if (s !== lastSc) { lastSc = s; $('.sg-sc').textContent = num(s); }
      const x = Math.min(1 + Math.floor(S.streak / 3), 5); if (x !== lastSt) { lastSt = x; $('.sg-st').textContent = x > 1 ? '×' + x : ''; }
      if (!bossBar.hidden) { const b = S.greens.find(g => g.boss); bossBar.lastChild.firstChild.style.width = b ? clamp(b.hp / b.max, 0, 1) * 100 + '%' : 0; if (!b || b.out) bossBar.hidden = true; }
    }

    /* ---- menus ---- */
    function open(html, cls) { if (bannerEl) { bannerEl.remove(); bannerEl = null; } veil.className = 'sg-veil is-open ' + (cls || ''); veil.innerHTML = '<div class="sg-card">' + html + '</div>'; veil.scrollTop = 0; el.classList.toggle('is-on', false); if (cls !== 'is-title') { const b = veil.querySelector('[data-first]') || veil.querySelector('button'); if (b) b.focus({ preventScroll: true }); } }
    function close() { veil.className = 'sg-veil'; veil.innerHTML = ''; }
    const btn = (what, text, cls, extra) => `<button type="button" class="sg-b ${cls || ''}" data-do="${what}" ${extra || ''}>${text}</button>`;
    const stars = n => '<span class="sg-stars" role="img" aria-label="' + n + ' of 3 stars">' + [1, 2, 3].map(i => starIcon(i <= n)).join('') + '</span>';
    const sum = () => save.best.reduce((a, b) => a + (b || 0), 0);
    function soundButton() { const b = $('[data-do="sound"]'); b.innerHTML = icon(save.sound ? 'sound' : 'mute'); b.setAttribute('aria-label', save.sound ? 'Turn sound off' : 'Turn sound on'); }
    function title() {
      state = 'menu'; S = M = null; el.classList.add('is-menu'); bossBar.hidden = true; coach.hidden = true; if (bannerEl) { bannerEl.remove(); bannerEl = null; } weather({}); const far = save.far, done = far >= 15;
      open(`<h3 class="sg-logo"><span>Snow Day</span> Standoff</h3><p class="sg-by">by Dlonem</p>
        <div class="sg-row">${far && !done ? btn('level', 'Play level ' + (far + 1), 'is-main', `data-n="${far}" data-first`) : btn('level', done ? 'Play again' : 'Play', 'is-main', 'data-n="0" data-first')}${far >= 5 ? btn('endless', 'Endless', '') : ''}</div>
        ${far ? '<div class="sg-levels" role="group" aria-label="Levels">' + R.LEVELS.map((L, i) => `<button type="button" data-do="level" data-n="${i}" ${i > far ? 'disabled' : ''} class="${i % 5 === 4 ? 'is-boss' : ''}${i === far ? ' is-now' : ''}" aria-label="Level ${i + 1}, ${L.name}${save.stars[i] ? ', ' + save.stars[i] + ' stars' : ''}"><b>${i + 1}</b><i>${'<u></u>'.repeat(save.stars[i] || 0)}</i></button>`).join('') + '</div>' : ''}
        <div class="sg-modes" role="group" aria-label="How hard">${Object.keys(R.MODES).map(k => `<button type="button" data-do="mode" data-k="${k}" aria-pressed="${save.mode === k}">${R.MODES[k].name}</button>`).join('')}</div>
        <p class="sg-small">${found && !save.far ? 'You found the way in through the snow. Your captain gets the golden hat.' : save.endless ? 'Best endless run: ' + num(save.endless) + ', wave ' + save.wave : sum() ? 'Your score so far: ' + num(sum()) : 'Hold to power up, slide to aim, let go to throw.'}</p>${opt.home ? `<p class="sg-small sg-home"><a href="${opt.home}">About the game</a></p>` : ''}`, 'is-title');
    }
    function perkCards(p, idx, go) { const ids = R.offer(p, idx, Math.random); if (!ids.length) return `<div class="sg-row">${btn(go, 'Next', 'is-main', 'data-first')}</div>`; return `<p class="sg-pick">Pick one to take with you</p><div class="sg-perks">${ids.map(k => `<button type="button" data-do="perk" data-k="${k}" data-go="${go}">${icon(k, 30)}<b>${R.PERKS[k].name}</b><span>${R.PERKS[k].text}</span></button>`).join('')}</div>`; }
    const dragonLine = () => save.dragon && opt.tdh ? `<p class="sg-small">The dragon has a game of his own: <a href="${opt.tdh}">Tiny Dragon Hoard</a></p>` : '';
    function winCard() {
      const i = level, first = i >= save.far, before = save.best[i] || 0; save.stars[i] = Math.max(save.stars[i] || 0, S.stars); save.best[i] = Math.max(before, S.score); if (first) save.far = i + 1; keep(); state = 'card'; tries[i] = 0;
      const rows = `<div class="sg-got">${stars(S.stars)}<ul><li class="${S.clean ? 'is-yes' : ''}">Nobody snowed under</li><li class="${S.sharp >= .5 ? 'is-yes' : ''}">Half your throws on target <span>(${Math.round(S.sharp * 100)}%)</span></li></ul><p><b>${num(S.score)}</b> points${S.score > before && before ? ', your best here' : ''}</p></div>`;
      if (i === 14) { open(`<h3>The snow day is yours</h3>${rows}<p>All fifteen levels cleared: ${num(sum())} points and ${save.stars.reduce((a, b) => a + (b || 0), 0)} of 45 stars.</p>${dragonLine()}<div class="sg-row">${btn('endless', 'Play endless', 'is-main', 'data-first')}${btn('share', 'Share your score')}${btn('menu', 'Menu')}</div>`); }
      else if (first) open(`<h3>${R.LEVELS[i].boss ? R.BOSS_NAME[R.LEVELS[i].boss] + ' is snowed under' : 'Level ' + (i + 1) + ' cleared'}</h3>${rows}${perkCards(save.perks, i, 'next')}${i === 4 ? '<p class="sg-small">Endless is open on the menu now.</p>' : ''}${i % 5 === 4 ? dragonLine() : ''}`);
      else open(`<h3>Level ${i + 1} cleared</h3>${rows}<div class="sg-row">${btn('next', 'Next level', 'is-main', 'data-first')}${btn('again', 'Again')}${btn('menu', 'Menu')}</div>`);
      [1, 2, 3].forEach(n => { if (n <= S.stars) setTimeout(() => Z.play('star', n), 150 * n); });
    }
    function loseCard() {
      state = 'card';
      if (endless) { const score = total + S.score, best = score > save.endless; if (best) { save.endless = score; save.wave = wave; keep(); } open(`<h3>Snowed under on wave ${wave}</h3><p class="sg-big"><b>${num(score)}</b> points</p><p>${best ? 'Your best run yet.' : 'Your best is ' + num(save.endless) + ', on wave ' + save.wave + '.'}</p>${dragonLine()}<div class="sg-row">${btn('endless', 'Go again', 'is-main', 'data-first')}${btn('share', 'Share your score')}${btn('menu', 'Menu')}</div>`); return; }
      const n = tries[level] = (tries[level] || 0) + 1, left = S.greens.filter(g => !g.out).length + S.waves.join('').length;
      open(`<h3>Snowed under</h3><p>${left === 1 ? 'Only one of them was left.' : left + ' of them were left.'} ${TIPS[level + 1] || 'Keep moving. A kid standing still is an easy throw.'}</p><div class="sg-row">${btn('again', 'Try again', 'is-main', 'data-first')}${n > 1 && save.mode !== 'easy' ? btn('softer', 'Try on Easygoing') : ''}${btn('menu', 'Menu')}</div>`);
    }
    function waveCard() { total += S.score; state = 'card'; open(`<h3>Wave ${wave} cleared</h3><p class="sg-big"><b>${num(total)}</b> points</p>${perkCards(endlessPerks, 6 + wave, 'wave')}`); }
    function pause() { if (state !== 'play' || S.over) return; state = 'pause'; hands.forEach(g => M.drop(g.id)); hands.clear(); for (const k in keys) keys[k] = false; open(`<h3>Paused</h3><div class="sg-row is-col">${btn('resume', 'Keep playing', 'is-main', 'data-first')}${endless ? '' : btn('again', 'Start this level over')}${btn('menu', 'Menu')}</div><p class="sg-small">Hold to power up, slide to aim, let go to throw. On a keyboard: arrows to move, hold space and let go to throw, 1 to 4 to switch kids.</p>`); }
    function share() {
      const text = endless ? `I made it to wave ${wave} in Snow Day Standoff: ${num(total + (S && S.over === 'lost' ? S.score : 0))} points.` : `I finished Snow Day Standoff with ${num(sum())} points.`, url = 'https://dlonem.com/games/snowball-fight/';
      const done = b => { b = veil.querySelector('[data-do="share"]'); if (b) b.textContent = 'Copied'; };
      if (navigator.share && touchy) navigator.share({ text: text, url: url }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(done, () => {});
    }
    const DO = {
      level: b => begin(+b.dataset.n), next: () => begin(Math.min(level + 1, 14)), again: () => (endless ? DO.endless() : begin(level)), menu: title,
      endless: () => { endlessPerks = {}; total = 0; begin(1, true); }, wave: () => begin(wave + 1, true),
      mode: b => { save.mode = b.dataset.k; keep(); veil.querySelectorAll('[data-do="mode"]').forEach(x => x.setAttribute('aria-pressed', x === b)); }, softer: () => { save.mode = 'easy'; keep(); begin(level); },
      perk: b => { const k = b.dataset.k, p = b.dataset.go === 'wave' ? endlessPerks : save.perks; p[k] = (p[k] || 0) + 1; keep(); DO[b.dataset.go](b); },
      resume: () => { close(); state = 'play'; el.classList.add('is-on'); lead = .5; last = 0; cv.focus({ preventScroll: true }); }, pause: pause, full: () => opt.full(), sound: () => { save.sound = !save.sound; Z.on = save.sound; keep(); soundButton(); }, share: share
    };
    el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || !el.contains(b) || b.disabled) return; Z.wake(); if (b.dataset.do !== 'sound') Z.play('click'); DO[b.dataset.do](b); });
    veil.addEventListener('keydown', e => { if (e.key === 'Escape' && state === 'pause') { e.preventDefault(); DO.resume(); } });

    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); root.addEventListener('blur', () => { if (document.activeElement !== cv || document.hidden) pause(); });
    if (root.IntersectionObserver) new IntersectionObserver(l => { seen = l[0].isIntersecting; if (l[0].intersectionRatio < .25) pause(); }, { threshold: [0, .25, .6] }).observe(el);
    let rs = 0; const fit = () => { clearTimeout(rs); rs = setTimeout(() => { const b = el.getBoundingClientRect(); if (Math.abs(b.width - w) < 2 && Math.abs(b.height - h) < 2) return; const oW = W, oD = D; measure(); if (S) { S.W = W; S.D = D; const fx = W / oW, fy = D / oD; [S.reds, S.greens, S.items, S.walls].forEach(q => q.forEach(k => { k.x *= fx; k.y *= fy; if (k.way) k.way = null; })); S.balls.length = 0; hands.clear(); scenery(S.level.place); } draw(); }, 120); };
    if (root.ResizeObserver) new ResizeObserver(fit).observe(el); else root.addEventListener('resize', fit);
    measure(); soundButton(); title(); raf = requestAnimationFrame(frame);
    return { begin: begin, title: title, open: () => { if (state === 'menu') begin(Math.min(save.far, 14)); }, get S() { return S; }, get M() { return M; }, get state() { return state; }, get save() { return save; }, set save(v) { save = v; }, px: (x, y) => [PX(x, y), PY(y)], step: s => { for (let i = 0; i < s * 60; i++) tick(1 / 60); draw(); }, hold: v => { if (v) cancelAnimationFrame(raf); else raf = requestAnimationFrame(frame); }, wave: (n, p) => { endlessPerks = p || {}; total = 0; begin(n, true); } };
  }
  root.SnowGame = { mount: mount };
})(window);

/* ---- put the game on the page ---- */
(function () {
  'use strict';
  var box = document.getElementById('snow-game'); if (!box || !window.SnowGame) return;
  var stage = box.parentNode, alone = document.documentElement.classList.contains('sf-alone'), q = new URLSearchParams(location.search), secret = q.get('from') === 'snow';
  if (secret) { var w = document.createElement('div'); w.className = 'sf-white'; document.body.appendChild(w); setTimeout(function () { w.remove(); }, 900); try { history.replaceState(null, '', location.pathname); } catch (e) {} }
  var can = !!(stage.requestFullscreen && document.fullscreenEnabled);
  function full() {
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (can) stage.requestFullscreen().catch(function () { location.href = box.dataset.play; });
    else location.href = box.dataset.play;                       /* an iPhone: the game on a page of its own */
  }
  function show() {                                              /* pressing Play brings the whole game into view */
    var r = stage.getBoundingClientRect(), bar = document.querySelector('header.nav'), top = bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0;
    if (alone || document.fullscreenElement || (r.top >= top && r.bottom <= innerHeight)) return;
    window.scrollTo({ top: scrollY + r.top - top - Math.max(6, (innerHeight - top - r.height) / 2), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  box.textContent = '';
  var game = SnowGame.mount(box, { full: alone && !can ? null : alone ? function () { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(function () {}); } : full, start: show, home: alone ? box.dataset.about : '', tdh: box.dataset.tdh, secret: secret });
  if (secret) box.dataset.secret = '1';
  window.addEventListener('pagehide', function () { if (game.state === 'play' && game.pause) game.pause(); });
})();
