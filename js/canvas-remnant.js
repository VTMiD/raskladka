import { canvas, worldToSheet, DEFAULT_HINT } from './canvas-core.js';
import { draw } from './canvas/render.js';
import { state } from './state.js';
import { readParams } from './params.js';
import { setStatus } from './utils.js';
import { pushHistory } from './history.js';
import { polygonArea } from './geometry.js';

const REMNANT_MIN_SIDE = 20;
const SAME_REMNANT_TOL = 1;

function findExistingRemnantAt(sheet, wx, wy) {
  if (!sheet.remnants) return null;
  for (const r of sheet.remnants) {
    const rr = r.rect;
    if (!rr) continue;
    if (wx >= rr.x1 && wx <= rr.x2 && wy >= rr.y1 && wy <= rr.y2) return r;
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
        Math.abs(rr.y2 - rect.y2) < t) return true;
  }
  return false;
}

function findRemnantPolygonAt(sheet, px, py, params) {
  const SW = params.sheetW, SH = params.sheetH;
  if (px < 0 || py < 0 || px > SW || py > SH) return { reason: 'outside' };

  const cuts = sheet.cuts || [];
  let left = 0, right = SW, bottom = 0, top = SH;

  for (const c of cuts) {
    if (Math.abs(c.x1 - c.x2) < 2) {
      const cutX = c.x1;
      const cutYmin = Math.min(c.y1, c.y2);
      const cutYmax = Math.max(c.y1, c.y2);
      if (py >= cutYmin && py <= cutYmax) {
        if (cutX <= px && cutX > left) left = cutX;
        if (cutX >= px && cutX < right) right = cutX;
      }
    }
    if (Math.abs(c.y1 - c.y2) < 2) {
      const cutY = c.y1;
      const cutXmin = Math.min(c.x1, c.x2);
      const cutXmax = Math.max(c.x1, c.x2);
      if (px >= cutXmin && px <= cutXmax) {
        if (cutY <= py && cutY > bottom) bottom = cutY;
        if (cutY >= py && cutY < top) top = cutY;
      }
    }
  }

  for (const pl of sheet.placed) {
    const [x0, y0, x1, y1] = pl.bbox;
    const dx0 = x0 + params.edge, dy0 = y0 + params.edge;
    const dx1 = x1 + params.edge, dy1 = y1 + params.edge;
    if (px >= dx0 && px <= dx1 && py >= dy0 && py <= dy1) return { reason: 'onPart' };
  }

  const w = right - left;
  const h = top - bottom;
  if (w <= 0 || h <= 0) return { reason: 'notFound' };

  const polygon = [[left, bottom], [right, bottom], [right, top], [left, top]];
  const rect = { x1: left, y1: bottom, x2: right, y2: top };

  return { polygon, rect, w, h, area: w * h, hasParts: false, reason: 'ok' };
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
  const valid = !tooSmall && !alreadyMarked && !found.hasParts;

  return {
    sheetIdx: tgt.sheetIdx, rect: found.rect, polygon: found.polygon,
    area: found.area, w, h, hasParts: found.hasParts,
    tooSmall, alreadyMarked, valid, reason: 'ok',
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
    setStatus('В этой области уже есть остаток. Нажмите «💾 Сохранить остаток»');
    return;
  }

  const preview = computeRemnantPreview(wx, wy);
  if (!preview) { setStatus('Кликните внутри листа'); return; }

  if (!preview.rect) {
    if (preview.reason === 'onPart') alert('Вы кликнули на деталь. Кликните в свободное место.');
    else if (preview.reason === 'outside') alert('Клик за пределами листа.');
    else alert('Не удалось определить остаток.');
    return;
  }

  if (preview.alreadyMarked) { setStatus('Остаток в этой области уже отмечен'); return; }
  if (preview.tooSmall) {
    alert(`Остаток слишком мал. Минимум: ${REMNANT_MIN_SIDE}×${REMNANT_MIN_SIDE} мм.`);
    return;
  }

  if (!sheet.remnants) sheet.remnants = [];
  sheet.remnants.push({
    type: 'manual',
    _manual: true,
    _saved: false,
    polygon: preview.polygon ? preview.polygon.map(p => [p[0], p[1]]) : null,
    rect: { ...preview.rect },
    area: preview.area || 0,
    w: preview.w,
    h: preview.h,
  });
  setStatus(`📦 Остаток добавлен: ${Math.round(preview.w)} × ${Math.round(preview.h)} мм`);
  state.remnantPreview = null;
  draw();
  pushHistory();
}

// ═══ Сохранение остатка на диск (DXF + JSON-паспорт + опционально QR) ═══
export async function saveRemnantToDisk(sheetIdx, remnantIdx) {
  const sheet = state.sheets[sheetIdx];
  if (!sheet || !sheet.remnants || !sheet.remnants[remnantIdx]) {
    setStatus('Остаток не найден');
    return false;
  }
  const r = sheet.remnants[remnantIdx];
  if (!r.rect) { setStatus('У остатка нет габаритов'); return false; }

  const params = readParams();
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  const dateStr = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const w = Math.round(r.w);
  const h = Math.round(r.h);
  const t = params.thickness;
  const baseName = `Ostatok_${w}x${h}x${t}_${dateStr}`;

  // ═══ Читаем запомненное значение галочки (по умолчанию — false) ═══
  const savedQr = localStorage.getItem('raskladka.saveRemnantQr') === 'true';

  const result = await new Promise(resolve => {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.innerHTML = `
      <div class="modal-window" style="width:480px">
        <div class="modal-header" style="background:#eaf9ec;border-bottom-color:#9ed5a4;color:#1a6a25">
          <span>📦 Сохранить остаток в DXF</span>
          <button class="close-btn" id="rsClose" style="color:#1a6a25">✕</button>
        </div>
        <div class="modal-body">
          <div style="padding:8px 10px;background:#f0f9ec;border:1px solid #9ed5a4;border-radius:4px;margin-bottom:10px;font-size:12px">
            <b>Куда сохранится:</b><br>
            <span style="font-family:monospace">D:\\_Раскладка_Проект\\Остаток</span>
          </div>
          <div class="hint" style="margin-bottom:6px">Имя файла (без расширения .dxf)</div>
          <input id="rsName" type="text" value="${baseName}"
                 style="width:100%;padding:8px 10px;border:1px solid #bbb;border-radius:4px;font-size:15px;font-family:monospace;box-sizing:border-box" autocomplete="off">
          <div style="margin-top:10px; padding:8px 10px; background:#f9f9f9; border:1px solid #ddd; border-radius:4px;">
            <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:13px;">
              <input type="checkbox" id="rsSaveQr" ${savedQr ? 'checked' : ''} style="cursor:pointer;">
              💾 Сохранить QR-код (в Остаток\\Q-KOD)
            </label>
          </div>
          <div style="margin-top:6px;font-size:11px;color:#666">
            Будут сохранены: <b>${baseName}.dxf</b> + <b>${baseName}.json</b>
          </div>
        </div>
        <div class="modal-footer">
          <button id="rsOk" class="primary" style="background:#2a9a3c;border-color:#1a6a25">💾 Сохранить остаток</button>
          <button id="rsCancel">Отмена</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    const inp = modal.querySelector('#rsName');
    const qrCheck = modal.querySelector('#rsSaveQr');
    inp.focus(); inp.select();

    const close = (val) => { modal.remove(); resolve(val); };
    modal.querySelector('#rsClose').onclick = () => close(null);
    modal.querySelector('#rsCancel').onclick = () => close(null);
    modal.querySelector('#rsOk').onclick = () => {
      const v = (inp.value || '').trim().replace(/\.(dxf|json)$/i, '');
      if (!v) { inp.focus(); return; }
      const saveQr = qrCheck ? !!qrCheck.checked : false;
      try { localStorage.setItem('raskladka.saveRemnantQr', String(saveQr)); } catch (_) {}
      close({ fileName: v, saveQr });
    };
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); modal.querySelector('#rsOk').click(); }
      if (e.key === 'Escape') { e.preventDefault(); close(null); }
    });
  });

  if (!result) return false;

  const { fileName, saveQr } = result;

  const poly = r.polygon && r.polygon.length >= 3
    ? r.polygon
    : [[r.rect.x1, r.rect.y1], [r.rect.x2, r.rect.y1], [r.rect.x2, r.rect.y2], [r.rect.x1, r.rect.y2]];

  const dxf = buildDxfPolyline(poly, { layer: 'REMNANT' });

  const json = {
    id: fileName,
    thickness: params.thickness,
    material: params.material || 'steel',
    width: r.w,
    height: r.h,
    area: r.area || (r.w * r.h),
    polygon: poly,
    sourceSheet: sheetIdx + 1,
    createdAt: new Date().toISOString(),
    used: false,
  };

  setStatus('Сохранение остатка...');
  try {
    const res = await fetch('/api/save-remnant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName, dxfContent: dxf, jsonContent: json }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Ошибка сервера');

    // ═══ QR-код (если галка стоит) ═══
    let qrSaved = false;
    if (saveQr) {
      try {
        const { makeQrSvg } = await import('./qr-barcode.js');
        const qrSvg = makeQrSvg(`REMNANT:${fileName}`, { cellSize: 10, margin: 4 });
        const qrRes = await fetch('/api/save-file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: 'remnants',
            subfolder: 'Q-KOD',
            fileName: fileName + '.svg',
            content: qrSvg,
          }),
        });
        const qrData = await qrRes.json();
        if (qrData.ok) qrSaved = true;
      } catch (e) {
        console.warn('[remnant] QR save failed:', e);
      }
    }

    r._saved = true;
    r._fileName = fileName;

    setStatus(`✅ Остаток сохранён: ${fileName}.dxf + .json` + (qrSaved ? ' + QR' : ''));
    alert(
      `✅ Остаток сохранён!\n\n` +
      `${fileName}.dxf\n` +
      `${fileName}.json\n` +
      (qrSaved ? `${fileName}.svg (QR → Остаток\\Q-KOD)\n` : '') +
      `\nПапка: ${data.path || 'Остаток'}`
    );
    draw();
    return true;
  } catch (e) {
    console.error(e);
    alert('Ошибка сохранения остатка: ' + e.message);
    setStatus('Ошибка сохранения остатка');
    return false;
  }
}

// ═══ Генератор DXF (LWPOLYLINE) ═══
function buildDxfPolyline(points, opts = {}) {
  const layer = opts.layer || '0';
  const lines = [];

  lines.push('0'); lines.push('SECTION');
  lines.push('2'); lines.push('HEADER');
  lines.push('9'); lines.push('$ACADVER');
  lines.push('1'); lines.push('AC1015');
  lines.push('0'); lines.push('ENDSEC');

  lines.push('0'); lines.push('SECTION');
  lines.push('2'); lines.push('ENTITIES');

  lines.push('0'); lines.push('LWPOLYLINE');
  lines.push('8'); lines.push(layer);
  lines.push('90'); lines.push(String(points.length));
  lines.push('70'); lines.push('1');
  for (const [x, y] of points) {
    lines.push('10'); lines.push(String(x));
    lines.push('20'); lines.push(String(y));
  }

  lines.push('0'); lines.push('ENDSEC');
  lines.push('0'); lines.push('EOF');

  return lines.join('\n');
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