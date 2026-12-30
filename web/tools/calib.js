// Бот-калибровщик: ищет хорошие решения позиционными стратегиями и выставляет цели на звёзды.
// node calib.js [levelId] [--rush]
const D = require('../src/levels.js');
const S = require('../src/sim.js');
const DT = 1 / 20;

function floorTiles(l) {
  const t = [];
  l.map.forEach((r, y) => r.split('').forEach((c, x) => { if ('.K'.includes(c)) t.push([x, y]); }));
  return t;
}

// actions: [{x,y,role,dir,after}] – роль получает первый идущий пассажир, оказавшийся в центре клетки x,y после after
function run(l, actions, mods, seed) {
  const G = S.createGame(l, { seed: seed || 7, mods });
  const pend = actions.map(a => Object.assign({ done: false }, a));
  let guard = 0;
  while (!G.ended && guard++ < 12000) {
    for (const a of pend) {
      if (a.done || G.t < a.after) continue;
      if (a.role === 'e') { S.reverseEscalator(G, a.x, a.y); a.done = true; continue; }
      for (const p of G.pax) {
        if (p.state !== 'walk' || p.role) continue;
        if (p.cx === a.x && p.cy === a.y && p.prog < 0.35 && p.prog > 0.05) {
          if (S.assign(G, p, a.role, a.dir)) { a.done = true; break; }
        }
      }
      if (!a.done && (G.roles[a.role] || 0) <= 0) a.done = true;
    }
    S.step(G, DT);
  }
  return G;
}

function score(G) { return G.saved * 1000 + G.maxCombo * 10 - G.t * 0.1; }

function randAction(l, tiles, R) {
  const roles = [];
  for (const k of ['p', 'b', 's', 'g', 'r', 'k', 'm', 'c', 'e']) for (let i = 0; i < (l.roles[k] || 0); i++) roles.push(k);
  const role = roles[Math.floor(R() * roles.length)];
  let pool = tiles;
  if (role === 'e') { pool = []; l.map.forEach((r, yy) => r.split('').forEach((c, xx) => { if ('^v<>'.includes(c)) pool.push([xx, yy]); })); if (!pool.length) pool = tiles; }
  const [x, y] = pool[Math.floor(R() * pool.length)];
  return { x, y, role, dir: Math.floor(R() * 4), after: R() < 0.7 ? 0 : R() * l.time * 0.5 };
}

function search(l, mods, iters, constraint, rs) {
  const R = S.rng(99 + l.id * 7 + (rs || 0) * 1013);
  const tiles = floorTiles(l);
  const total = ['p', 'b', 's', 'g', 'r', 'k', 'm', 'c', 'e'].reduce((s, k) => s + (l.roles[k] || 0), 0);
  let best = { acts: [], G: run(l, [], mods) };
  const ok = acts => !constraint || constraint(acts);
  for (let i = 0; i < iters; i++) {
    let acts;
    if (i < iters * 0.4 || R() < 0.15) {
      const k = 1 + Math.floor(R() * total);
      acts = []; for (let j = 0; j < k; j++) acts.push(randAction(l, tiles, R));
    } else {
      acts = best.acts.map(a => Object.assign({}, a));
      const m = 1 + Math.floor(R() * 2);
      for (let j = 0; j < m; j++) {
        const r = R();
        if (r < 0.25 && acts.length < total) acts.push(randAction(l, tiles, R));
        else if (r < 0.35 && acts.length > 1) acts.splice(Math.floor(R() * acts.length), 1);
        else if (acts.length) {
          const a = acts[Math.floor(R() * acts.length)];
          const q = R();
          if (q < 0.4) { const nb = tiles.filter(t => Math.abs(t[0] - a.x) + Math.abs(t[1] - a.y) <= 2); const t = nb[Math.floor(R() * nb.length)]; a.x = t[0]; a.y = t[1]; }
          else if (q < 0.65) a.dir = Math.floor(R() * 4);
          else if (q < 0.85) a.after = Math.max(0, a.after + (R() - 0.5) * 8);
          else Object.assign(a, randAction(l, tiles, R), { x: a.x, y: a.y });
        }
      }
    }
    if (!ok(acts)) continue;
    const G = run(l, acts, mods);
    if (score(G) > score(best.G)) best = { acts, G };
  }
  return best;
}

const SEEDS = [1, 2, 3, 4, 5, 6];
function multi(l, acts, mods) { return SEEDS.map(sd => run(l, acts, mods, sd)); }
function secondLow(arr) { const a = arr.slice().sort((x, y) => x - y); return a[1]; }

function calibrate(l, iters) {
  const bases = multi(l, [], {}).map(G => G.saved);
  const base = Math.round(bases.reduce((a, b) => a + b, 0) / bases.length);
  let best = null, runs = null, bv = -1;
  for (let r = 0; r < 4; r++) {
    const c = search(l, {}, iters, null, r);
    const cr = multi(l, c.acts, {});
    const v = secondLow(cr.map(G => G.saved));
    if (v > bv) { bv = v; best = c; runs = cr; }
    if (bv >= cr[0].n * 0.9 && r >= 1) break;
  }
  const n = runs[0].n;
  const b = secondLow(runs.map(G => G.saved));
  const bc = secondLow(runs.map(G => G.maxCombo));
  let need = Math.max(Math.min(base + 2, n), Math.floor(b * 0.72));
  need = Math.max(1, Math.min(need, b >= n ? n - 1 : b));
  let good = Math.max(need + 1, Math.round(b * 0.92));
  good = Math.min(good, n);
  const combo = Math.max(3, Math.floor(bc * 0.75));
  let rr = null, rb = -1;
  for (let r = 0; r < 3; r++) {
    const c = search(l, { rush: true }, Math.round(iters * 0.6), null, 10 + r);
    const cr = multi(l, c.acts, { rush: true });
    const v = secondLow(cr.map(G => G.saved));
    if (v > rb) { rb = v; rr = cr; }
    if (rb >= cr[0].n * 0.85) break;
  }
  const rushNeed = Math.max(2, Math.floor(rb * 0.7));
  // секретная цель: проверяем достижимость
  let sec = l.secret, secOk = false;
  if (sec) {
    let cons = null;
    if (sec.type === 'noRole') cons = acts => acts.every(a => a.role !== sec.role);
    if (sec.type === 'maxRoles') cons = acts => acts.length <= sec.k;
    const sb = cons ? search(l, {}, Math.round(iters * 0.7), cons) : best;
    const sr = multi(l, sb.acts, {});
    const hits = sr.filter(G => {
      const r = S.result(G, need, good, combo);
      return S.secretOk(sec, G, r);
    }).length;
    secOk = hits >= 2;
    if (!secOk) {
      // мягкая замена: поток
      sec = { type: 'combo', k: Math.max(4, Math.floor(bc * 0.85)) };
    }
  }
  return { id: l.id, name: l.name, n, base, best: b, bestCombo: bc, need, good, combo, rushN: rr[0].n, rushBest: rb, rushNeed, secret: sec, secOrig: secOk, bestActs: best.acts };
}

if (require.main === module) {
  // node calib.js [id | from-to]  — результаты сливаются с calib.json
  const arg = process.argv[2] || '';
  let from = 1, to = 1e9;
  if (/^\d+-\d+$/.test(arg)) [from, to] = arg.split('-').map(Number);
  else if (/^\d+$/.test(arg)) from = to = +arg;
  const iters = +(process.env.ITERS || 500);
  const fs = require('fs');
  let prev = [];
  try { prev = JSON.parse(fs.readFileSync(__dirname + '/calib.json')); } catch (e) { /* нет */ }
  const byId = {}; for (const c of prev) byId[c.id] = c;
  for (const l of D.LEVELS) {
    if (l.id < from || l.id > to) continue;
    const t0 = Date.now();
    const c = calibrate(l, iters);
    byId[c.id] = c;
    console.log(`${String(c.id).padStart(2)} ${c.name.padEnd(22)} base ${String(c.base).padStart(2)} best ${String(c.best).padStart(2)}/${c.n} need ${c.need} good ${c.good} combo ${c.combo}(${c.bestCombo}) rush ${c.rushBest}/${c.rushN}->${c.rushNeed} sec ${c.secOrig ? 'ok' : '->' + JSON.stringify(c.secret)}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  const out = Object.values(byId).filter(c => D.LEVELS.some(l => l.id === c.id)).sort((a, b) => a.id - b.id);
  fs.writeFileSync(__dirname + '/calib.json', JSON.stringify(out, null, 1));
  const gen = {};
  for (const c of out) gen[c.id] = { need: c.need, good: c.good, combo: c.combo, rushNeed: c.rushNeed, secret: c.secret,
    hint: c.bestActs.map(a => ({ x: a.x, y: a.y, role: a.role, dir: a.dir, after: Math.round(a.after) })) };
  fs.writeFileSync(__dirname + '/../src/calib.gen.js', '// Сгенерировано tools/calib.js\nwindow.CALIB = ' + JSON.stringify(gen) + ';\n');
}
module.exports = { run, search, calibrate };
