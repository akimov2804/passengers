// Симуляция "Пассажиров". Без DOM: работает и в браузере, и в node (калибровка).
// Шаг всегда 1/60 с, поэтому прохождение можно записать и повторить.
// Роли «сделал дело и пошёл дальше»:
//   p Указатель   – ставит табличку-стрелку и уходит по ней; табличка разворачивает всех (тап по ней — повернуть)
//   b Стойка      – ставит стойку ограждения; рядом с турникетом подпирает его открытым
//   s Спринтер    – бежит быстро и уводит за собой догнанных
//   g Ворчун      – рвёт ленту ремонта целиком, злит соседей
//   r Ремонтник   – открывает служебную дверь (S)
//   k Экскурсовод – собирает группу, которая идёт за ним до выхода
//   m Музыкант    – играет 6 с, соседи останавливаются послушать
//   c Уборщица    – моет пол на ходу, по мокрому все скользят быстрее
//   e Дежурная по эскалатору – применяется к эскалатору: разворачивает его
(function (root) {
  'use strict';
  const DT = 1 / 60;
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 0 вверх, 1 вправо, 2 вниз, 3 влево
  const CONV = { '^': 0, '>': 1, 'v': 2, '<': 3 };
  const CONV_REV = { '^': 'v', 'v': '^', '<': '>', '>': '<' };
  const BASE_SPEED = 1.5;
  const CONV_SPEED = 1.4;
  const ROLES = ['p', 'b', 's', 'g', 'r', 'k', 'm', 'c', 'e'];
  const RATE = [1.6, 1.25, 1, 0.8, 0.62]; // множитель интервала выхода, индекс 2 – обычный
  const COLORS = ['#3a6ea5', '#c0392b', '#2e8b57', '#8e44ad', '#d35400', '#34495e', '#16a085', '#b03a5b', '#5d4037', '#1f618d', '#a0522d', '#6c7a89', '#e67e22', '#27ae60'];

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  const key = (x, y) => x + ',' + y;

  function createGame(def, opts) {
    opts = opts || {};
    const mods = Object.assign({
      timeMul: 1, gateOpenMul: 1, rareMul: 1, comboWindowAdd: 0, spawnMul: 1,
      ctrlMul: 1, rush: false, extraRoles: {}, scoreMul: 1, kinds: true
    }, opts.mods || {});
    const R = rng(opts.seed || 12345);
    const map = def.map.map(r => r.split(''));
    const h = map.length, w = map[0].length;
    const gates = [], doors = [], ctrls = [];
    const tl = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? map[y][x] : '#');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = map[y][x];
      if (c === 'T') gates.push({ x, y, phase: (x * 1.7 + y * 0.9) % 5 });
      if (c === 'D') {
        let dir = 0;
        if (tl(x - 1, y) === '=') dir = 1; else if (tl(x + 1, y) === '=') dir = 3; else if (tl(x, y + 1) === '=') dir = 0; else if (tl(x, y - 1) === '=') dir = 2;
        doors.push({ x, y, dir }); map[y][x] = '.';
      }
      if (c === 'K') { ctrls.push({ x, y, fx: x, dir: (x + y) % 2 ? 1 : 3 }); map[y][x] = '.'; }
    }
    let n = def.n, time = def.time * mods.timeMul, spawnInt = def.spawn * mods.spawnMul;
    if (mods.rush) { n = Math.min(44, Math.round(def.n * 2)); time *= 1.25; spawnInt *= 0.55; }
    const roles = {};
    for (const k of ROLES) roles[k] = ((def.roles && def.roles[k]) || 0) + ((mods.extraRoles && mods.extraRoles[k]) || 0);
    const used = {}; for (const k of ROLES) used[k] = 0;
    return {
      def, w, h, map, gates, doors, ctrls, n, time, spawnInt, rate: 2,
      roles, rolesUsed: used, hasTransfer: def.map.some(r => r.indexOf('P') >= 0),
      signs: {}, barriers: {}, wet: {}, t: 0, tick: 0, spawned: 0, nextSpawn: 0.2, pax: [],
      saved: 0, lost: 0, score: 0, streak: 0, maxCombo: 0, lastExit: -99,
      comboWindow: 1.6 + mods.comboWindowAdd, mods, ended: false, endReason: '',
      events: [], rares: [], rareChance: (opts.rareChance || 0.05) * mods.rareMul,
      rarePool: opts.rarePool || [], ctrlSpeed: (def.ctrlSpeed || 0.9) * mods.ctrlMul,
      gOpen: (def.gate ? def.gate[0] : 2.6) * mods.gateOpenMul, gClosed: def.gate ? def.gate[1] : 2.6,
      R, scoreMul: (mods.rush ? 2 : 1) * mods.scoreMul, version: 0, log: []
    };
  }

  function inB(G, x, y) { return x >= 0 && y >= 0 && x < G.w && y < G.h; }
  function tile(G, x, y) { return inB(G, x, y) ? G.map[y][x] : '#'; }
  function gateAt(G, x, y) { return G.gates.find(g => g.x === x && g.y === y); }
  function gateForced(G, g) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (G.barriers[key(g.x + dx, g.y + dy)]) return true;
    return false;
  }
  function gateOpen(G, g) {
    if (gateForced(G, g)) return true;
    const per = G.gOpen + G.gClosed;
    return ((G.t + g.phase) % per) < G.gOpen;
  }
  // выход открыт для этого пассажира? (на переход идут только «пересадочные»)
  function isExitOpen(G, x, y, p) {
    const c = tile(G, x, y);
    const tr = !!(p && p.transfer);
    if (c === 'P') return tr;
    if (c === 'E') return !tr;
    if (c === 'T') return !tr && gateOpen(G, gateAt(G, x, y));
    return false;
  }
  function barrierAt(G, x, y) { return !!G.barriers[key(x, y)]; }
  function blockedFor(G, x, y, role, transfer, tl) {
    const c = tl ? tl(x, y) : tile(G, x, y);
    if (c === '#' || c === 'o' || c === 'n') return true;
    if (c === 'x') return role !== 'g';
    if (c === 'S') return role !== 'r';
    if (c === 'P') return !transfer;
    if (c === 'E') return !!transfer;
    if (c === 'T') return !!transfer || !gateOpen(G, gateAt(G, x, y));
    return barrierAt(G, x, y);
  }
  function blocked(G, x, y, p) { return blockedFor(G, x, y, p && p.role, p && p.transfer); }

  function spawn(G) {
    const d = G.doors[G.spawned % G.doors.length];
    const r = G.R();
    let kind = 'normal', speed = BASE_SPEED;
    const line = G.def.line || 1;
    if (line >= 2 && r < 0.1) { kind = 'granny'; speed = 0.95; }
    else if (r > 0.9) { kind = 'fast'; speed = 2.1; }
    else if (G.mods.kinds && line >= 4) {
      if (r > 0.84) { kind = 'scooter'; speed = 2.6; }
      else if (r > 0.77) kind = 'tourist';
      else if (r > 0.7) kind = 'phones';
    }
    let rare = null;
    if (G.rarePool.length && G.R() < G.rareChance) rare = G.rarePool[Math.floor(G.R() * G.rarePool.length)];
    const transfer = G.hasTransfer && G.R() < (G.def.transfer || 0.35);
    const p = {
      id: G.spawned, cx: d.x, cy: d.y, tx: d.x, ty: d.y, prog: 1, dir: d.dir,
      hand: G.R() < 0.5 ? 1 : -1, speed, kind, state: 'walk', role: null, transfer,
      pause: 0, boost: 0, follow: null, annoyed: false, checked: false, rare, play: 0, mop: 0,
      color: COLORS[Math.floor(G.R() * COLORS.length)], born: G.t, endT: 0, wait: 0,
      look: Math.floor(G.R() * 1000)
    };
    G.pax.push(p);
    G.spawned++;
    G.events.push({ type: 'spawn', p });
  }
  function comboMult(s) { return s >= 10 ? 5 : s >= 6 ? 3 : s >= 3 ? 2 : 1; }
  function onExit(G, p) {
    p.state = 'saved'; p.endT = G.t; G.saved++;
    if (G.t - G.lastExit <= G.comboWindow) G.streak++; else G.streak = 1;
    G.lastExit = G.t;
    if (G.streak > G.maxCombo) G.maxCombo = G.streak;
    const mult = comboMult(G.streak);
    let pts = 100 * mult;
    if (p.rare) { pts += 250; if (G.rares.indexOf(p.rare) < 0) G.rares.push(p.rare); }
    if (p.transfer) pts += 50;
    pts *= G.scoreMul; G.score += pts;
    G.events.push({ type: 'saved', p, pts, mult, streak: G.streak });
  }
  function onLost(G, p) {
    p.state = 'lost'; p.endT = G.t; G.lost++; G.streak = 0;
    G.events.push({ type: 'lost', p });
  }

  // выбор направления в клетке (общий для живых и для прогноза)
  // env: { tile, blocked, exitOpen, follow, rnd }
  function chooseDir(G, p, x, y, dir, env) {
    const c = env.tile(x, y);
    const look = [dir, (dir + p.hand + 4) % 4, (dir - p.hand + 4) % 4];
    for (const d of look) {
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
      if (env.exitOpen(nx, ny) && !barrierAt(G, nx, ny)) return d;
    }
    const sg = p.kind === 'scooter' ? undefined : G.signs[key(x, y)];
    if (sg === undefined && CONV[c] === undefined) for (const d of look) {
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
      if (CONV[env.tile(nx, ny)] === d && !env.blocked(nx, ny)) return d;
    }
    if (sg !== undefined) dir = sg;
    else if (env.follow !== undefined) dir = env.follow;
    if (CONV[c] !== undefined && sg === undefined) {
      const cd = CONV[c];
      if (!env.blocked(x + DIRS[cd][0], y + DIRS[cd][1])) return cd;
    }
    const tries = (dir === 1 || dir === 3)
      ? [dir, 0, 2, (dir + 2) % 4]
      : [dir, (dir + p.hand + 4) % 4, (dir - p.hand + 4) % 4, (dir + 2) % 4];
    // турист иногда сворачивает куда глаза глядят
    if (p.kind === 'tourist' && env.rnd && sg === undefined && env.rnd() < 0.22) {
      const free = tries.slice(0, 3).filter(d => !env.blocked(x + DIRS[d][0], y + DIRS[d][1]));
      if (free.length > 1) return free[Math.floor(env.rnd() * free.length)];
    }
    for (const d of tries) {
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
      if (env.blocked(nx, ny)) continue;
      if (CONV[env.tile(nx, ny)] === (d + 2) % 4) continue; // против хода эскалатора не входят
      return d;
    }
    return -1;
  }

  function decide(G, p) {
    const x = p.cx, y = p.cy, c = tile(G, x, y);
    if ((c === 'E' || c === 'P' || c === 'T') && isExitOpen(G, x, y, p)) { onExit(G, p); return; }
    if (c === '=') { onLost(G, p); return; }
    if (c === 'x' && p.role === 'g') {
      const st = [[x, y]];
      while (st.length) {
        const [a, b] = st.pop();
        if (tile(G, a, b) !== 'x') continue;
        G.map[b][a] = '.'; G.events.push({ type: 'tape', x: a, y: b });
        for (const d of DIRS) st.push([a + d[0], b + d[1]]);
      }
      G.version++;
    }
    if (c === 'S' && p.role === 'r') { G.map[y][x] = '.'; G.version++; G.events.push({ type: 'door', x, y }); p.role = null; }
    if (p.role === 'c' && p.mop > 0) {
      G.wet[key(x, y)] = G.t + 9; p.mop--; G.version++;
      if (p.mop <= 0) p.role = null;
    }
    let follow;
    if (p.follow) {
      const L = G.pax[p.follow.id];
      if (L && L.state === 'walk' && p.follow.until > G.t) follow = L.dir; else p.follow = null;
    }
    const env = {
      tile: (a, b) => tile(G, a, b), blocked: (a, b) => blocked(G, a, b, p),
      exitOpen: (a, b) => isExitOpen(G, a, b, p), follow, rnd: G.R
    };
    const d = chooseDir(G, p, x, y, p.dir, env);
    if (d < 0) { p.wait = 0.3; return; }
    p.dir = d; p.tx = x + DIRS[d][0]; p.ty = y + DIRS[d][1]; p.prog = 0;
  }

  function posOf(p) {
    if (p.state !== 'walk') return { x: p.cx, y: p.cy };
    return { x: p.cx + (p.tx - p.cx) * p.prog, y: p.cy + (p.ty - p.cy) * p.prog };
  }
  function turnBack(p) {
    const ox = p.cx, oy = p.cy;
    p.cx = p.tx; p.cy = p.ty; p.tx = ox; p.ty = oy; p.prog = 1 - p.prog; p.dir = (p.dir + 2) % 4;
  }

  function step(G, dtOverride) {
    if (G.ended) return;
    const dt = dtOverride || DT; // боту-калибровщику можно крупнее
    G.t += dt; G.tick++;
    const interval = G.spawnInt * RATE[G.rate];
    if (G.spawned < G.n && G.t >= G.nextSpawn) { spawn(G); G.nextSpawn = G.t + interval; }
    for (const k of G.ctrls) {
      const nx = k.fx + (k.dir === 1 ? 1 : -1) * G.ctrlSpeed * dt;
      const ahead = Math.round(k.fx) + (k.dir === 1 ? 1 : -1);
      const c = tile(G, ahead, k.y);
      const wall = '#onxSTEP='.indexOf(c) >= 0 || CONV[c] !== undefined || barrierAt(G, ahead, k.y);
      if (wall && ((k.dir === 1 && nx > Math.round(k.fx)) || (k.dir === 3 && nx < Math.round(k.fx)))) k.dir = k.dir === 1 ? 3 : 1;
      else k.fx = nx;
      k.x = k.fx;
    }
    for (const p of G.pax) {
      if (p.state !== 'walk') continue;
      if (p.play > 0) { p.play -= dt; if (p.play <= 0) { p.role = null; G.events.push({ type: 'musicEnd', p }); } continue; }
      if (p.pause > 0) { p.pause -= dt; continue; }
      if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) decide(G, p); continue; }
      if (p.boost > 0) p.boost -= dt;
      let sp = p.speed * (p.boost > 0 ? 1.5 : 1);
      if (p.role === 's') sp = Math.max(sp * 2, 3.0);
      const ct = tile(G, p.cx, p.cy);
      if (CONV[ct] !== undefined && CONV[ct] === p.dir) sp += CONV_SPEED;
      if (CONV[ct] !== undefined && (CONV[ct] + 2) % 4 === p.dir) sp = Math.max(0.35, sp - CONV_SPEED);
      const wk = G.wet[key(p.cx, p.cy)];
      if (wk && wk > G.t) sp *= 1.8;
      let move = sp * dt, guard = 0;
      while (move > 0 && p.state === 'walk' && p.wait <= 0 && guard++ < 4) {
        const same = p.tx === p.cx && p.ty === p.cy;
        if (!same && p.prog < 0.45 && p.prog + move >= 0.45 && blocked(G, p.tx, p.ty, p)) {
          move -= 0.45 - p.prog; p.prog = 0.45; turnBack(p); continue;
        }
        const need = 1 - p.prog;
        if (move < need) { p.prog += move; break; }
        move -= need;
        if (!same && blocked(G, p.tx, p.ty, p)) { p.tx = p.cx; p.ty = p.cy; p.prog = 1; p.dir = (p.dir + 2) % 4; decide(G, p); continue; }
        p.cx = p.tx; p.cy = p.ty; p.prog = 1;
        decide(G, p);
      }
    }
    for (const p of G.pax) {
      if (p.state !== 'walk') continue;
      const pp = posOf(p);
      if (p.role === 's' || p.role === 'k') {
        for (const q of G.pax) {
          if (q === p || q.state !== 'walk' || q.role || q.kind === 'phones') continue;
          const qp = posOf(q);
          if (Math.abs(qp.x - pp.x) + Math.abs(qp.y - pp.y) < 0.6) {
            if (!q.follow || q.follow.id !== p.id) G.events.push({ type: 'follow', q, leader: p });
            if (p.role === 's') { q.follow = { id: p.id, until: G.t + 3 }; q.boost = 3; }
            else q.follow = { id: p.id, until: G.t + 60 };
          }
        }
      }
      if (p.role === 'm' && p.play > 0) {
        for (const q of G.pax) {
          if (q === p || q.state !== 'walk' || q.kind === 'phones' || q.role) continue;
          const qp = posOf(q);
          if (Math.hypot(qp.x - pp.x, qp.y - pp.y) < 1.6) { if (q.pause <= 0) G.events.push({ type: 'listen', q }); q.pause = Math.max(q.pause, 0.2); }
        }
      }
      if (p.role === 'g') {
        for (const q of G.pax) {
          if (q === p || q.state !== 'walk' || q.annoyed) continue;
          const qp = posOf(q);
          if (Math.hypot(qp.x - pp.x, qp.y - pp.y) < 1.0) { q.annoyed = true; q.pause = 0.7; G.events.push({ type: 'annoy', q }); }
        }
      }
      if (!p.checked) for (const k of G.ctrls) {
        if (Math.abs(k.x - pp.x) < 0.55 && Math.abs(k.y - pp.y) < 0.55) { p.checked = true; p.pause = 1.5; G.events.push({ type: 'ticket', p }); }
      }
    }
    const walkers = G.pax.some(p => p.state === 'walk');
    if (G.spawned >= G.n && !walkers) { G.ended = true; G.endReason = 'done'; }
    if (G.t >= G.time && !G.ended) { G.ended = true; G.endReason = 'time'; }
  }

  function nearTile(p) { return p.prog < 0.5 ? [p.cx, p.cy] : [p.tx, p.ty]; }
  function placeable(G, x, y) {
    if (tile(G, x, y) !== '.') return false;
    return G.signs[key(x, y)] === undefined && !G.barriers[key(x, y)];
  }
  function canAssign(G, p, role) {
    if (!p || p.state !== 'walk' || (G.roles[role] || 0) <= 0 || role === 'e') return false;
    if (role === 'p' || role === 'b') { const [x, y] = nearTile(p); return placeable(G, x, y); }
    return !p.role && p.play <= 0;
  }
  function assign(G, p, role, dir) {
    if (!canAssign(G, p, role)) return false;
    G.roles[role]--; G.rolesUsed[role]++;
    G.log.push({ k: G.tick, a: 'as', id: p.id, r: role, d: dir });
    const [x, y] = nearTile(p);
    if (role === 'p') {
      if (dir == null) dir = p.dir;
      G.signs[key(x, y)] = dir; G.version++;
      if (x === p.cx && y === p.cy && !(p.tx === p.cx && p.ty === p.cy)) turnBack(p);
      p.follow = null;
      G.events.push({ type: 'sign', x, y, dir, p });
    } else if (role === 'b') {
      G.barriers[key(x, y)] = true; G.version++;
      if (x === p.tx && y === p.ty && !(p.tx === p.cx && p.ty === p.cy)) turnBack(p);
      G.events.push({ type: 'barrier', x, y, p });
    } else {
      p.role = role; p.follow = null;
      if (role === 'g') p.annoyed = true;
      if (role === 'm') { p.play = 6; G.events.push({ type: 'music', p }); }
      if (role === 'c') { p.mop = 6; G.wet[key(x, y)] = G.t + 9; G.version++; }
    }
    G.events.push({ type: 'assign', p, role });
    return true;
  }
  // повернуть уже стоящую табличку (бесплатно)
  function rotateSign(G, x, y) {
    const k = key(x, y);
    if (G.signs[k] === undefined) return false;
    G.signs[k] = (G.signs[k] + 1) % 4; G.version++;
    G.log.push({ k: G.tick, a: 'rot', x, y });
    G.events.push({ type: 'rotate', x, y, dir: G.signs[k] });
    return true;
  }
  // дежурная разворачивает эскалатор (весь связный пролёт)
  function escalatorAt(G, x, y) { return CONV[tile(G, x, y)] !== undefined; }
  function reverseEscalator(G, x, y) {
    if (!escalatorAt(G, x, y) || (G.roles.e || 0) <= 0) return false;
    const ch = tile(G, x, y);
    const st = [[x, y]], seen = {};
    while (st.length) {
      const [a, b] = st.pop();
      if (seen[key(a, b)] || tile(G, a, b) !== ch) continue;
      seen[key(a, b)] = 1;
      G.map[b][a] = CONV_REV[ch];
      for (const d of DIRS) st.push([a + d[0], b + d[1]]);
    }
    G.roles.e--; G.rolesUsed.e++; G.version++;
    G.log.push({ k: G.tick, a: 'esc', x, y });
    G.events.push({ type: 'escalator', x, y });
    G.events.push({ type: 'assign', role: 'e' });
    return true;
  }
  function setRate(G, r) {
    r = Math.max(0, Math.min(RATE.length - 1, r));
    if (r === G.rate) return false;
    G.rate = r; G.log.push({ k: G.tick, a: 'rate', v: r });
    // ближайший выход пересчитать
    G.nextSpawn = Math.min(G.nextSpawn, G.t + G.spawnInt * RATE[r]);
    return true;
  }
  // применить записанные действия текущего тика (для повтора)
  function applyLog(G, log, idx) {
    while (idx < log.length && log[idx].k <= G.tick) {
      const e = log[idx++];
      if (e.a === 'as') { const p = G.pax[e.id]; if (p) assign(G, p, e.r, e.d); }
      else if (e.a === 'rot') rotateSign(G, e.x, e.y);
      else if (e.a === 'esc') reverseEscalator(G, e.x, e.y);
      else if (e.a === 'rate') setRate(G, e.v);
    }
    return idx;
  }

  function result(G, need, good, comboGoal) {
    const s1 = G.saved >= need, s2 = s1 && G.saved >= good, s3 = s1 && G.maxCombo >= comboGoal;
    return { saved: G.saved, lost: G.lost, n: G.n, score: Math.round(G.score), maxCombo: G.maxCombo, win: s1, stars: (s1 ? 1 : 0) + (s2 ? 1 : 0) + (s3 ? 1 : 0), s2, s3, rolesUsed: G.rolesUsed, t: G.t, rares: G.rares.slice() };
  }
  function totalUsed(G) { return ROLES.reduce((s, k) => s + (G.rolesUsed[k] || 0), 0); }
  function secretOk(sec, G, res) {
    if (!sec || !res.win) return false;
    switch (sec.type) {
      case 'noLost': return G.lost === 0;
      case 'noRole': return (G.rolesUsed[sec.role] || 0) === 0;
      case 'maxRoles': return totalUsed(G) <= sec.k;
      case 'combo': return G.maxCombo >= sec.k;
      case 'fast': return G.t <= sec.k && G.endReason === 'done';
      case 'saved': return G.saved >= sec.k;
    }
    return false;
  }
  const RN = { p: 'Указателя', b: 'Стойки', s: 'Спринтера', g: 'Ворчуна', r: 'Ремонтника', k: 'Экскурсовода', m: 'Музыканта', c: 'Уборщицы', e: 'Дежурной' };
  function secretText(sec) {
    if (!sec) return '';
    switch (sec.type) {
      case 'noLost': return 'Никто не уехал обратно';
      case 'noRole': return 'Пройти без ' + RN[sec.role];
      case 'maxRoles': return 'Использовать не больше ' + sec.k + ' ' + (sec.k === 1 ? 'роли' : 'ролей');
      case 'combo': return 'Поток ×' + sec.k + ' подряд';
      case 'fast': return 'Закрыть станцию быстрее ' + sec.k + ' с';
      case 'saved': return 'Вывести ' + sec.k + ' пассажиров';
    }
    return '';
  }

  // Прогноз пути без побочных эффектов. extra: { sign: {x,y,dir} }
  function predict(G, p, maxSteps, extra) {
    maxSteps = maxSteps || 60;
    let x, y, dir = p.dir;
    if (p.state === 'walk') { x = p.tx; y = p.ty; } else { x = p.cx; y = p.cy; }
    const removed = {};
    let role = p.role;
    const tl = (a, b) => (removed[key(a, b)] ? '.' : tile(G, a, b));
    let saved;
    if (extra && extra.sign) { saved = G.signs[key(extra.sign.x, extra.sign.y)]; G.signs[key(extra.sign.x, extra.sign.y)] = extra.sign.dir; }
    const env = {
      tile: tl,
      blocked: (a, b) => blockedFor(G, a, b, role, p.transfer, tl),
      exitOpen: (a, b) => isExitOpen(G, a, b, p)
    };
    const ghost = { hand: p.hand, role, kind: p.kind === 'tourist' ? 'normal' : p.kind };
    const path = [[x, y]], seen = {};
    let fate = 'stuck', steps = maxSteps;
    for (let i = 0; i < maxSteps; i++) {
      const c = tl(x, y);
      if ((c === 'E' || c === 'P' || c === 'T') && isExitOpen(G, x, y, p)) { fate = 'exit'; steps = i; break; }
      if (c === '=') { fate = 'lost'; steps = i; break; }
      if (c === 'x' && role === 'g') removed[key(x, y)] = 1;
      if (c === 'S' && role === 'r') { removed[key(x, y)] = 1; role = null; ghost.role = null; }
      const k = x + ',' + y + ',' + dir;
      if (seen[k]) { fate = 'stuck'; steps = i; break; }
      seen[k] = 1;
      const nd = chooseDir(G, ghost, x, y, dir, env);
      if (nd < 0) { steps = i; break; }
      dir = nd; x += DIRS[nd][0]; y += DIRS[nd][1];
      path.push([x, y]);
    }
    if (extra && extra.sign) { if (saved === undefined) delete G.signs[key(extra.sign.x, extra.sign.y)]; else G.signs[key(extra.sign.x, extra.sign.y)] = saved; }
    return { fate, path, steps };
  }
  function previewSign(G, p, d) {
    const [x, y] = nearTile(p);
    const ghost = Object.assign({}, p, { state: 'stand', cx: x, cy: y, dir: d });
    return predict(G, ghost, 80, { sign: { x, y, dir: d } });
  }

  const API = {
    DT, createGame, step, assign, canAssign, nearTile, placeable, rotateSign, reverseEscalator, escalatorAt, setRate, applyLog,
    posOf, result, secretOk, secretText, comboMult, tile, gateOpen, gateForced, predict, previewSign,
    DIRS, CONV, ROLES, RATE, rng, key
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.Sim = API;
})(typeof window !== 'undefined' ? window : globalThis);
