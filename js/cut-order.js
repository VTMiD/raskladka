// js/cut-order.js
import { state } from './state.js';

const START_CORNER_KEY = 'raskladka.cutStartCorner.v1';

function getSheetDims() {
  const w = parseFloat(document.getElementById('inW')?.value) || 0;
  const h = parseFloat(document.getElementById('inH')?.value) || 0;
  return { sheetW: w, sheetH: h };
}

function getStartCorner() {
  try {
    const v = localStorage.getItem(START_CORNER_KEY);
    if (v === 'bottomLeft' || v === 'topLeft' || v === 'bottomRight' || v === 'topRight') return v;
  } catch (_) {}
  return 'bottomLeft';
}

function centroidOf(pl) {
  const w = pl.bbox[2] - pl.bbox[0];
  const h = pl.bbox[3] - pl.bbox[1];
  return { cx: pl.x + w / 2, cy: pl.y + h / 2 };
}

// Сортировка по углу старта: первая — самая «угловая» деталь.
// При равенстве — по второй оси (B: всегда самая левая-нижняя / верхняя-левая и т.д.).
function sortByCorner(items, corner) {
  const cmp = {
    bottomLeft:  (a, b) => (a.cy - b.cy) || (a.cx - b.cx),
    topLeft:     (a, b) => (b.cy - a.cy) || (a.cx - b.cx),
    bottomRight: (a, b) => (a.cy - b.cy) || (b.cx - a.cx),
    topRight:    (a, b) => (b.cy - a.cy) || (b.cx - a.cx),
  }[corner] || ((a, b) => (a.cy - b.cy) || (a.cx - b.cx));
  return items.slice().sort(cmp);
}

// Змейка: ряды по rowKey (с адаптивным допуском), внутри ряда — по colKey, ряды чередуются.
// Направление рядов и внутри ряда зависит от rowKey и corner:
//   rowKey === 'cy' (snakeLong, ряды по Y):
//     rows: bottom* → снизу вверх, top* → сверху вниз
//     внутри: *Left → слева направо, *Right → справа налево
//   rowKey === 'cx' (snakeShort, ряды по X):
//     rows (столбцы): *Left → слева направо, *Right → справа налево
//     внутри: bottom* → снизу вверх, top* → сверху вниз
function snakeByRows(items, rowKey, colKey, rowTol, corner) {
  const sorted = items.slice().sort((a, b) => a[rowKey] - b[rowKey]);

  const rows = [];
  let cur = [];
  let last = null;
  for (const it of sorted) {
    if (last === null || Math.abs(it[rowKey] - last) <= rowTol) {
      cur.push(it);
      last = it[rowKey];
    } else {
      rows.push(cur);
      cur = [it];
      last = it[rowKey];
    }
  }
  if (cur.length) rows.push(cur);

  const isLong = (rowKey === 'cy');
  const isTop = (corner === 'topLeft' || corner === 'topRight');
  const isRight = (corner === 'bottomRight' || corner === 'topRight');

  // Направление обхода рядов
  let reverseRows;
  if (isLong) {
    // ряды по Y: bottom* → снизу вверх (не переворачиваем), top* → сверху вниз (переворачиваем)
    reverseRows = isTop;
  } else {
    // ряды по X (столбцы): *Left → слева направо (не переворачиваем), *Right → справа налево (переворачиваем)
    reverseRows = isRight;
  }
  if (reverseRows) rows.reverse();

  // Направление внутри ряда
  let insideForward;
  if (isLong) {
    // внутри ряда по X: *Left → слева направо, *Right → справа налево
    insideForward = !isRight;
  } else {
    // внутри столбца по Y: bottom* → снизу вверх, top* → сверху вниз
    insideForward = !isTop;
  }

  const out = [];
  rows.forEach((row, ri) => {
    row.sort((a, b) => a[colKey] - b[colKey]);
    const forward = (ri % 2 === 0) ? insideForward : !insideForward;
    if (!forward) row.reverse();
    out.push(...row);
  });
  return out;
}

// Строго по primaryKey (без допуска), внутри — по secondaryKey.
// Старт — с выбранного угла: первая деталь — «угловая».
function linearByAxis(items, primaryKey, secondaryKey, corner) {
  const primaryDesc = (
    (primaryKey === 'cy' && (corner === 'topLeft' || corner === 'topRight')) ||
    (primaryKey === 'cx' && (corner === 'bottomRight' || corner === 'topRight'))
  );
  const secondaryDesc = (
    (secondaryKey === 'cx' && (corner === 'bottomRight' || corner === 'topRight')) ||
    (secondaryKey === 'cy' && (corner === 'topLeft' || corner === 'topRight'))
  );

  return items.slice().sort((a, b) => {
    const d = a[primaryKey] - b[primaryKey];
    if (Math.abs(d) > 1e-3) return primaryDesc ? -d : d;
    const d2 = a[secondaryKey] - b[secondaryKey];
    return secondaryDesc ? -d2 : d2;
  });
}

// TSP-ближайший сосед, старт с выбранного угла.
function tspOrder(items, corner) {
  const startItem = sortByCorner(items, corner)[0];
  const startIdx = items.indexOf(startItem);

  const sorted = [];
  const used = new Set();
  let current = items[startIdx];
  used.add(startIdx);
  sorted.push(current);

  while (sorted.length < items.length) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < items.length; i++) {
      if (used.has(i)) continue;
      const d = Math.hypot(items[i].cx - current.cx, items[i].cy - current.cy);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }
    if (bestIdx === -1) break;
    current = items[bestIdx];
    used.add(bestIdx);
    sorted.push(current);
  }
  return sorted;
}

export function assignCutOrder(sheet) {
  if (!sheet || !sheet.placed || sheet.placed.length === 0) return;

  let strategy = 'snakeLong';
  try {
    strategy = localStorage.getItem('raskladka.cutOrderStrategy.v1') || 'snakeLong';
  } catch (_) {}
  if (strategy === 'snake') strategy = 'snakeLong';

  const corner = getStartCorner();
  const parts = sheet.placed.slice();
  const { sheetW, sheetH } = getSheetDims();

  const items = parts.map((pl, idx) => {
    const { cx, cy } = centroidOf(pl);
    return { pl, idx, cx, cy };
  });

  let ordered;
  switch (strategy) {
    case 'snakeLong': {
      const tol = Math.max(50, sheetH / 8);
      ordered = (sheetW >= sheetH)
        ? snakeByRows(items, 'cy', 'cx', tol, corner)
        : snakeByRows(items, 'cx', 'cy', tol, corner);
      break;
    }

    case 'snakeShort': {
      const tol = Math.max(50, sheetW / 8);
      ordered = (sheetW >= sheetH)
        ? snakeByRows(items, 'cx', 'cy', tol, corner)
        : snakeByRows(items, 'cy', 'cx', tol, corner);
      break;
    }

    case 'width':
      ordered = linearByAxis(items, 'cx', 'cy', corner);
      break;

    case 'height':
      ordered = linearByAxis(items, 'cy', 'cx', corner);
      break;

    case 'tsp':
    default:
      ordered = tspOrder(items, corner);
      break;
  }

  ordered.forEach((it, i) => {
    it.pl._cutOrder = i + 1;
    it.pl._manualCutOrder = false;
  });
}

export function assignCutOrderAllSheets() {
  for (const sh of state.sheets) {
    assignCutOrder(sh);
  }
}