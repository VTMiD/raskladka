import { canvas, worldToSheet, DEFAULT_HINT } from './canvas-core.js';
import { draw } from './canvas/render.js';
import { state } from './state.js';
import { readParams } from './params.js';
import { setStatus } from './utils.js';
import { pushHistory } from './history.js';
import { polygonArea } from './geometry.js';

const REMNANT_MIN_SIDE = 20;
const SAME_REMNANT_TOL = 1;

// ═══════════════════════════════════════════════════════════════
// 1. УМНОЕ ПРОДЛЕНИЕ РЕЗОВ
//    Дотягиваем концы резов до краёв листа, если они "висят в воздухе".
// ═══════════════════════════════════════════════════════════════
function extendCutsToBounds(cuts, W, H) {
  if (!cuts || !cuts.length) return [];
  
  const pts = [];
  for (const c of cuts) {
    pts.push({ x: c.x1, y: c.y1 });
    pts.push({ x: c.x2, y: c.y2 });
  }
  
  function isConnected(p) {
    let cnt = 0;
    for (const q of pts) {
      if (Math.hypot(p.x - q.x, p.y - q.y) < 5.0) cnt++;
    }
    return cnt > 1;
  }
  
  return cuts.map(c => {
    let p1 = { x: c.x1, y: c.y1 };
    let p2 = { x: c.x2, y: c.y2 };
    
    if (!isConnected(p1)) {
      const dx = p1.x - p2.x;
      const dy = p1.y - p2.y;
      if (Math.abs(dx) > Math.abs(dy)) {
        p1.x = dx > 0 ? W : 0;
      } else {
        p1.y = dy > 0 ? H : 0; // Y↑: dy>0 значит p1 выше, дотягиваем до верха (H)
      }
    }
    
    if (!isConnected(p2)) {
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      if (Math.abs(dx) > Math.abs(dy)) {
        p2.x = dx > 0 ? W : 0;
      } else {
        p2.y = dy > 0 ? H : 0;
      }
    }
    
    return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
  });
}

// ═══════════════════════════════════════════════════════════════
// 2. РИСОВАНИЕ ЛИНИИ В СЕТКЕ (сетка Y↓, сверху вниз)
// ═══════════════════════════════════════════════════════════════
function markSegmentInGrid(occ, nx, ny, c) {
  let x0 = Math.round(c.x1);
  let y0 = Math.round(c.y1);
  let x1 = Math.round(c.x2);
  let y1 = Math.round(c.y2);

  let dx = Math.abs(x1 - x0);
  let dy = Math.abs(y1 - y0);
  let sx = (x0 < x1) ? 1 : -1;
  let sy = (y0 < y1) ? 1 : -1;
  let err = dx - dy;

  while (true) {
    if (x0 >= 0 && x0 < nx && y0 >= 0 && y0 < ny) {
      occ[y0 * nx + x0] = 1;
      // Утолщаем линию на 1 пиксель, чтобы Flood Fill не "просачивался" сквозь диагонали
      occ[y0 * nx + Math.min(nx - 1, Math.max(0, x0 + 1))] = 1;
      occ[Math.min(ny - 1, Math.max(0, y0 + 1)) * nx + x0] = 1;
    }
    if (x0 === x1 && y0 === y1) break;
    let e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
}

// ═══════════════════════════════════════════════════════════════
// 3. СГЛАЖИВАНИЕ КОНТУРА (Дуглас-Пекер)
// ═══════════════════════════════════════════════════════════════
function perpDistSq(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d2 = dx * dx + dy * dy;
  if (d2 === 0) return (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2;
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / d2;
  t = Math.max(0, Math.min(1, t));
  const projX = a[0] + t * dx;
  const projY = a[1] + t * dy;
  return (p[0] - projX) ** 2 + (p[1] - projY) ** 2;
}

function douglasPeucker(pts, epsilon) {
  if (pts.length < 3) return pts;
  let dmax = 0, index = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpDistSq(pts[i], pts[0], pts[end]);
    if (d > dmax) { index = i; dmax = d; }
  }
  if (dmax > epsilon * epsilon) {
    const rec1 = douglasPeucker(pts.slice(0, index + 1), epsilon);
    const rec2 = douglasPeucker(pts.slice(index), epsilon);
    return rec1.slice(0, -1).concat(rec2);
  }
  return [pts[0], pts[end]];
}

// ═══════════════════════════════════════════════════════════════
// 4. ТРАССИРОВКА КОНТУРА
// ═══════════════════════════════════════════════════════════════
function traceContours(region, nx, ny) {
  const edges = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (!region[j * nx + i]) continue;
      if (j === 0 || !region[(j - 1) * nx + i]) edges.push({ x1: i, y1: j, x2: i + 1, y2: j });
      if (j === ny - 1 || !region[(j + 1) * nx + i]) edges.push({ x1: i + 1, y1: j + 1, x2: i, y2: j + 1 });
      if (i === 0 || !region[j * nx + i - 1]) edges.push({ x1: i, y1: j + 1, x2: i, y2: j });
      if (i === nx - 1 || !region[j * nx + i + 1]) edges.push({ x1: i + 1, y1: j, x2: i + 1, y2: j + 1 });
    }
  }

  if (edges.length === 0) return [];

  const adj = new Map();
  for (const e of edges) {
    const k1 = `${e.x1},${e.y1}`;
    const k2 = `${e.x2},${e.y2}`;
    if (!adj.has(k1)) adj.set(k1, []);
    if (!adj.has(k2)) adj.set(k2, []);
    adj.get(k1).push(k2);
    adj.get(k2).push(k1);
  }

  const contours = [];
  const used = new Set();

  for (const e of edges) {
    const k1 = `${e.x1},${e.y1}`;
    const k2 = `${e.x2},${e.y2}`;
    if (used.has(k1 + '-' + k2) || used.has(k2 + '-' + k1)) continue;

    const contour = [[e.x1, e.y1], [e.x2, e.y2]];
    used.add(k1 + '-' + k2);
    used.add(k2 + '-' + k1);

    let cur = k2, prev = k1;

    while (true) {
      const neighbors = adj.get(cur) || [];
      let next = null;
      for (const n of neighbors) {
        if (n === prev) continue;
        if (used.has(cur + '-' + n) || used.has(n + '-' + cur)) continue;
        next = n;
        break;
      }
      if (!next) break;
      used.add(cur + '-' + next);
      used.add(next + '-' + cur);
      const [px, py] = next.split(',').map(Number);
      contour.push([px, py]);
      prev = cur;
      cur = next;
      if (cur === k1) break;
    }
    contours.push(contour);
  }
  return contours;
}

function polyBBox(poly) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) {
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

function findExistingRemnantAt(sheet, wx, wy) {
  if (!sheet.remnants) return null;
  for (const r of sheet.remnants) {
    const rr = r.rect;
    if (!rr) continue;
    if (wx >= rr.x1 && wx <= rr.x2 && wy >= rr.y1 && wy <= rr.y2) {
      return r;
    }
  }
  return null;
}

function isAlreadyMarked(sheet, rect, tol) {
  if (!sheet.remnants) return false;
  const t = tol || SAME_REMNANT_TOL;
  for (const r of sheet.remnants) {
    const rr = r.rect || r;
    if (Math.abs(rr.x1 - rect.x1) < t &&
        Math.abs(rr.y1 - rect.y1) < t &&
        Math.abs(rr.x2 - rect.x2) < t &&
        Math.abs(rr.y2 - rect.y2) < t) {
      return true;
    }
  }
  return false;
}

// ═══════════════════════════════════════════════════════════════
// 5. ПОИСК ОСТАТКА (Flood Fill с правильной инверсией Y)
// ═══════════════════════════════════════════════════════════════
function findRemnantPolygonAt(sheet, px, py, params) {
  const SW = params.sheetW, SH = params.sheetH;
  const step = 2; 
  
  const W = SW, H = SH; 
  if (W <= 0 || H <= 0) return { reason: 'notFound' };

  const nx = Math.max(1, Math.ceil(W / step));
  const ny = Math.max(1, Math.ceil(H / step));

  const occParts = new Uint8Array(nx * ny);
  const occCuts = new Uint8Array(nx * ny);

  // ── 1. Заносим детали (инверсия Y для сетки) ──
  for (const pl of sheet.placed) {
    const [x0, y0, x1, y1] = pl.bbox;
    const ci0 = Math.max(0, Math.floor((x0 + params.edge) / step));
    const ci1 = Math.min(nx - 1, Math.floor((x1 + params.edge) / step));
    
    // Мировая Y↑ → индекс сетки Y↓
    const cj0 = Math.max(0, ny - 1 - Math.floor((y1 + params.edge) / step));
    const cj1 = Math.min(ny - 1, ny - 1 - Math.floor((y0 + params.edge) / step));
    
    for (let cj = cj0; cj <= cj1; cj++) {
      for (let ci = ci0; ci <= ci1; ci++) {
        occParts[cj * nx + ci] = 1;
      }
    }
  }

  // ── 2. Жёсткая рамка вокруг листа ──
  for (let i = 0; i < nx; i++) {
    occCuts[i] = 1; 
    occCuts[(ny - 1) * nx + i] = 1; 
  }
  for (let j = 0; j < ny; j++) {
    occCuts[j * nx] = 1; 
    occCuts[j * nx + (nx - 1)] = 1; 
  }

  // ── 3. Заносим продлённые резы с ИНВЕРСИЕЙ Y ──
  const extendedCuts = extendCutsToBounds(sheet.cuts || [], W, H);
  for (const c of extendedCuts) {
    markSegmentInGrid(occCuts, nx, ny, {
      x1: c.x1 / step,
      y1: ny - 1 - (c.y1 / step), // ← ИНВЕРСИЯ
      x2: c.x2 / step,
      y2: ny - 1 - (c.y2 / step)  // ← ИНВЕРСИЯ
    });
  }

  if (px < 0 || py < 0 || px > SW || py > SH) return { reason: 'outside' };

  // ── 4. Клик (px, py) инвертируем для сетки ──
  let ci0 = Math.floor(px / step);
  let cj0 = ny - 1 - Math.floor(py / step); // ← ИНВЕРСИЯ

  if (ci0 < 0) ci0 = 0;
  if (ci0 >= nx) ci0 = nx - 1;
  if (cj0 < 0) cj0 = 0;
  if (cj0 >= ny) cj0 = ny - 1;

  if (occParts[cj0 * nx + ci0]) return { reason: 'onPart' };

  // Поиск seed, если кликнули в рез
  let seed = null;
  if (occCuts[cj0 * nx + ci0]) {
    outer: for (let r = 1; r <= 5; r++) {
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.abs(di) !== r && Math.abs(dj) !== r) continue;
          const ni = ci0 + di, nj = cj0 + dj;
          if (ni < 0 || ni >= nx || nj < 0 || nj >= ny) continue;
          const k = nj * nx + ni;
          if (!occParts[k] && !occCuts[k]) { seed = { ci: ni, cj: nj }; break outer; }
        }
      }
    }
    if (!seed) return { reason: 'nearCut' };
  } else {
    seed = { ci: ci0, cj: cj0 };
  }

  // ── 5. Flood Fill ──
  const occAll = new Uint8Array(nx * ny);
  for (let i = 0; i < nx * ny; i++) {
    if (occParts[i] || occCuts[i]) occAll[i] = 1;
  }

  const region = new Uint8Array(nx * ny);
  const stack = [[seed.ci, seed.cj]];
  let visitedCount = 0;
  while (stack.length) {
    const [ci, cj] = stack.pop();
    if (ci < 0 || ci >= nx || cj < 0 || cj >= ny) continue;
    const k = cj * nx + ci;
    if (occAll[k] || region[k]) continue;
    region[k] = 1;
    visitedCount++;
    stack.push([ci + 1, cj], [ci - 1, cj], [ci, cj + 1], [ci, cj - 1]);
  }

  if (visitedCount === 0) return { reason: 'notFound' };

  let hasParts = false;
  for (let i = 0; i < nx * ny; i++) {
    if (region[i] && occParts[i]) { hasParts = true; break; }
  }

  const contours = traceContours(region, nx, ny);
  if (!contours.length) return { reason: 'notFound' };

  let best = null, bestArea = 0;
  for (const cnt of contours) {
    const a = Math.abs(polygonArea(cnt));
    if (a > bestArea) { bestArea = a; best = cnt; }
  }
  if (!best) return { reason: 'notFound' };

  const simplified = douglasPeucker(best, 2.0);
  
  // ── 6. Возврат в мм с ОБРАТНОЙ ИНВЕРСИЕЙ Y ──
  const mmContour = simplified.map(([i, j]) => [i * step, (ny - 1 - j) * step]);

  const bb = polyBBox(mmContour);
  const area = Math.abs(polygonArea(mmContour));
  const w = bb[2] - bb[0], h = bb[3] - bb[1];
  const rect = { x1: bb[0], y1: bb[1], x2: bb[2], y2: bb[3] };

  return { polygon: mmContour, rect, w, h, area, hasParts, reason: 'ok' };
}

export function computeRemnantPreview(wx, wy) {
  const tgt = worldToSheet(wx, wy);
  if (!tgt) return null;
  const sheet = state.sheets[tgt.sheetIdx];
  if (!sheet) return null;
  const params = readParams();

  const found = findRemnantPolygonAt(sheet, tgt.x, tgt.y, params);
  if (!found || !found.rect) {
    return {
      sheetIdx: tgt.sheetIdx, rect: null, polygon: null,
      hasParts: false, tooSmall: true, alreadyMarked: false, valid: false,
      reason: found ? found.reason : 'notFound',
    };
  }

  const w = found.w, h = found.h;
  const tooSmall = w < REMNANT_MIN_SIDE || h < REMNANT_MIN_SIDE || found.area < REMNANT_MIN_SIDE * REMNANT_MIN_SIDE;
  const alreadyMarked = isAlreadyMarked(sheet, found.rect, SAME_REMNANT_TOL);
  const hasParts = found.hasParts;
  const valid = !tooSmall && !alreadyMarked && !hasParts;

  return {
    sheetIdx: tgt.sheetIdx, rect: found.rect, polygon: found.polygon,
    area: found.area, w, h, hasParts, tooSmall, alreadyMarked, valid, reason: 'ok',
  };
}

export function enterRemnantMode() {
  if (!state.sheets.length) { setStatus('Сначала выполните раскладку'); return; }
  state.cutMode = false;
  state.cutPoints = [];
  state.cutPreview = null;
  state.measureMode = false;
  state.measurePoints = [];
  state.measurePreview = null;
  state.groupSelectMode = false;
  state.groupSelectDrag = null;
  state.pendingEmptySelection = null;

  state.remnantMode = true;
  state.remnantPreview = null;
  state.selectedPart = null;
  state.selectedParts = [];
  canvas.style.cursor = 'crosshair';

  const btn = document.getElementById('btnMarkRemnant');
  if (btn) btn.classList.add('active');

  const hint = document.getElementById('canvasHint');
  if (hint) hint.textContent = '📦 Остаток: кликните ВНУТРЬ области. Esc — выход.';
  setStatus('Режим остатка: кликните в свободную область');
  draw();
}

export function exitRemnantMode() {
  state.remnantMode = false;
  state.remnantPreview = null;
  canvas.style.cursor = '';
  const btn = document.getElementById('btnMarkRemnant');
  if (btn) btn.classList.remove('active');
  const hint = document.getElementById('canvasHint');
  if (hint) hint.textContent = DEFAULT_HINT;
  setStatus('');
  draw();
}

export function updateRemnantPreview(wx, wy) {
  if (!state.remnantMode) return;
  const preview = computeRemnantPreview(wx, wy);
  state.remnantPreview = preview;
  draw();
}

export function handleRemnantClick(wx, wy) {
  const tgt = worldToSheet(wx, wy);
  if (!tgt) { setStatus('Кликните внутри листа'); return; }
  const sheet = state.sheets[tgt.sheetIdx];

  const existing = findExistingRemnantAt(sheet, tgt.x, tgt.y);
  if (existing) {
    setStatus('В этой области уже есть остаток. Нажмите «💾 Сохранить остаток», чтобы сохранить его в файл.');
    return;
  }

  const preview = computeRemnantPreview(wx, wy);
  if (!preview) { setStatus('Кликните внутри листа'); return; }

  if (!preview.rect) {
    if (preview.reason === 'onPart') {
      alert('Вы кликнули на деталь.\nКликните в свободное место рядом с деталью (но не на саму деталь).');
      setStatus('Кликните в свободное место (не на деталь)');
    } else if (preview.reason === 'nearCut') {
      alert('Слишком близко к линии реза.\nОтступите от реза на 1–2 см и попробуйте снова.');
      setStatus('Отступите от линии реза');
    } else if (preview.reason === 'outside') {
      alert('Клик был за пределами листа.\nКликните внутри листа.');
      setStatus('Кликните внутри листа');
    } else {
      alert('Не удалось определить остаток.\nУбедитесь, что резы образуют замкнутый контур или упираются в края листа.');
      setStatus('Кликните в свободную область');
    }
    return;
  }

  if (preview.alreadyMarked) { setStatus('Остаток в этой области уже отмечен'); return; }
  if (preview.tooSmall) {
    alert(`Остаток слишком мал.\nМинимальный размер: ${REMNANT_MIN_SIDE}×${REMNANT_MIN_SIDE} мм.\nВаш размер: ${Math.round(preview.w)}×${Math.round(preview.h)} мм.`);
    setStatus(`⚠ Остаток слишком мал (минимум ${REMNANT_MIN_SIDE}×${REMNANT_MIN_SIDE} мм)`);
    return;
  }
  if (preview.hasParts) {
    alert('Рез не образует полный барьер!\n\nОстаток захватывает область с деталями.\n\nПожалуйста, продлите рез до самого края листа или до другого реза, чтобы полностью отделить остаток.');
    setStatus('⚠ Рез не образует полный барьер: остаток захватывает область с деталями.');
    return;
  }

  if (!sheet.remnants) sheet.remnants = [];
  sheet.remnants.push({
    type: 'manual',
    _manual: true,
    polygon: preview.polygon ? preview.polygon.map(p => [p[0], p[1]]) : null,
    rect: { ...preview.rect },
    area: preview.area || 0,
    cut: { x1: preview.rect.x1, y1: preview.rect.y1, x2: preview.rect.x2, y2: preview.rect.y1 },
    w: preview.w,
    h: preview.h,
  });
  setStatus(`📦 Остаток добавлен: ${Math.round(preview.w)} × ${Math.round(preview.h)} мм (площадь ${(preview.area / 1e6).toFixed(3)} м²)`);
  state.remnantPreview = null;
  draw();
  pushHistory();
}

export function clearManualRemnants() {
  let n = 0;
  for (const sh of state.sheets) {
    if (!sh.remnants) continue;
    const before = sh.remnants.length;
    sh.remnants = sh.remnants.filter(r => !r._manual);
    n += before - sh.remnants.length;
  }
  if (!n) { setStatus('Ручных остатков нет'); return; }
  setStatus(`Удалено остатков: ${n}`);
  draw();
  pushHistory();
}