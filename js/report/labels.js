// js/report/labels.js
import { state } from '../state.js';
import { readParams } from '../params.js';
import { makeQrPngDataUri } from '../qr-barcode.js';
import { doPrint } from './report-print.js';
import { getCurrentProjectName } from '../project-io.js';
import { escapeHtml as esc } from '../utils.js';
import { t } from '../../i18n/i18n.js';

function pad2(n) { return String(n).padStart(2, '0'); }

function escapeXml(s){
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function paginateCards(cardsArray, perPage = 4) {
  let html = '';
  for (let i = 0; i < cardsArray.length; i += perPage) {
    const chunk = cardsArray.slice(i, i + perPage);
    html += `<div class="pdf-page">
      <div class="part-labels-grid">${chunk.join('')}</div>
    </div>`;
  }
  return html;
}

function buildPartSvg(part) {
  if (!part || !part.polygons || !part.polygons.length) return '';

  const W = part.width || 100;
  const H = part.height || 100;
  const pad = Math.max(W, H) * 0.05;
  const vbW = W + pad * 2;
  const vbH = H + pad * 2;

  const strokeWidth = Math.max(0.5, Math.min(2, Math.max(W, H) / 200));

  let pathStr = '';

  for (const ring of part.polygons) {
    if (ring.length < 2) continue;
    let d = '';
    for (let i = 0; i < ring.length; i++) {
      const x = ring[i][0] + pad;
      const y = (H - ring[i][1]) + pad;
      d += (i === 0 ? 'M' : 'L') + x.toFixed(2) + ',' + y.toFixed(2) + ' ';
    }
    d += 'Z ';
    pathStr += `<path d="${d}" fill="none" stroke="#1a1a1a" stroke-width="${strokeWidth.toFixed(2)}" stroke-linejoin="round" />`;
  }

  if (Array.isArray(part.dimLines)) {
    for (const dl of part.dimLines) {
      if (dl.type === 'line') {
        const x1 = (dl.x1 + pad).toFixed(2);
        const y1 = (H - dl.y1 + pad).toFixed(2);
        const x2 = (dl.x2 + pad).toFixed(2);
        const y2 = (H - dl.y2 + pad).toFixed(2);
        pathStr += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1a1a1a" stroke-width="${(strokeWidth*0.7).toFixed(2)}"/>`;
      } else if (dl.type === 'solid' && Array.isArray(dl.points) && dl.points.length >= 3) {
        const pts = dl.points.map(([x, y]) => `${(x + pad).toFixed(2)},${(H - y + pad).toFixed(2)}`).join(' ');
        pathStr += `<polygon points="${pts}" fill="#1a1a1a" stroke="none"/>`;
      }
    }
  }

  if (Array.isArray(part.annotations)) {
    for (const an of part.annotations) {
      if (!an.text) continue;
      const txt = String(an.text).trim();
      if (!txt) continue;

      const ax = (an.x + pad);
      const ay = (H - an.y + pad);
      const fh = Math.max(1.5, (an.height || 5) * 0.9);
      const rotDeg = Number(an.rotation || 0);
      const rot = -rotDeg;

      if (Math.abs(rot) > 0.5) {
        pathStr += `<text x="${ax.toFixed(2)}" y="${ay.toFixed(2)}" font-size="${fh.toFixed(2)}"
          font-family="Arial, sans-serif" fill="#1a1a1a" text-anchor="middle"
          transform="rotate(${rot.toFixed(2)} ${ax.toFixed(2)} ${ay.toFixed(2)})">${escapeXml(txt)}</text>`;
      } else {
        pathStr += `<text x="${ax.toFixed(2)}" y="${ay.toFixed(2)}" font-size="${fh.toFixed(2)}"
          font-family="Arial, sans-serif" fill="#1a1a1a" text-anchor="middle">${escapeXml(txt)}</text>`;
      }
    }
  }

  const cx = vbW / 2;
  const cy = vbH / 2;
  const textStr = `${Math.round(W)} × ${Math.round(H)}`;
  const fontSize = Math.max(10, Math.min(30, Math.max(W, H) / 8));
  const textW = textStr.length * fontSize * 0.6;

  pathStr += `<rect x="${cx - textW / 2}" y="${cy - fontSize * 0.7}" width="${textW}" height="${fontSize * 1.4}" fill="rgba(255,255,255,0.85)" rx="2" />`;
  pathStr += `<text x="${cx}" y="${cy + fontSize * 0.35}" font-family="Arial, sans-serif" font-size="${fontSize}" fill="#004a99" text-anchor="middle" font-weight="bold">${textStr}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" style="width:100%;height:100%;display:block;">${pathStr}</svg>`;
}

async function buildPartCell(part, qty, dateStr) {
  let shift = '';
  try { shift = localStorage.getItem('raskladka.shift.v1') || t('ui.shiftPlaceholder'); } catch(_){}

  let jobName = t('labels.defaultJob');
  if (state.jobs && state.activeJobId) {
    const job = state.jobs.find(j => j.id === state.activeJobId);
    if (job) jobName = job.name;
  }

  const params = readParams();
  const qrData = `PART:${part.name}`;
  const qrPng = makeQrPngDataUri(qrData, { cellSize: 14, margin: 2 });
  const svgDrawing = buildPartSvg(part);

  const qrHtml = qrPng
    ? `<img src="${qrPng}" style="width:70mm;height:70mm;object-fit:contain;display:block;margin:0 auto;">`
    : '';

  return `<div class="part-label-card">
    <div class="part-label-header">
      <div class="part-label-title">${t('labels.partTitle')}</div>
      <div class="part-label-name">${esc(part.name)}</div>
      <div class="part-label-top-info">
        <span>${t('labels.dims')}: <b>${Math.round(part.width)}×${Math.round(part.height)}</b></span>
        <span>${t('labels.thickness')}: <b>${params.thickness} ${t('units.mm')}</b></span>
        <span>${t('labels.qty')}: <b>${qty} ${t('report.unitPcs')}</b></span>
      </div>
      <div class="part-label-sub-info">
        <span>${esc(jobName)}</span>
        <span>${esc(shift)}</span>
        <span>${esc(dateStr)}</span>
      </div>
    </div>
    <div class="part-label-drawing">${svgDrawing}</div>
    <div class="part-label-qr-big">${qrHtml}</div>
  </div>`;
}

async function buildRemnantCell(r, dateStr) {
  const qrData = `R${Math.round(r.w)}X${Math.round(r.h)}`;
  const qrPng = makeQrPngDataUri(qrData, { cellSize: 12, margin: 2 });
  let shift = '';
  try { shift = localStorage.getItem('raskladka.shift.v1') || t('ui.shiftPlaceholder'); } catch(_){}

  const qrHtml = qrPng
    ? `<img src="${qrPng}" style="width:70mm;height:70mm;object-fit:contain;display:block;margin:0 auto;">`
    : '';

  return `<div class="part-label-card">
    <div class="part-label-header">
      <div class="part-label-title">${t('labels.remnantTitle')}</div>
      <div class="part-label-name">${t('labels.remnantName')}</div>
      <div class="part-label-top-info">
        <span>${t('labels.dims')}: <b>${Math.round(r.w)}×${Math.round(r.h)}</b></span>
        <span>${t('labels.area')}: <b>${((r.w * r.h) / 1e6).toFixed(3)} ${t('report.unitM2')}</b></span>
        <span>${esc(shift)}</span>
      </div>
    </div>
    <div class="part-label-qr-big" style="flex:1; align-items:center;">${qrHtml}</div>
  </div>`;
}

async function buildSheetCell(item, dateStr) {
  const qrData = `SHEET:${item.W}x${item.H}x${item.T}`;
  const qrPng = makeQrPngDataUri(qrData, { cellSize: 12, margin: 2 });
  let shift = '';
  try { shift = localStorage.getItem('raskladka.shift.v1') || t('ui.shiftPlaceholder'); } catch(_){}

  const qrHtml = qrPng
   ? `<img src="${qrPng}" style="width:70mm;height:70mm;object-fit:contain;display:block;margin:0 auto;">`
    : '';

  return `<div class="part-label-card">
    <div class="part-label-header">
      <div class="part-label-title">${t('labels.sheetTitle', { num: item.num, total: item.total })}</div>
      <div class="part-label-name">${t('labels.sheetName')}</div>
      <div class="part-label-top-info">
        <span>${t('labels.dims')}: <b>${item.W}×${item.H}×${item.T}</b></span>
        <span>${t('labels.partsCount')}: <b>${item.placed} ${t('report.unitPcs')}</b></span>
        <span>${esc(shift)}</span>
      </div>
    </div>
    <div class="part-label-qr-big" style="flex:1; align-items:center;">${qrHtml}</div>
  </div>`;
}

export async function buildLabelsHtml() {
  if (!state.parts.length) return `<p style="text-align:center;padding:40px;font-size:16px;color:#999">${t('labels.noParts')}</p>`;

  const now = new Date();
  const dateStr = `${pad2(now.getDate())}.${pad2(now.getMonth() + 1)}.${pad2(now.getFullYear())}`;

  let projectName = t('labels.noProject');
  try {
    const pName = getCurrentProjectName();
    if (pName) projectName = pName.replace(/\.dxfnest\.json$/i, '');
  } catch(e){}

  const cards = await Promise.all(state.parts.map(part => buildPartCell(part, part.qty, dateStr)));
  const pagesHtml = paginateCards(cards, 4);

  const totalQty = state.parts.reduce((s, p) => s + p.qty, 0);

  return `<div class="labels-print-wrap">
    <div class="labels-header">
      <h1>${t('labels.headerParts')}</h1>
      <div class="labels-meta">
        <span>${t('labels.project')}: <b>${esc(projectName)}</b></span>
        <span>${t('report.date')}: ${esc(dateStr)}</span>
        <span>${t('labels.typesCount', { n: state.parts.length, qty: totalQty })}</span>
      </div>
    </div>
    ${pagesHtml}
    <div class="labels-footer">${t('labels.footer')}</div>
  </div>`;
}

export async function printLabels() {
  if (!state.parts.length) { alert(t('labels.alertAddParts')); return; }
  doPrint(await buildLabelsHtml(), 'portrait');
}

export async function buildRemnantLabelsHtml() {
  const remnants = [];
  for (const sh of state.sheets) {
    if (!sh.remnants) continue;
    for (const r of sh.remnants) {
      if (r.w >= 20 && r.h >= 20) remnants.push(r);
    }
  }

  if (!remnants.length) return `<p style="text-align:center;padding:40px;font-size:16px;color:#999">${t('labels.noRemnants')}</p>`;

  const now = new Date();
  const dateStr = `${pad2(now.getDate())}.${pad2(now.getMonth() + 1)}.${pad2(now.getFullYear())}`;
  let projectName = t('labels.noProject');
  try {
    const pName = getCurrentProjectName();
    if (pName) projectName = pName.replace(/\.dxfnest\.json$/i, '');
  } catch(e){}

  const cards = await Promise.all(remnants.map(r => buildRemnantCell(r, dateStr)));
  const pagesHtml = paginateCards(cards, 4);

  return `<div class="labels-print-wrap">
    <div class="labels-header">
      <h1>${t('labels.headerRemnants')}</h1>
      <div class="labels-meta">
        <span>${t('labels.project')}: <b>${esc(projectName)}</b></span>
        <span>${t('report.date')}: ${esc(dateStr)}</span>
        <span>${t('labels.total')}: ${remnants.length}</span>
      </div>
    </div>
    ${pagesHtml}
    <div class="labels-footer">${t('labels.footer')}</div>
  </div>`;
}

export async function buildSheetLabelsHtml() {
  if (!state.sheets.length) return `<p style="text-align:center;padding:40px;font-size:16px;color:#999">${t('labels.noSheets')}</p>`;

  const params = readParams();
  const now = new Date();
  const dateStr = `${pad2(now.getDate())}.${pad2(now.getMonth() + 1)}.${pad2(now.getFullYear())}`;
  let projectName = t('labels.noProject');
  try {
    const pName = getCurrentProjectName();
    if (pName) projectName = pName.replace(/\.dxfnest\.json$/i, '');
  } catch(e){}

  const sheets = state.sheets.map((sh, si) => {
    const W = Math.round(params.sheetW);
    const H = Math.round(params.sheetH);
    const T = params.thickness;
    return { num: si + 1, total: state.sheets.length, placed: sh.placed.length, W, H, T };
  });

  const cards = await Promise.all(sheets.map(item => buildSheetCell(item, dateStr)));
  const pagesHtml = paginateCards(cards, 4);

  return `<div class="labels-print-wrap">
    <div class="labels-header">
      <h1>${t('labels.headerSheets')}</h1>
      <div class="labels-meta">
        <span>${t('labels.project')}: <b>${esc(projectName)}</b></span>
        <span>${t('report.date')}: ${esc(dateStr)}</span>
      </div>
    </div>
    ${pagesHtml}
    <div class="labels-footer">${t('labels.footer')}</div>
  </div>`;
}

export function buildTestLabelsHtml() {
  const testData = { kind: 'test', msg: 'Camera test successful' };
  const qrPng = makeQrPngDataUri(JSON.stringify(testData), { cellSize: 14, margin: 2 });
  const now = new Date();
  const dateStr = `${pad2(now.getDate())}.${pad2(now.getMonth() + 1)}.${pad2(now.getFullYear())}`;

  const qrHtml = qrPng
    ? `<img src="${qrPng}" style="width:70mm;height:70mm;object-fit:contain;display:block;margin:0 auto;">`
    : '';

  return `<div class="test-labels-wrap">
    <div class="test-labels-header">
      <h1>${t('labels.testTitle')}</h1>
      <div class="test-labels-meta">${t('report.date')}: ${esc(dateStr)}</div>
    </div>
    <div class="test-labels-page pdf-page">
      <div class="test-label">
        <div class="test-label-name">${t('labels.testName')}</div>
        <div class="test-label-qr">${qrHtml}</div>
        <div class="test-label-info">${t('labels.testHint')}</div>
        <div class="test-label-date">${esc(dateStr)}</div>
      </div>
    </div>
  </div>`;
}