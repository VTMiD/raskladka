// js/cut-order.js
import { state } from './state.js';

const START_CORNER_KEY = 'raskladka.cutStartCorner.v1';

// Отладка: включить в консоли localStorage.setItem('raskladka.debugCutOrder.v1','true')
function debugLog(...args) {
  try {
    if (localStorage.getItem('raskladka.debugCutOrder.v1') === 'true') {
      console.log('[cut-order]', ...args);
    }
  } catch (_) {}
}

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

// Мин. расстояние между резами для TSP (аналог «Minimise thermal distortion» в SheetCam).
// Если ближайшая деталь ближе этого значения — берётся следующая по близости.
const TSP_MIN_DIST_KEY = 'raskladka.tspMinDist.v1';

function getTspMinDist() {
  try {
    const v = parseFloat(localStorage.getItem(TSP_MIN_DIST_KEY));
    if (!isNaN(v) && v >= 0) return v;
  } catch (_) {}
  return 100;
}

// Приводит угол старта к допустимому для стратегии.
// height (Снизу вверх по Y) и width (Слева направо по X) — только левый край
// (bottomLeft / topLeft); правые углы заменяются на левые с той же стороны.
function normalizeStartCorner(strategy, corner) {
  if (strategy === 'height' || strategy === 'width') {
    if (corner === 'bottomRight') return 'bottomLeft';
    if (corner === 'topRight') return 'topLeft';
  }
  return corner;
}

function centroidOf(pl) {
  const w = pl.bbox[2] - pl.bbox[0];
  const h = pl.bbox[3] - pl.bbox[1];
  return { cx: pl.x + w / 2, cy: pl.y + h / 2 };
}

// Точка угла листа для выбранного угла старта.
function cornerPoint(corner, sheetW, sheetH) {
  switch (corner) {
    case 'bottomRight': return { x: sheetW, y: 0 };
    case 'topLeft':     return { x: 0, y: sheetH };
    case 'topRight':    return { x: sheetW, y: sheetH };
    default:            return { x: 0, y: 0 };
  }
}

// Сортировка по «угловости»: первая — деталь, БЛИЖАЙШАЯ к углу листа
// (по расстоянию до точки угла), а не просто самая нижняя/верхняя.
// При равенстве расстояния — по второй оси.
function sortByCorner(items, corner, sheetW = 0, sheetH = 0) {
  const p = cornerPoint(corner, sheetW, sheetH);
  const d = (a) => Math.hypot(a.cx - p.x, a.cy - p.y);
  return items.slice().sort((a, b) => (d(a) - d(b)) || (a.cy - b.cy) || (a.cx - b.cx));
}

// Змейка: ряды по rowKey (допуск считается от ЯКОРЯ ряда — первого элемента,
// иначе цепкий допуск «схлопывает» все ряды в один), внутри ряда — по colKey.
// Классическая змейка: старт с выбранного угла, направление рядов чередуется
// (1-й ряд — «вперёд», 2-й — «назад», …): минимум холостых переездов.
// alternate=false — без чередования (все ряды в одну сторону): стратегии
// width/height («слева направо» / «снизу вверх»).
// Corner задаёт стартовый угол и порядок рядов:
//   rowKey === 'cy' (snakeLong, змейка вдоль длины листа):
//     top* → ряды сверху вниз, иначе снизу вверх;
//     *Left → 1-й ряд слева направо, *Right → справа налево (далее чередование)
//   rowKey === 'cx' (snakeShort, змейка вдоль ширины листа):
//     *Right → столбцы справа налево, иначе слева направо;
//     bottom* → 1-й столбец снизу вверх, top* → сверху вниз (далее чередование)
function snakeByRows(items, rowKey, colKey, rowTol, corner, alternate = true) {
  const sorted = items.slice().sort((a, b) => a[rowKey] - b[rowKey]);

  const rows = [];
  let cur = [];
  let anchor = 0;
  for (const it of sorted) {
    if (cur.length === 0) {
      cur.push(it);
      anchor = it[rowKey];
    } else if (Math.abs(it[rowKey] - anchor) <= rowTol) {
      cur.push(it);
    } else {
      rows.push(cur);
      cur = [it];
      anchor = it[rowKey];
    }
  }
  if (cur.length) rows.push(cur);

  const isLong = (rowKey === 'cy');
  const isTop = (corner === 'topLeft' || corner === 'topRight');
  const isRight = (corner === 'bottomRight' || corner === 'topRight');

  // Порядок рядов (ряды по Y) или столбцов (ряды по X)
  if (isLong ? isTop : isRight) rows.reverse();

  // Направление 1-го ряда: «вперёд» = слева направо (ряды по Y)
  // или снизу вверх (столбцы). Далее — чередование (змейка).
  const insideForward = isLong ? !isRight : !isTop;

  const out = [];
  rows.forEach((row, ri) => {
    row.sort((a, b) => a[colKey] - b[colKey]);
    const forward = alternate ? ((ri % 2 === 0) ? insideForward : !insideForward) : insideForward;
    if (!forward) row.reverse();
    out.push(...row);
  });
  return out;
}

// TSP-ближайший сосед, старт с выбранного угла.
// minDist > 0: пропускать слишком близкие детали (размазывание тепла);
// если все оставшиеся ближе minDist — берётся всё равно ближайшая.
function tspOrder(items, corner, minDist = 0, sheetW = 0, sheetH = 0) {
  const startItem = sortByCorner(items, corner, sheetW, sheetH)[0];
  const startIdx = items.indexOf(startItem);

  const sorted = [];
  const used = new Set();
  let current = items[startIdx];
  used.add(startIdx);
  sorted.push(current);

  while (sorted.length < items.length) {
    let bestIdx = -1;          // ближайшая с dist >= minDist
    let bestDist = Infinity;
    let fallbackIdx = -1;      // ближайшая вообще (если все ближе minDist)
    let fallbackDist = Infinity;
    for (let i = 0; i < items.length; i++) {
      if (used.has(i)) continue;
      const d = Math.hypot(items[i].cx - current.cx, items[i].cy - current.cy);
      if (d < fallbackDist) { fallbackDist = d; fallbackIdx = i; }
      if (minDist > 0 && d < minDist) continue;
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }
    if (bestIdx === -1) bestIdx = fallbackIdx;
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

  const rawCorner = getStartCorner();
  const corner = normalizeStartCorner(strategy, rawCorner);
  const tspMinDist = getTspMinDist();

  const parts = sheet.placed.slice();
  const { sheetW, sheetH } = getSheetDims();

  const items = parts.map((pl, idx) => {
    const { cx, cy } = centroidOf(pl);
    return { pl, idx, cx, cy };
  });

  // Детали с ручным номером реза (_manualCutOrder) сохраняют свой номер;
  // автоматический пересчёт выполняется только для остальных.
  const isManual = it => !!(it.pl._manualCutOrder && it.pl._cutOrder);
  const manualItems = items.filter(isManual);
  const autoItems = items.filter(it => !isManual(it));
  const takenNums = new Set(manualItems.map(it => it.pl._cutOrder));

  let ordered = [];
  if (autoItems.length > 0) {
    switch (strategy) {
      case 'snakeLong': {
        const tol = Math.max(50, sheetH / 8);
        ordered = (sheetW >= sheetH)
          ? snakeByRows(autoItems, 'cy', 'cx', tol, corner)
          : snakeByRows(autoItems, 'cx', 'cy', tol, corner);
        break;
      }

      case 'snakeShort': {
        const tol = Math.max(50, sheetW / 8);
        ordered = (sheetW >= sheetH)
          ? snakeByRows(autoItems, 'cx', 'cy', tol, corner)
          : snakeByRows(autoItems, 'cy', 'cx', tol, corner);
        break;
      }

      case 'width':
        // «Слева направо (по X)»: ряды по Y снизу вверх (или сверху вниз,
        // по углу старта); внутри ряда — строго слева направо, без чередования.
        ordered = snakeByRows(autoItems, 'cy', 'cx', Math.max(50, sheetH / 8), corner, false);
        break;

      case 'height':
        // «Снизу вверх (по Y)»: столбцы по X слева направо (или справа налево,
        // по углу старта); внутри столбца — строго снизу вверх, без чередования.
        ordered = snakeByRows(autoItems, 'cx', 'cy', Math.max(50, sheetW / 8), corner, false);
        break;

      case 'tsp':
      default:
        ordered = tspOrder(autoItems, corner, tspMinDist, sheetW, sheetH);
        break;
    }
  }

  debugLog(
    `assignCutOrder: sheets=${state.sheets.length}, ` +
    `strategy=${strategy}, corner=${corner} (raw=${rawCorner}), parts=${parts.length}, ` +
    `tspMinDist=${tspMinDist}, manual=${manualItems.length}, ` +
    `first=${ordered[0] ? `cx=${ordered[0].cx.toFixed(1)},cy=${ordered[0].cy.toFixed(1)}` : '—'}`
  );

  // Автоматические детали получают свободные номера по порядку стратегии,
  // пропуская номера, занятые ручными. Ручные номера не трогаем.
  let num = 1;
  for (const it of ordered) {
    while (takenNums.has(num)) num++;
    takenNums.add(num);
    it.pl._cutOrder = num;
    it.pl._manualCutOrder = false;
    num++;
  }
}

export function assignCutOrderAllSheets() {
  for (const sh of state.sheets) {
    assignCutOrder(sh);
  }
}
