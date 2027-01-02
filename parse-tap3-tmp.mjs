import { readFileSync } from 'fs';
const src = readFileSync('D:/_Раскладка_Проект/Листы/Rs1 PR02 L1500x1250x3 Dt21_tap.txt', 'utf8');

const lines = src.split(/\r?\n/);
let cx = 0, cy = 0;
let curOrder = -1;
const buckets = new Map();
for (const line of lines) {
  const m = line.match(/CONTOUR-START:(\d+):(\d+)/);
  if (m) { curOrder = parseInt(m[2], 10); if (!buckets.has(curOrder)) buckets.set(curOrder, []); continue; }
  const isRapid = /G0?0(\s|$)/.test(line);
  const xm = line.match(/X(-?\d+\.?\d*)/);
  const ym = line.match(/Y(-?\d+\.?\d*)/);
  if (xm) cx = parseFloat(xm[1]);
  if (ym) cy = parseFloat(ym[1]);
  if ((xm || ym) && curOrder > 0 && !isRapid) buckets.get(curOrder).push([cx, cy]);
}

// имена деталей по прежней карте центров (bbox-centers из предыдущего парсинга)
const NAME = [
  ['108', 141, 187], ['102', 393, 149], ['327', 584, 186], ['101', 728, 100], ['109', 772, 261],
  ['114', 125, 563], ['332', 537, 483], ['329', 340, 663], ['105', 577, 714], ['104', 839, 648],
  ['106', 871, 756], ['100', 968, 856], ['107', 712, 923], ['108b', 120, 953], ['344', 556, 956],
  ['340', 355, 963], ['110', 808, 1146], ['345', 555, 1160], ['111', 203, 1179], ['339', 85, 1193],
  ['112', 305, 1205],
];
function nameAt(x, y) {
  let best = '?', bd = 1e9;
  for (const [n, px, py] of NAME) {
    const d = Math.hypot(px - x, py - y);
    if (d < bd) { bd = d; best = n; }
  }
  return `${best}(${bd.toFixed(0)})`;
}

for (const [order, pts] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
  if (!pts.length || order <= 0) continue;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [x, y] of pts) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  console.log(`#${order} bbox=(${minX},${minY})-(${maxX},${maxY}) центр=(${((minX + maxX) / 2).toFixed(0)},${((minY + maxY) / 2).toFixed(0)}) ~ ${nameAt((minX + maxX) / 2, (minY + maxY) / 2)}`);
}