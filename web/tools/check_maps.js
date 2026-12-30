// Проверка карт: в столбцах путей только пути и стены, эскалаторы не упираются в стену, выходы доступны.
// node web/tools/check_maps.js
const D = require('../src/levels.js');
const CONV = { '^': [0, -1], '>': [1, 0], 'v': [0, 1], '<': [-1, 0] };
let bad = 0;
for (const l of D.LEVELS) {
  const m = l.map, H = m.length, W = m[0].length, t = (x, y) => (m[y] && m[y][x]) || '#';
  const err = s => { bad++; console.log(`${l.id} ${l.name}: ${s}`); };
  if (H !== 13 || m.some(r => r.length !== 9)) err('размер не 9×13');
  const railCols = [...Array(W).keys()].filter(x => m.some(r => r[x] === '='));
  for (const x of railCols) for (let y = 0; y < H; y++) { const c = t(x, y); if (c !== '=' && c !== '#') err(`«${c}» в столбце путей (${x},${y})`); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = t(x, y);
    if (CONV[c] && '#oSnx='.includes(t(x + CONV[c][0], y + CONV[c][1]))) err(`эскалатор (${x},${y}) упирается в стену`);
    if ((c === 'E' || c === 'T') && ![[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => '.^v<>ETDK'.includes(t(x + a, y + b)))) err(`выход (${x},${y}) недоступен`);
  }
}
console.log(bad ? `проблем: ${bad}` : 'все карты в порядке');
process.exit(bad ? 1 : 0);
