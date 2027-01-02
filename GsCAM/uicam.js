// GsCAM/uicam.js
import { $, setStatus, todayIso, sanitizeFileName, attachTranslitOnBlur, attachLiveTranslit, isServerAvailable, downloadBlob } from '../js/utils.js';
import { state } from '../js/state.js';
import { readParams } from '../js/params.js';
import { listPosts, getPost, DEFAULT_POST_ID } from './posts/index.js';
import { sheetToGcode } from './sheet-to-gcode.js';
import { openSimulation } from './simulation.js';
import { openShipmentModal } from './shipment.js';
import { downloadPlayerHtmlForSheet } from './export-player.js';
import { getCurrentProjectName } from '../js/project-io.js';
import { t } from '../i18n/i18n.js';

const CUT_CW_KEY = 'raskladka.cutCw.v1';
const CUT_ORDER_KEY = 'raskladka.cutOrderStrategy.v1';
const CUT_START_CORNER_KEY = 'raskladka.cutStartCorner.v1';
const TSP_MIN_DIST_KEY = 'raskladka.tspMinDist.v1';

function readCutCw() {
  try { return localStorage.getItem(CUT_CW_KEY) !== 'false'; }
  catch (_) { return true; }
}

function writeCutCw(val) {
  try { localStorage.setItem(CUT_CW_KEY, val ? 'true' : 'false'); } catch (_) {}
}

function readCutOrderStrategy() {
  let s = 'snakeLong';
  try {
    s = localStorage.getItem(CUT_ORDER_KEY) || 'snakeLong';
    if (s === 'snake') s = 'snakeLong';
  } catch (_) {}
  return s;
}

function writeCutOrderStrategy(val) {
  try { localStorage.setItem(CUT_ORDER_KEY, val); } catch (_) {}
}

function readCutStartCorner() {
  try {
    const v = localStorage.getItem(CUT_START_CORNER_KEY);
    if (v === 'bottomLeft' || v === 'topLeft' || v === 'bottomRight' || v === 'topRight') return v;
  } catch (_) {}
  return 'bottomLeft';
}

function writeCutStartCorner(val) {
  try { localStorage.setItem(CUT_START_CORNER_KEY, val); } catch (_) {}
}

function readTspMinDist() {
  try {
    const v = parseFloat(localStorage.getItem(TSP_MIN_DIST_KEY));
    if (!isNaN(v) && v >= 0) return v;
  } catch (_) {}
  return 100;
}

function writeTspMinDist(val) {
  try { localStorage.setItem(TSP_MIN_DIST_KEY, String(val)); } catch (_) {}
}

export function bindGsCamUI() {
  injectStyles();

  const btn = createButton();
  const fresh = btn.cloneNode(true);
  btn.parentNode.replaceChild(fresh, btn);
  fresh.addEventListener('click', openModal);

  const shipBtn = createShipmentButton();
  const shipFresh = shipBtn.cloneNode(true);
  shipBtn.parentNode.replaceChild(shipFresh, shipBtn);
  shipFresh.addEventListener('click', openShipmentModal);
}

function createButton() {
  let btn = document.getElementById('btnExportGcode');
  if (btn) return btn;
  btn = document.createElement('button');
  btn.id = 'btnExportGcode';
  btn.textContent = t('btn.gcode');
  btn.title = t('btn.gcodeTitle');
  const ref = document.getElementById('btnExportMenu');
  if (ref && ref.parentNode) ref.parentNode.insertBefore(btn, ref.nextSibling);
  else document.body.appendChild(btn);
  return btn;
}

function createShipmentButton() {
  let btn = document.getElementById('btnShipment');
  if (btn) return btn;
  btn = document.createElement('button');
  btn.id = 'btnShipment';
  btn.textContent = t('btn.shipment');
  btn.title = t('btn.shipmentTitle');
  const ref = document.getElementById('btnExportGcode');
  if (ref && ref.parentNode) ref.parentNode.insertBefore(btn, ref.nextSibling);
  else document.body.appendChild(btn);
  return btn;
}

function injectStyles() {
  if (document.getElementById('gscam-styles')) return;
  const s = document.createElement('style');
  s.id = 'gscam-styles';
  s.textContent = `
    .gscam-modal { width: 580px; }
    .gscam-modal .row label { flex: 0 0 200px; }
    .gscam-modal .row input,
    .gscam-modal .row select { flex: 1; width: auto; }
    .gscam-hint { font-size: 11px; color: #888; margin-top: 8px; line-height: 1.5; }
    .gscam-preview { background: #1e1e1e; color: #d4d4d4; font: 11px monospace;
      padding: 8px 10px; border-radius: 4px; max-height: 200px; overflow: auto;
      white-space: pre; margin-top: 8px; }
    .gscam-preview-header { display: flex; justify-content: space-between;
      align-items: center; margin-top: 10px; font-size: 12px; color: #333; gap: 8px; }
    .gscam-preview-header button { padding: 2px 8px; font-size: 11px; }
    .gscam-btn-sim { background: #0066cc !important; color: #fff !important; border-color: #0050a0 !important; }
    .gscam-btn-sim:hover { background: #0050a0 !important; }
    .gscam-warn { font-size: 11px; color: #a05a00; padding: 4px 8px; background: #fff8e1;
      border: 1px solid #f0d9a8; border-radius: 4px; margin-top: 4px; }
    .gscam-stat { font-size: 11px; color: #555; padding: 4px 8px; background:#f5f5f5; border-radius:3px; margin-top:6px }
    .gscam-feed-box { display: flex; align-items: center; justify-content: space-between;
      background: #eaf4ff; border: 1px solid #c9e0f5; border-radius: 6px;
      padding: 8px 12px; margin: 8px 0; }
    .gscam-feed-box label { font-weight: bold; color: #004a99; flex: none; }
    .gscam-feed-box input { width: 100px; font-weight: bold; color: #004a99; padding: 4px 8px; }
    .gscam-checkbox-row { display: flex; flex-wrap: wrap; gap: 14px; margin: 12px 0;
      padding: 8px 12px; background: #f9f9f9; border-radius: 6px; border: 1px solid #eee; }
    .gscam-checkbox-row label { display: flex; align-items: center; gap: 4px; font-weight: normal;
      font-size: 12px; color: #333; cursor: pointer; flex: none; }
    .gscam-filename-row { display: flex; gap: 6px; align-items: stretch; }
    .gscam-filename-row input { flex: 1; }
    .gscam-filename-row button { padding: 4px 12px; font-size: 12px; white-space: nowrap; }
    .gscam-filename-preview { font-size: 11px; color: #0066cc; margin-top: 4px;
      font-family: monospace; padding: 4px 8px; background: #f0f8ff; border-radius: 3px; }
    .gscam-bridge-block { margin-top: 10px; background: #f0f9ec; border: 1px solid #9ed5a4;
      border-radius: 6px; padding: 8px 12px; transition: border-color .2s; }
    .gscam-bridge-block.off { border-color: #ddd; background: #fafafa; }
    .gscam-bridge-header { display: flex; align-items: center; gap: 10px; }
    .gscam-bridge-title { font-weight: bold; color: #1a6a25; flex: none; }
    .gscam-bridge-mini { font-size: 12px; color: #1a6a25; opacity: 0.9; flex: 1;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .gscam-bridge-block.off .gscam-bridge-mini { color: #888; opacity: 0.6; }
    .gscam-bridge-enable-wrap { display: flex; align-items: center; gap: 6px;
      cursor: pointer; user-select: none; font-size: 12px; color: #1a6a25; font-weight: 600; }
    .gscam-bridge-block.off .gscam-bridge-enable-wrap { color: #888; }
    .gscam-bridge-enable-wrap input[type="checkbox"] {
      width: 18px; height: 18px; cursor: pointer; accent-color: #2a9a3c; }
    .gscam-bridge-toggle { background: transparent; border: 1px solid transparent;
      color: #1a6a25; font-size: 13px; line-height: 1;
      padding: 2px 6px; border-radius: 3px; cursor: pointer; min-width: 24px; }
    .gscam-bridge-toggle:hover { background: #e6f7e9; border-color: #9ed5a4; }
    .gscam-bridge-params { display: none; margin-top: 8px; padding-top: 8px; border-top: 1px dashed #9ed5a4; }
    .gscam-bridge-params.active { display: block; }
    .gscam-bridge-params .row { margin: 6px 0; }
    .gscam-bridge-params .row label { color: #1a6a25; font-weight: 600; font-size: 12px; }
    .gscam-bridge-params .row input { border-color: #9ed5a4; color: #1a6a25; font-weight: 600; }
    .gscam-bridge-hint { font-size: 11px; color: #2a6a30; margin-top: 6px;
      padding: 6px 8px; background: #e6f7e9; border-radius: 4px; line-height: 1.4; }
  `;
  document.head.appendChild(s);
}

function suggestGcodeBase(sheetIdx, thickness) {
  let rsNum = '01';
  if (state.jobs && state.jobs.length) {
    const activeJob = state.jobs.find(j => j.id === state.activeJobId);
    if (activeJob && activeJob.name) {
      const match = activeJob.name.match(/\d+/);
      if (match) rsNum = match[0];
    }
  }

  let prNum = '01';
  try {
    const projName = getCurrentProjectName() || '';
    if (projName) {
      const m = projName.match(/^PR(\d+)/i);
      if (m) prNum = String(m[1]).padStart(2, '0');
    }
  } catch (_) {}

  const params = readParams();
  const sheetDim = `L${Math.round(params.sheetW)}x${Math.round(params.sheetH)}x${params.thickness}`;

  let dtCount = 0;
  if (state.sheets && state.sheets[sheetIdx]) {
    dtCount = state.sheets[sheetIdx].placed.length;
  }
  const dtStr = `Dt${dtCount}`;

  return `Rs${rsNum} PR${prNum} ${sheetDim} ${dtStr}`;
}

function askGcodeOptions() {
  return new Promise(resolve => {
    if (!state.sheets.length) { alert(t('alert.nestFirst')); resolve(null); return; }

    const params = readParams();
    const posts = listPosts();
    const defaultPost = getPost(DEFAULT_POST_ID);
    const totalSheets = state.sheets.length;

    const defaultFeed = defaultPost.getCutFeed
      ? defaultPost.getCutFeed(params.thickness)
      : (defaultPost.defaults?.cutFeed || 1500);

    const suggestedBase = suggestGcodeBase(0, params.thickness);

    let totalContours = 0;
    for (const sh of state.sheets) {
      for (const pl of sh.placed) {
        if (pl && Array.isArray(pl.polygons)) totalContours += pl.polygons.length;
      }
    }

    const savedCutOrderStrategy = readCutOrderStrategy();
    const savedCutStartCorner = readCutStartCorner();
    const savedCutCw = readCutCw();
    const savedTspMinDist = readTspMinDist();

    let savedBridgesEnabled = false;
    let savedBridgeLength = 4;
    let savedBridgeCount = 2;
    try {
      savedBridgesEnabled = localStorage.getItem('raskladka.bridgesEnabled.v1') === 'true';
      const len = localStorage.getItem('raskladka.bridgeLength.v1');
      if (len && !isNaN(parseFloat(len))) savedBridgeLength = parseFloat(len);
      const cnt = localStorage.getItem('raskladka.bridgeCount.v1');
      if (cnt && !isNaN(parseInt(cnt, 10))) savedBridgeCount = parseInt(cnt, 10);
    } catch (_) {}

    let savedCommonLine = false;
    try {
      savedCommonLine = localStorage.getItem('raskladka.commonLine.v1') === 'true';
    } catch (_) {}

    let savedSlowPierceHoles = false;
    let savedSlowPiercePercent = 40;
    try {
      savedSlowPierceHoles = localStorage.getItem('raskladka.slowPierceHoles.v1') === 'true';
      const p = localStorage.getItem('raskladka.slowPiercePercent.v1');
      if (p && !isNaN(parseFloat(p))) savedSlowPiercePercent = parseFloat(p);
    } catch (_) {}

    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.innerHTML = `
      <div class="modal-window gscam-modal">
        <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
          <span>${t('gcode.title')}</span>
          <button class="close-btn" data-role="close" style="color:#004a99">✕</button>
        </div>
        <div class="modal-body">
          <div class="row">
            <label>${t('gcode.postprocessor')}</label>
            <select data-role="post">
              ${posts.map(p => `<option value="${p.id}" ${p.id === DEFAULT_POST_ID ? 'selected' : ''}>${p.name}</option>`).join('')}
            </select>
          </div>
          <div class="row">
            <label>${t('gcode.thicknessFromStock')}</label>
            <input data-role="thickness" type="number" value="${params.thickness}" readonly style="background:#f0f0f0">
          </div>
          <div class="row">
            <label>${t('gcode.kerf')}</label>
            <input data-role="kerf" type="number" value="${params.kerf}" step="0.1" min="0">
          </div>
          <div class="row">
            <label>${t('gcode.leadInRadius')}</label>
            <input data-role="leadInRadius" type="number" value="1.28" step="0.1" min="0.1">
          </div>

          <div class="gscam-feed-box">
            <label>${t('gcode.cutFeed')}</label>
            <input data-role="cutFeed" type="number" value="${defaultFeed}" step="10" min="10">
          </div>
          <div class="gscam-hint" data-role="feed-hint" style="margin-top:-4px; margin-bottom:10px; color:#004a99; font-weight:500;">
            ${t('gcode.feedHint', { thickness: params.thickness, feed: defaultFeed })}
          </div>

          <div class="gscam-checkbox-row">
            <label><input type="checkbox" data-role="cutCw" ${savedCutCw ? 'checked' : ''}> ${t('gcode.cutCw')}</label>
            <label><input type="checkbox" data-role="partByPart" checked> ${t('gcode.partByPart')}</label>
            <label><input type="checkbox" data-role="useArcs"> Arc-fitting</label>

            <label title="${t('gcode.commonLineTitle')}" style="display:flex; align-items:center; gap:4px;">
              <input type="checkbox" data-role="commonLine" ${savedCommonLine ? 'checked' : ''}> ${t('gcode.commonLine')}
            </label>

            <label title="${t('gcode.slowPierceTitle')}" style="display:flex; align-items:center; gap:4px;">
              <input type="checkbox" data-role="slowPierceHoles" ${savedSlowPierceHoles ? 'checked' : ''}> ${t('gcode.slowPierce')}
              <input type="number" data-role="slowPiercePercent" value="${savedSlowPiercePercent}" step="5" min="5" max="100" style="width:45px; padding:1px 3px; font-size:11px; margin-left:4px; border:1px solid #ccc; border-radius:3px;"> %
            </label>
            <label title="${t('gcode.tspMinDist')}. ${t('gcode.tspMinDistHint')}" style="display:flex; align-items:center; gap:4px; color:#8a2a00; font-weight:bold; white-space:nowrap;">
              ${t('gcode.tspMinDistShort')}
              <input type="number" data-role="tspMinDist" value="${savedTspMinDist}" step="10" min="0" style="width:60px; padding:1px 3px; font-size:11px; border:1px solid #d5a49e; border-radius:3px;">
            </label>
          </div>

          <div class="row" style="margin-top:10px">
            <label style="color:#8a2a00; font-weight:bold;">${t('gcode.cutOrderTitle')}</label>
            <select data-role="cutOrderStrategy" style="flex:1; padding:4px; border:1px solid #d5a49e; border-radius:4px; color:#8a2a00; font-weight:bold;">
              <option value="height"     ${savedCutOrderStrategy === 'height'     ? 'selected' : ''}>${t('gcode.orderHeight')}</option>
              <option value="width"      ${savedCutOrderStrategy === 'width'      ? 'selected' : ''}>${t('gcode.orderWidth')}</option>
              <option value="snakeShort" ${savedCutOrderStrategy === 'snakeShort' ? 'selected' : ''}>${t('gcode.orderSnakeShort')}</option>
              <option value="snakeLong"  ${savedCutOrderStrategy === 'snakeLong'  ? 'selected' : ''}>${t('gcode.orderSnakeLong')}</option>
              <option value="tsp"        ${savedCutOrderStrategy === 'tsp'        ? 'selected' : ''}>${t('gcode.orderTsp')}</option>
            </select>
          </div>
          <div class="gscam-hint" data-role="cut-order-hint" style="margin-top:4px; color:#8a2a00; min-height:33px;"></div>

          <div class="row" style="margin-top:10px">
            <label style="color:#8a2a00; font-weight:bold;">${t('gcode.cutStartTitle')}</label>
            <select data-role="cutStartCorner" style="flex:1; padding:4px; border:1px solid #d5a49e; border-radius:4px; color:#8a2a00; font-weight:bold;">
              <option value="bottomLeft"  ${savedCutStartCorner === 'bottomLeft'  ? 'selected' : ''}>${t('gcode.cutStartBottomLeft')}</option>
              <option value="topLeft"     ${savedCutStartCorner === 'topLeft'     ? 'selected' : ''}>${t('gcode.cutStartTopLeft')}</option>
              <option value="bottomRight" ${savedCutStartCorner === 'bottomRight' ? 'selected' : ''}>${t('gcode.cutStartBottomRight')}</option>
              <option value="topRight"    ${savedCutStartCorner === 'topRight'    ? 'selected' : ''}>${t('gcode.cutStartTopRight')}</option>
            </select>
          </div>
          <div class="gscam-hint" data-role="cut-start-hint" style="margin-top:4px; color:#8a2a00; min-height:33px;"></div>

          <div class="gscam-bridge-block ${savedBridgesEnabled ? '' : 'off'}" id="bridgeBlock" style="margin-top:12px">
            <div class="gscam-bridge-header">
              <span class="gscam-bridge-title">${t('gcode.bridgesTitle')}</span>
              <span class="gscam-bridge-mini" id="bridgeMini">${t('gcode.bridgeMini', { len: savedBridgeLength, cnt: savedBridgeCount })}</span>

              <label class="gscam-bridge-enable-wrap">
                <input type="checkbox" id="chkBridges" data-role="bridgesEnabled" ${savedBridgesEnabled ? 'checked' : ''}>
                ${t('gcode.bridgesOn')}
              </label>

              <button type="button" class="gscam-bridge-toggle" id="bridgeToggle" title="${t('gcode.bridgesConfigure')}">▸</button>
            </div>

            <div class="gscam-bridge-params" id="bridgeParams">
              <div class="row" style="margin-bottom:8px">
                <label style="display:flex; align-items:center; gap:6px; cursor:pointer; font-weight:bold; color:#1a6a25;">
                  <input type="checkbox" id="chkBridgesInner" checked style="width:16px; height:16px; margin:0; cursor:pointer; accent-color:#2a9a3c;">
                  ${t('gcode.bridgesUse')}
                </label>
              </div>
              <div class="row">
                <label>${t('gcode.bridgeLength')}</label>
                <input data-role="bridgeLength" type="number" value="${savedBridgeLength}" step="0.5" min="1" max="20">
              </div>
              <div class="row">
                <label>${t('gcode.bridgeCount')}</label>
                <input data-role="bridgeCount" type="number" value="${savedBridgeCount}" step="1" min="1" max="8">
              </div>
              <div class="gscam-bridge-hint">
                ${t('gcode.bridgesHint')}
              </div>
            </div>
          </div>

          <div class="gscam-warn" style="margin-top:8px;">
            ${t('gcode.arcWarning')}
          </div>
          <div class="gscam-stat">
            ${t('gcode.stats', { sheets: totalSheets, contours: totalContours })}
          </div>

          <div class="row" style="margin-top:10px">
            <label>${t('gcode.fileNameLabel')}</label>
            <div class="gscam-filename-row">
              <input data-role="baseName" type="text" value="${suggestedBase}" style="font-family:monospace;">
              <button data-role="reset-name" type="button" title="${t('gcode.resetNameTitle')}">${t('gcode.resetNameBtn')}</button>
            </div>
          </div>
          <div class="gscam-filename-preview" data-role="filename-preview">
            ${t('gcode.example', { name: suggestedBase + '.tap' })}
          </div>
          <div class="gscam-hint">
            ${t('gcode.formatHint')}
          </div>
          <div class="gscam-preview-header">
            <span>${t('gcode.previewHeader')}</span>
            <div style="display:flex;gap:6px">
              <button data-role="preview" type="button">${t('gcode.previewRefresh')}</button>
              <button data-role="simulate" type="button" class="gscam-btn-sim">${t('gcode.simulateBtn')}</button>
              <button data-role="save-html" type="button" class="gscam-btn-sim" title="${t('gcode.saveHtmlTitle')}">📄 HTML</button>
            </div>
          </div>
          <pre class="gscam-preview" data-role="preview-area">—</pre>
        </div>
        <div class="modal-footer">
          <button class="primary" data-role="export" type="button">${t('gcode.exportBtn')}</button>
          <button data-role="cancel" type="button">${t('common.cancel')}</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    const q = sel => modal.querySelector(sel);
    const close = (result) => {
      modal.remove();
      // Перерисовать канвас после закрытия модалки:
      // номера резов могли измениться при смене стратегии / «Начала реза»
      import('../js/canvas.js').then(m => m.draw()).catch(() => {});
      resolve(result);
    };

    q('[data-role="close"]').onclick = () => close(null);
    q('[data-role="cancel"]').onclick = () => close(null);
    modal.addEventListener('click', e => { if (e.target === modal) close(null); });
    const escH = e => { if (e.key === 'Escape') { close(null); document.removeEventListener('keydown', escH); } };
    document.addEventListener('keydown', escH);

    const postSel = q('[data-role="post"]');
    const feedInput = q('[data-role="cutFeed"]');
    const feedHint = q('[data-role="feed-hint"]');
    const baseNameEl = q('[data-role="baseName"]');
    const filenamePreview = q('[data-role="filename-preview"]');
    const cutOrderSel = q('[data-role="cutOrderStrategy"]');
    const cutOrderHint = q('[data-role="cut-order-hint"]');
    const cutStartSel = q('[data-role="cutStartCorner"]');
    const cutStartHint = q('[data-role="cut-start-hint"]');
    const chkCutCw = q('[data-role="cutCw"]');
    const tspDistInput = q('[data-role="tspMinDist"]');

    const bridgeBlock = q('#bridgeBlock');
    const bridgeToggle = q('#bridgeToggle');
    const bridgeParams = q('#bridgeParams');
    const bridgeMini = q('#bridgeMini');
    const chkBridges = q('#chkBridges');
    const chkBridgesInner = q('#chkBridgesInner');
    const bridgeLengthEl = q('[data-role="bridgeLength"]');
    const bridgeCountEl = q('[data-role="bridgeCount"]');

    let isBridgeExpanded = false;
    bridgeToggle.onclick = () => {
      isBridgeExpanded = !isBridgeExpanded;
      bridgeParams.classList.toggle('active', isBridgeExpanded);
      bridgeToggle.textContent = isBridgeExpanded ? '▾' : '▸';
    };

    const updateBridgeMini = () => {
      const len = bridgeLengthEl.value || 4;
      const cnt = bridgeCountEl.value || 2;
      const on = chkBridges.checked;

      bridgeMini.textContent = t('gcode.bridgeMini', { len, cnt });
      bridgeBlock.classList.toggle('off', !on);

      chkBridgesInner.checked = on;

      try {
        localStorage.setItem('raskladka.bridgesEnabled.v1', String(on));
        localStorage.setItem('raskladka.bridgeLength.v1', String(len));
        localStorage.setItem('raskladka.bridgeCount.v1', String(cnt));
      } catch (_) {}
    };

    chkBridges.addEventListener('change', () => {
      updateBridgeMini();
      doPreview();
    });

    chkBridgesInner.addEventListener('change', () => {
      chkBridges.checked = chkBridgesInner.checked;
      updateBridgeMini();
      doPreview();
    });

    bridgeLengthEl.addEventListener('input', () => { updateBridgeMini(); doPreview(); });
    bridgeCountEl.addEventListener('input', () => { updateBridgeMini(); doPreview(); });

    updateBridgeMini();

    // ═══ Подсказка порядка реза ═══
    const CUT_ORDER_HINTS = {
      snakeLong:  'gcode.orderHintSnakeLong',
      snakeShort: 'gcode.orderHintSnakeShort',
      width:      'gcode.orderHintWidth',
      height:     'gcode.orderHintHeight',
      tsp:        'gcode.orderHintTsp',
    };
    const updateCutOrderHint = () => {
      const key = CUT_ORDER_HINTS[cutOrderSel.value];
      cutOrderHint.textContent = key ? t(key) : '';
    };
    updateCutOrderHint();

    // ═══ Доступность пунктов «Начало реза» для стратегии ═══
    function updateCutStartAvailability(strategy) {
      const disableMap = {
        height: ['bottomRight', 'topRight'],   // Снизу вверх (по Y) — только левый край
        width:  ['bottomRight', 'topRight'],   // Слева направо (по X) — только левый край
      };
      const disabled = disableMap[strategy] || [];
      for (const opt of cutStartSel.options) {
        opt.disabled = disabled.includes(opt.value);
      }
      // Если выбранный пункт стал disabled — переключить на первый доступный
      if (disabled.includes(cutStartSel.value)) {
        const firstAvailable = [...cutStartSel.options].find(o => !o.disabled);
        if (firstAvailable) {
          cutStartSel.value = firstAvailable.value;
          writeCutStartCorner(firstAvailable.value);
          updateCutStartHint();
        }
      }
    }

    // ═══ Подсказка начала реза ═══
    const CUT_START_HINTS = {
      bottomLeft:  'gcode.cutStartHintBottomLeft',
      topLeft:     'gcode.cutStartHintTopLeft',
      bottomRight: 'gcode.cutStartHintBottomRight',
      topRight:    'gcode.cutStartHintTopRight',
    };
    const updateCutStartHint = () => {
      const key = CUT_START_HINTS[cutStartSel.value];
      cutStartHint.textContent = key ? t(key) : '';
    };
    updateCutStartHint();

    // Применить доступность пунктов при открытии
    updateCutStartAvailability(cutOrderSel.value);

    tspDistInput.addEventListener('change', async () => {
      let v = parseFloat(tspDistInput.value);
      if (isNaN(v) || v < 0) v = 100;
      tspDistInput.value = v;
      writeTspMinDist(v);
      doPreview();
      try {
        const { assignCutOrderAllSheets } = await import('../js/cut-order.js');
        const { draw } = await import('../js/canvas.js');
        assignCutOrderAllSheets();
        draw();
      } catch (e) {}
    });

    cutOrderSel.addEventListener('change', async () => {
      writeCutOrderStrategy(cutOrderSel.value);
      updateCutOrderHint();
      updateCutStartAvailability(cutOrderSel.value);  // гасить/включать пункты
      doPreview();
      try {
        const { assignCutOrderAllSheets } = await import('../js/cut-order.js');
        const { draw } = await import('../js/canvas.js');
        assignCutOrderAllSheets();
        draw();
      } catch (e) {}
    });

    cutStartSel.addEventListener('change', async () => {
      writeCutStartCorner(cutStartSel.value);
      updateCutStartHint();
      doPreview();
      try {
        const { assignCutOrderAllSheets } = await import('../js/cut-order.js');
        const { draw } = await import('../js/canvas.js');
        assignCutOrderAllSheets();
        draw();
      } catch (e) {}
    });

    // ═══ Сохранение cutCw ═══
    chkCutCw.addEventListener('change', () => {
      writeCutCw(chkCutCw.checked);
      doPreview();
    });

    const chkSlowPierce = q('[data-role="slowPierceHoles"]');
    const percentSlowPierce = q('[data-role="slowPiercePercent"]');
    const chkCommonLine = q('[data-role="commonLine"]');

    chkCommonLine.addEventListener('change', (e) => {
      try { localStorage.setItem('raskladka.commonLine.v1', e.target.checked ? 'true' : 'false'); } catch (_) {}
      doPreview();
    });

    chkSlowPierce.addEventListener('change', (e) => {
      try { localStorage.setItem('raskladka.slowPierceHoles.v1', e.target.checked ? 'true' : 'false'); } catch (_) {}
      doPreview();
    });

    percentSlowPierce.addEventListener('change', (e) => {
      let val = parseFloat(e.target.value);
      if (isNaN(val) || val < 5) val = 5;
      if (val > 100) val = 100;
      e.target.value = val;
      try { localStorage.setItem('raskladka.slowPiercePercent.v1', String(val)); } catch (_) {}
      doPreview();
    });

    let nameAuto = true;

    const updateFilenamePreview = () => {
      const post = getPost(postSel.value);
      const ext = post.ext || '.tap';
      const base = baseNameEl.value.trim() || 'file';

      if (totalSheets === 1) {
        filenamePreview.textContent = t('gcode.example', { name: base + ext });
      } else if (nameAuto) {
        const examples = [];
        for (let i = 0; i < Math.min(totalSheets, 3); i++) {
          const b = suggestGcodeBase(i, params.thickness);
          examples.push(`${b}${ext}`);
        }
        filenamePreview.textContent = t('gcode.examples', { list: examples.join(', ') + (totalSheets > 3 ? ', …' : '') });
      } else {
        const examples = [ `${base}${ext}` ];
        for (let i = 1; i < Math.min(totalSheets, 3); i++) {
          examples.push(`${base}_L${i + 1}${ext}`);
        }
        filenamePreview.textContent = t('gcode.examples', { list: examples.join(', ') + (totalSheets > 3 ? ', …' : '') });
      }
    };

    baseNameEl.addEventListener('input', () => {
      nameAuto = false;
      updateFilenamePreview();
      doPreview();
    });

    q('[data-role="reset-name"]').onclick = () => {
      nameAuto = true;
      const auto = suggestGcodeBase(0, params.thickness);
      baseNameEl.value = auto;
      updateFilenamePreview();
      doPreview();
    };

    postSel.addEventListener('change', () => {
      const newPost = getPost(postSel.value);
      const newDefault = newPost.getCutFeed
        ? newPost.getCutFeed(params.thickness)
        : (newPost.defaults?.cutFeed || 1500);
      feedInput.value = newDefault;
      feedHint.innerHTML = t('gcode.feedHint', { thickness: params.thickness, feed: newDefault });

      if (nameAuto) {
        baseNameEl.value = suggestGcodeBase(0, params.thickness);
      }
      updateFilenamePreview();
      doPreview();
    });

    const readOpts = () => {
      const opts = {
        postId: postSel.value,
        kerf: parseFloat(q('[data-role="kerf"]').value) || 0,
        leadInRadius: parseFloat(q('[data-role="leadInRadius"]').value) || 1.28,
        cutFeed: parseFloat(feedInput.value) || null,
        cutCw: chkCutCw.checked,
        partByPart: q('[data-role="partByPart"]').checked,
        useArcs: q('[data-role="useArcs"]').checked,
        slowPierceHoles: chkSlowPierce.checked,
        slowPiercePercent: parseFloat(percentSlowPierce.value) || 40,
        commonLine: chkCommonLine.checked,
        baseName: baseNameEl.value.trim(),
        cutOrderStrategy: cutOrderSel.value,
        cutStartCorner: cutStartSel.value,
        bridgesEnabled: chkBridges.checked,
        bridgeLength: parseFloat(bridgeLengthEl.value) || 4,
        bridgeCount: parseInt(bridgeCountEl.value, 10) || 2,
      };
      if (opts.cutFeed && opts.cutFeed > 0) {
        try { localStorage.setItem('raskladka.cutFeed.v1', String(opts.cutFeed)); } catch (_) {}
      }
      return opts;
    };

    const buildGcode = (sheetIdx) => {
      const opts = readOpts();
      const post = getPost(opts.postId);

      let perSheetBase;
      if (nameAuto) {
        perSheetBase = suggestGcodeBase(sheetIdx, params.thickness);
      } else {
        const safeBase = sanitizeFileName(opts.baseName || 'file', 100);
        perSheetBase = (totalSheets === 1 || sheetIdx === 0)
          ? safeBase
          : `${safeBase}_L${sheetIdx + 1}`;
      }

      const fileName = `${perSheetBase}${post.ext}`;

      const ctx = {
        fileName,
        postName: post.name + '.scpost',
        date: todayIso(),
        units: post.units,
        sheetIndex: sheetIdx,
      };

      const gcode = sheetToGcode(
        state.sheets[sheetIdx],
        { ...params, kerf: opts.kerf },
        post, ctx,
        {
          leadInRadius: opts.leadInRadius,
          cutCw: opts.cutCw,
          useArcs: opts.useArcs,
          partByPart: opts.partByPart,
          cutFeed: opts.cutFeed,
          bridgesEnabled: opts.bridgesEnabled,
          bridgeLength: opts.bridgeLength,
          bridgeCount: opts.bridgeCount,
          slowPierceHoles: opts.slowPierceHoles,
          slowPiercePercent: opts.slowPiercePercent,
          commonLine: opts.commonLine,
        }
      );

      return { gcode, fileName };
    };

    const doPreview = () => {
      try {
        const { gcode } = buildGcode(0);
        q('[data-role="preview-area"]').textContent =
          gcode.split('\n').slice(0, 40).join('\n') + '\n…';
      } catch (e) {
        q('[data-role="preview-area"]').textContent = t('status.error', { msg: e.message });
      }
    };
    q('[data-role="preview"]').onclick = doPreview;

    // Метки имён деталей для симуляции (как на канвасе раскладки)
    const collectPartLabels = (sheetIdx) => {
      try {
        const sheet = state.sheets[sheetIdx];
        if (!sheet || !sheet.placed) return [];
        const pr = readParams();
        const edge = pr.edge || 0;
        const out = [];
        for (const pl of sheet.placed) {
          const part = state.parts[pl.partIdx];
          if (!part || !part.name) continue;
          const pw = pl.bbox[2] - pl.bbox[0];
          const ph = pl.bbox[3] - pl.bbox[1];
          out.push({
            name: String(part.name),
            cx: edge + pl.x + pw / 2,
            cy: edge + pl.y + ph / 2,
            w: pw, h: ph,
          });
        }
        return out;
      } catch (_) { return []; }
    };

    q('[data-role="simulate"]').onclick = () => {
      try {
        const { gcode } = buildGcode(0);
        const title = totalSheets > 1 ? t('gcode.simTitle', { sheet: 1, total: totalSheets }) : t('gcode.simTitleSingle');
        openSimulation(gcode, title, collectPartLabels(0));
      } catch (e) { alert(t('gcode.simError', { msg: e.message })); }
    };

    q('[data-role="save-html"]').onclick = () => {
      const opts = readOpts();
      downloadPlayerHtmlForSheet(0, {
        projectBase: sanitizeFileName(opts.baseName || 'Raskladka', 100),
        theme: localStorage.getItem('raskladka.theme') || 'default',
      });
      setStatus(t('status.playerDownloaded'));
    };

    attachLiveTranslit(baseNameEl);
    attachTranslitOnBlur(baseNameEl);

    feedInput.addEventListener('input', doPreview);
    feedInput.addEventListener('change', doPreview);

    updateFilenamePreview();
    setTimeout(doPreview, 50);

    q('[data-role="export"]').onclick = async () => {
      const opts = readOpts();
      if (!opts.baseName) { alert(t('gcode.alertNoFileName')); return; }

      // ═══ ПРОВЕРКА ДЛЯ ОБЩЕЙ ЛИНИИ РЕЗА ═══
      if (opts.commonLine) {
        const layoutParams = readParams();
        if (layoutParams.gap > 0.1) {
          alert(t('shipment.alertCommonLineGap', { gap: layoutParams.gap }));
          return;
        }
      }
      // ═══════════════════════════════════════

      const btn = q('[data-role="export"]');
      btn.disabled = true;
      btn.textContent = t('gcode.exporting');

      try {
        const total = totalSheets;
        const useServer = isServerAvailable();

        for (let si = 0; si < total; si++) {
          const { gcode, fileName } = buildGcode(si);

          if (useServer) {
            // ═══ Локальный сервер ═══
            const res = await fetch('/api/save-file', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ category: 'sheets', subfolder: '', fileName, content: gcode }),
            }).then(r => r.json()).catch(e => ({ ok: false, error: e.message }));

            if (!res.ok) {
              alert(t('gcode.sheetError', { n: si + 1, msg: res.error }));
              btn.disabled = false;
              btn.textContent = t('gcode.exportBtn');
              return;
            }
            setStatus(t('gcode.savedProgress', { i: si + 1, total, name: fileName }));
          } else {
            // ═══ Браузер (скачивание) ═══
            const blob = new Blob([gcode], { type: 'text/plain;charset=utf-8' });
            downloadBlob(blob, fileName);
            setStatus(t('gcode.downloadedProgress', { i: si + 1, total, name: fileName }));
            await new Promise(r => setTimeout(r, 200));
          }
        }
        close(opts);
      } catch (e) {
        alert(t('status.error', { msg: e.message }));
        btn.disabled = false;
        btn.textContent = t('gcode.exportBtn');
      }
    };
  });
}

function openModal() { askGcodeOptions(); }
