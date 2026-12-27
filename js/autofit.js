// js/autofit.js
import { $, sleep, setStatus, isServerAvailable } from './utils.js';
import { state } from './state.js';
import { nestWithOrder, STRATEGIES } from './nesting.js';
import { readParams, getAutofitValues, applyParams, updateAutofitCount } from './params.js';
import { t } from '../i18n/i18n.js';

let autofitStop = false;
let autofitRunning = false;
let _afRemnants = [];
let _afSelectedRemnants = new Set();
let _afSelectedResult = null;
let _afPickMode = 'mixed';

const autofitModal = () => $('autofitModal');

// ═══ ДИНАМИЧЕСКАЯ СЕКЦИЯ ОСТАТКОВ ═══
function ensureRemnantsSection() {
  const modal = autofitModal();
  if (!modal) return null;
  const body = modal.querySelector('.modal-body');
  if (!body) return null;

  // ═══ 1. Одна строка: «Режим» + «Стратегия X/Y» ═══
  if (!document.getElementById('afModeRowCombined')) {
    const oldModeRow = $('afMode')?.closest('.row');
    const combinedRow = document.createElement('div');
    combinedRow.className = 'row';
    combinedRow.id = 'afModeRowCombined';
    combinedRow.style.cssText = 'display:flex; gap:8px; align-items:center; margin:0 0 6px 0; flex-wrap:nowrap;';
    combinedRow.innerHTML = `
      <label style="font-size:12px; color:#1a6a25; white-space:nowrap;">${t('af.modeLabel')}</label>
      <select id="afPickMode" style="flex:1; min-width:100px; font-size:12px; padding:4px 6px; border:1px solid #9ed5a4; border-radius:4px;">
        <option value="mixed" selected>${t('af.modeMixed')}</option>
        <option value="remnantsOnly">${t('af.modeRemnants')}</option>
      </select>
      <label style="font-size:12px; color:#555; white-space:nowrap; margin-left:8px;">${t('af.strategyLabel')}</label>
      <select id="afMode" style="flex:1; min-width:100px; font-size:12px; padding:4px 6px; border:1px solid #bbb; border-radius:4px;">
        <option value="fixX" selected>${t('af.fixX')}</option>
        <option value="fixY">${t('af.fixY')}</option>
        <option value="both">${t('af.bothFree')}</option>
      </select>
    `;
    if (oldModeRow && oldModeRow.parentNode) {
      oldModeRow.parentNode.replaceChild(combinedRow, oldModeRow);
    } else {
      body.insertBefore(combinedRow, body.firstChild);
    }
  }

  // ═══ 2. Секция остатков ═══
  let section = document.getElementById('afRemnantsSection');
  if (!section) {
    const critRow = body.querySelector('#afCriterion')?.closest('.row');
    const countEl = body.querySelector('#afCount');

    section = document.createElement('div');
    section.className = 'af-dim';
    section.id = 'afRemnantsSection';
    section.style.cssText = 'background:#f0f9ec; border-color:#9ed5a4;';
    section.innerHTML = `
      <div class="row" style="margin:0 0 6px 0">
        <label style="display:flex; align-items:center; gap:6px; cursor:pointer; color:#1a6a25;">
          <input type="checkbox" id="afUseRemnants" style="cursor:pointer;"> ${t('af.useRemnants')}
        </label>
      </div>
      <div id="afRemnantsWrap" style="display:none;">
        <div style="display:flex; gap:6px; margin-bottom:6px; flex-wrap:wrap;">
          <input type="text" id="afRemnantsSearch" placeholder="${t('af.searchPlaceholder')}" style="flex:1; min-width:140px; padding:5px 8px; border:1px solid #9ed5a4; border-radius:4px; font-size:12px;">
          <button type="button" id="afSelectAll" class="small" style="padding:4px 10px; background:#eaf9ec; border:1px solid #9ed5a4; color:#1a6a25; border-radius:4px; cursor:pointer; font-size:12px;">${t('cs.selectAll')}</button>
          <button type="button" id="afSelectNone" class="small" style="padding:4px 10px; background:#fff; border:1px solid #bbb; color:#555; border-radius:4px; cursor:pointer; font-size:12px;">${t('af.selectNone')}</button>
        </div>
        <div id="afRemnantsList" style="max-height:180px; overflow-y:auto; border:1px solid #9ed5a4; border-radius:4px; background:#fff;">
          <div style="padding:10px; text-align:center; color:#888; font-size:12px;">${t('af.loading')}</div>
        </div>
        <div id="afRemnantsInfo" style="margin-top:4px; font-size:11px; color:#1a6a25;">${t('af.noSelection')}</div>
      </div>
    `;

    if (critRow && critRow.parentNode) {
      critRow.parentNode.insertBefore(section, critRow);
    } else if (countEl && countEl.parentNode) {
      countEl.parentNode.insertBefore(section, countEl);
    } else {
      body.appendChild(section);
    }

    const pickModeEl = $('afPickMode');
    const useEl = section.querySelector('#afUseRemnants');
    const wrap = section.querySelector('#afRemnantsWrap');
    const modeEl = $('afMode');

    pickModeEl.addEventListener('change', () => {
      const isOnly = pickModeEl.value === 'remnantsOnly';
      _afPickMode = pickModeEl.value;
      if (modeEl) modeEl.disabled = isOnly;
      ['afXFrom', 'afXTo', 'afXStep', 'afYFrom', 'afYTo', 'afYStep'].forEach(id => {
        const el = $(id);
        if (el) el.disabled = isOnly;
      });
      useEl.disabled = isOnly;
      useEl.checked = isOnly ? true : useEl.checked;
      wrap.style.display = useEl.checked ? 'block' : 'none';
      if (isOnly && !_afRemnants.length) loadRemnants();
      else if (isOnly) renderRemnantsList();
    });

    useEl.addEventListener('change', () => {
      wrap.style.display = useEl.checked ? 'block' : 'none';
      if (useEl.checked && !_afRemnants.length) loadRemnants();
      else if (useEl.checked) renderRemnantsList();
    });

    const searchEl = section.querySelector('#afRemnantsSearch');
    let debTimer = null;
    searchEl.addEventListener('input', () => {
      if (debTimer) clearTimeout(debTimer);
      debTimer = setTimeout(() => { debTimer = null; renderRemnantsList(); }, 200);
    });

    section.querySelector('#afSelectAll').addEventListener('click', () => {
      const q = (searchEl.value || '').toLowerCase().trim();
      _afRemnants.forEach(f => {
        if (!q) { _afSelectedRemnants.add(f.file); return; }
        const text = `${f.file} ${f.width}x${f.height} ${f.thickness} ${f.material}`.toLowerCase();
        if (text.includes(q)) _afSelectedRemnants.add(f.file);
      });
      renderRemnantsList();
    });

    section.querySelector('#afSelectNone').addEventListener('click', () => {
      _afSelectedRemnants.clear();
      renderRemnantsList();
    });
  }

  // ═══ 3. ВСЕ КНОПКИ — В MODAL-FOOTER ═══
  const modalFooter = modal.querySelector('.modal-footer');
  if (modalFooter) {
    modalFooter.innerHTML = `
      <div style="display:flex; gap:8px; align-items:center; width:100%;">
        <button id="afApplyBtn" class="primary" disabled style="padding:6px 16px; opacity:0.5; cursor:not-allowed;">${t('af.applyBtn')}</button>
        <div style="flex:1;"></div>
        <button id="btnAutoFit" class="primary" style="padding:6px 16px;">${t('af.runBtn')}</button>
        <button id="btnAutoFitStop" class="danger" disabled style="padding:6px 16px;">${t('af.stop')}</button>
        <button id="btnCloseAutofit2" style="padding:6px 16px;">${t('common.close')}</button>
      </div>
    `;
    modalFooter.style.display = 'flex';

    const stopBtn = modalFooter.querySelector('#btnAutoFitStop');
    if (stopBtn) stopBtn.onclick = () => {
      autofitStop = true;
      $('afStatus').textContent = t('cs.stoppingAfterStep');
    };
    const closeBtn = modalFooter.querySelector('#btnCloseAutofit2');
    if (closeBtn) closeBtn.onclick = () => closeAutofitModal();
    const applyBtn = modalFooter.querySelector('#afApplyBtn');
    if (applyBtn) applyBtn.onclick = () => {
      if (!_afSelectedResult) {
        alert(t('af.alertSelectRow'));
        return;
      }
      applyAutofitResult(
        _afSelectedResult.X,
        _afSelectedResult.Y,
        _afSelectedResult.type,
        _afSelectedResult.file
      );
    };
  }

  return section;
}

// ═══ Загрузка остатков (сервер / браузер) ═══
async function loadRemnants() {
  const listEl = $('afRemnantsList');
  const infoEl = $('afRemnantsInfo');
  if (!listEl) return;
  listEl.innerHTML = '<div style="padding:10px; text-align:center; color:#888; font-size:12px;">' + t('af.loading') + '</div>';
  try {
    let files = [];
    if (isServerAvailable()) {
      // ═══ Локальный сервер ═══
      const res = await fetch('/api/list-remnants');
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || t('cs.serverError'));
      files = data.files || [];
    } else {
      // ═══ Браузер (FS Access API) ═══
      const { listFiles, readFile, hasFSAccess } = await import('./access/access-core.js');
      if (!hasFSAccess()) {
        listEl.innerHTML = '<div style="padding:10px; text-align:center; color:#b00; font-size:12px;">' + t('af.alertNoFsAccess') + '</div>';
        if (infoEl) infoEl.textContent = t('af.noAccess');
        return;
      }
      const names = await listFiles('remnants', n => /\.json$/i.test(n));
      for (const name of names) {
        try {
          const raw = await readFile('remnants', name);
          const meta = JSON.parse(raw);
          files.push({ file: name.replace(/\.json$/i, ''), ...meta });
        } catch (_) {}
      }
    }
    _afRemnants = files.filter(f => !f.used);
    renderRemnantsList();
  } catch (e) {
    listEl.innerHTML = `<div style="padding:10px; text-align:center; color:#b00; font-size:12px;">${t('af.errorMsg', { msg: e.message })}</div>`;
    if (infoEl) infoEl.textContent = t('cs.loadErrorShort');
  }
}

function renderRemnantsList() {
  const listEl = $('afRemnantsList');
  const infoEl = $('afRemnantsInfo');
  if (!listEl) return;

  if (!_afRemnants.length) {
    listEl.innerHTML = '<div style="padding:10px; text-align:center; color:#888; font-size:12px;">' + t('af.emptyRemnants') + '</div>';
    if (infoEl) infoEl.textContent = t('md.remnantPicker.noRemnants');
    return;
  }

  const q = ($('afRemnantsSearch')?.value || '').toLowerCase().trim();
  const visible = _afRemnants.filter(f => {
    if (!q) return true;
    const text = `${f.file} ${f.width}x${f.height} ${f.thickness} ${f.material}`.toLowerCase();
    return text.includes(q);
  });

  if (!visible.length) {
    listEl.innerHTML = '<div style="padding:10px; text-align:center; color:#888; font-size:12px;">' + t('af.noSearchResults') + '</div>';
  } else {
    listEl.innerHTML = visible.map(f => {
      const w = Math.round(f.width || 0);
      const h = Math.round(f.height || 0);
      const th = f.thickness || '?';
      const checked = _afSelectedRemnants.has(f.file) ? 'checked' : '';
      return `
        <label style="display:flex; align-items:center; gap:8px; padding:6px 10px; border-bottom:1px solid #eef6ef; cursor:pointer; font-size:12px; ${checked ? 'background:#eaf9ec;' : ''}" data-file="${f.file}">
          <input type="checkbox" class="af-rem-check" data-file="${f.file}" ${checked} style="cursor:pointer;">
          <span style="flex:1; font-family:monospace; font-size:11px; color:#1a6a25;">${f.file}</span>
          <span style="color:#333;">${w}×${h} · ${t('render.mm', { v: th })}</span>
        </label>
      `;
    }).join('');
  }

  listEl.querySelectorAll('.af-rem-check').forEach(cb => {
    cb.onchange = () => {
      const file = cb.dataset.file;
      if (cb.checked) _afSelectedRemnants.add(file);
      else _afSelectedRemnants.delete(file);
      const label = cb.closest('label');
      if (label) label.style.background = cb.checked ? '#eaf9ec' : '';
      updateRemnantsInfo();
    };
  });

  updateRemnantsInfo();
}

function updateRemnantsInfo() {
  const infoEl = $('afRemnantsInfo');
  if (!infoEl) return;
  const count = _afSelectedRemnants.size;
  infoEl.textContent = t('af.selectedOf', { sel: count, total: _afRemnants.length });
}

// ═══ ПРИВЯЗКА UI ═══
export function bindAutofitUI(){
  $('btnOpenAutofit').addEventListener('click', openAutofitModal);
  $('btnCloseAutofit').addEventListener('click', closeAutofitModal);
  $('btnCloseAutofit2').addEventListener('click', closeAutofitModal);
  autofitModal().addEventListener('click', e => {
    if(e.target === autofitModal()) closeAutofitModal();
  });
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape' && autofitModal().classList.contains('active')) closeAutofitModal();
  });

  document.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'btnAutoFit') {
      runAutofit();
    }
  });
}

async function runAutofit() {
  if(!state.parts.length){ alert(t('af.addParts')); return; }
  if(autofitRunning) return;

  ensureRemnantsSection();
  const onlyRemnants = (_afPickMode === 'remnantsOnly');
  const useRemnants = onlyRemnants || !!($('afUseRemnants')?.checked);
  const selectedRemnants = useRemnants
    ? _afRemnants.filter(f => _afSelectedRemnants.has(f.file))
    : [];

  if (onlyRemnants && !selectedRemnants.length) {
    alert(t('af.alertOnlyRemnants'));
    return;
  }
  if (useRemnants && !selectedRemnants.length) {
    alert(t('af.alertNoRemnantsSel'));
    return;
  }

  let rectVariants = [];
  if (!onlyRemnants) {
    const { xs, ys } = getAutofitValues();
    const n = xs.length * ys.length;
    if (n > 30) { alert(t('af.alertTooMany')); return; }
    for (const X of xs) {
      for (const Y of ys) {
        rectVariants.push({ type: 'rect', X, Y, label: t('af.labelRect') });
      }
    }
  }

  if (!rectVariants.length && !selectedRemnants.length) {
    alert(t('af.alertNoVariants'));
    return;
  }

  autofitRunning = true;
  autofitStop = false;
  _afSelectedResult = null;
  const btnAutoFit = $('btnAutoFit');
  const btnAutoFitStop = $('btnAutoFitStop');
  const btnNest = $('btnNest');
  if (btnAutoFit) btnAutoFit.disabled = true;
  if (btnAutoFitStop) btnAutoFitStop.disabled = false;
  if (btnNest) btnNest.disabled = true;
  $('afResults').style.display = 'none';
  $('afResults').innerHTML = '';

  try {
    const baseParams = readParams();
    baseParams.strategy = 'area';
    const parts = state.parts;
    const results = [];
    const t0 = performance.now();

    const remVariants = selectedRemnants.map(f => ({
      type: 'remnant',
      X: f.width,
      Y: f.height,
      thickness: f.thickness,
      label: t('af.labelRemnant', { name: f.file }),
      file: f,
    }));

    const allVariants = [...rectVariants, ...remVariants];
    const total = allVariants.length;
    let step = 0;

    outer:
    for (const v of allVariants) {
      if(autofitStop) break outer;
      step++;
      $('afStatus').textContent = t('af.stepProgress', { i: step, n: total, label: v.label, x: v.X, y: v.Y });
      await sleep(15);

      const p = { ...baseParams, sheetW: v.X, sheetH: v.Y, strategy: 'area' };
      if (v.type === 'remnant') {
        window._dxfMode = 'remnant';
        window.stockPolygons = v.file && v.file.polygon && v.file.polygon.length >= 3
          ? [v.file.polygon.map(([x, y]) => [x, y])]
          : null;
        p.sheetPolygons = window.stockPolygons;
      } else {
        window._dxfMode = null;
        window.stockPolygons = null;
        p.sheetPolygons = null;
      }

      let result;
      try {
        result = await nestWithOrder(parts, p, STRATEGIES[0].cmp, null);
      } catch(_) {
        continue;
      }

      const sheetsCount = result.sheets.length;
      const totalPlaced = result.sheets.reduce((s, sh) => s + sh.placed.length, 0);
      const totalArea = result.sheets.reduce((sum, sh) => {
        let a = 0;
        for (const pl of sh.placed) a += parts[pl.partIdx].area;
        return sum + a;
      }, 0);
      const purchaseArea = sheetsCount * v.X * v.Y;
      const eff = purchaseArea ? (100 * totalArea / purchaseArea) : 0;

      results.push({
        type: v.type,
        label: v.label,
        X: v.X,
        Y: v.Y,
        sheetsCount,
        totalPlaced,
        unplacedCount: result.unplaced.length,
        eff,
        purchaseArea,
        m2: purchaseArea / 1e6,
        file: v.file,
      });
    }

    window._dxfMode = null;
    window.stockPolygons = null;

    const dt = (performance.now() - t0).toFixed(0);
    const criterion = $('afCriterion').value;
    let best = null;
    for(const r of results){
      if(!best){ best = r; continue; }
      if(isBetter(r, best, criterion)) best = r;
    }

    $('afStatus').textContent = (autofitStop ? t('af.stoppedStep', { i: step, n: total }) : t('af.doneVariants', { n: results.length })) + t('af.timeMs', { ms: dt });
    if(best) $('afStatus').textContent += t('af.bestLine', { label: best.label, x: best.X, y: best.Y, sheets: best.sheetsCount, eff: best.eff.toFixed(1) });
    renderAutofitResults(results, best);

  } catch (err) {
    console.error('[autofit] Ошибка:', err);
    $('afStatus').textContent = t('af.errorMsg', { msg: err.message });
  } finally {
    autofitRunning = false;
    if (btnAutoFit) btnAutoFit.disabled = false;
    if (btnAutoFitStop) btnAutoFitStop.disabled = true;
    if (btnNest) btnNest.disabled = false;
    updateAutofitCount();
  }
}

function openAutofitModal(){
  ensureRemnantsSection();
  autofitModal().classList.add('active');
  updateAutofitCount();
  _afRemnants = [];
  _afSelectedRemnants.clear();
  _afSelectedResult = null;
  _afPickMode = 'mixed';
  const useEl = $('afUseRemnants');
  if (useEl) useEl.checked = false;
  const wrap = $('afRemnantsWrap');
  if (wrap) wrap.style.display = 'none';
  const pickModeEl = $('afPickMode');
  if (pickModeEl) pickModeEl.value = 'mixed';
  const modeEl = $('afMode');
  if (modeEl) modeEl.disabled = false;
  ['afXFrom', 'afXTo', 'afXStep', 'afYFrom', 'afYTo', 'afYStep'].forEach(id => {
    const el = $(id);
    if (el) el.disabled = false;
  });
}

function closeAutofitModal(){
  autofitModal().classList.remove('active');
}

function isBetter(a, b, criterion){
  if(criterion === 'sheets'){
    if(a.sheetsCount !== b.sheetsCount) return a.sheetsCount < b.sheetsCount;
    return a.eff > b.eff;
  }
  if(criterion === 'eff'){
    if(Math.abs(a.eff - b.eff) > 0.01) return a.eff > b.eff;
    return a.sheetsCount < b.sheetsCount;
  }
  if(Math.abs(a.purchaseArea - b.purchaseArea) > 1) return a.purchaseArea < b.purchaseArea;
  return a.sheetsCount < b.sheetsCount;
}

function sortByCriterion(a, b, criterion){
  if(criterion === 'sheets'){
    if(a.sheetsCount !== b.sheetsCount) return a.sheetsCount - b.sheetsCount;
    return b.eff - a.eff;
  }
  if(criterion === 'eff'){
    if(Math.abs(a.eff - b.eff) > 0.01) return b.eff - a.eff;
    return a.sheetsCount - b.sheetsCount;
  }
  if(Math.abs(a.purchaseArea - b.purchaseArea) > 1) return a.purchaseArea - b.purchaseArea;
  return a.sheetsCount - b.sheetsCount;
}

function renderAutofitResults(results, best){
  const box = $('afResults');
  if(!results.length){ box.style.display = 'none'; return; }
  box.style.display = 'block';
  const criterion = $('afCriterion').value;
  const sorted = [...results].sort((a,b) => sortByCriterion(a,b,criterion));
  const MAX_SHOW = 10;
  const shown = sorted.slice(0, MAX_SHOW);
  const rows = shown.map(r => {
    const isBest = best && r.X === best.X && r.Y === best.Y && r.type === best.type && r.label === best.label;
    const cls = isBest ? 'best' : '';
    const star = isBest ? '★' : '';
    const unplacedStr = r.unplacedCount > 0 ? `<span style="color:#b00">${r.unplacedCount}</span>` : '0';
    const typeShort = r.type === 'rect' ? t('af.typeRect') : t('af.typeRemnant');
    const typeTitle = r.label;
    return `<tr class="${cls}" data-x="${r.X}" data-y="${r.Y}" data-type="${r.type}" data-file="${r.file ? r.file.file : ''}" title="${typeTitle}">
<td class="star">${star}</td>
<td style="font-size:11px;">${typeShort}</td>
<td>${r.X}</td>
<td>${r.Y}</td>
<td style="text-align:center">${r.sheetsCount}</td>
<td style="text-align:center">${r.totalPlaced}</td>
<td style="text-align:center">${unplacedStr}</td>
<td style="text-align:right">${r.eff.toFixed(1)}%</td>
<td style="text-align:right">${r.m2.toFixed(2)}</td></tr>`;
  }).join('');
  const footer = sorted.length > MAX_SHOW
    ? t('af.shownBest', { n: MAX_SHOW, total: sorted.length })
    : t('af.clickHint');
  box.innerHTML = `<table><thead><tr><th></th><th>${t('af.colType')}</th><th>X</th><th>Y</th><th>${t('af.colSheets')}</th><th>${t('af.colPlaced')}</th><th>${t('af.colUnplaced')}</th><th>${t('af.colEff')}</th><th>${t('report.unitM2')}</th></tr></thead><tbody>${rows}</tbody></table>
<div style="font-size:11px;color:#666;padding:6px 8px;background:#f5f5f5">${footer}</div>`;

  box.querySelectorAll('tr[data-x]').forEach(tr => {
    tr.addEventListener('click', () => {
      box.querySelectorAll('tr[data-x]').forEach(r => r.classList.remove('af-selected'));
      tr.classList.add('af-selected');
      _afSelectedResult = {
        X: parseFloat(tr.dataset.x),
        Y: parseFloat(tr.dataset.y),
        type: tr.dataset.type,
        file: tr.dataset.file,
      };
      const applyBtn = $('afApplyBtn');
      if (applyBtn) {
        applyBtn.disabled = false;
        applyBtn.style.opacity = '1';
        applyBtn.style.cursor = 'pointer';
      }
    });

    tr.addEventListener('dblclick', () => {
      const X = parseFloat(tr.dataset.x), Y = parseFloat(tr.dataset.y);
      const type = tr.dataset.type;
      const file = tr.dataset.file;
      applyAutofitResult(X, Y, type, file);
    });
  });
}

function applyAutofitResult(X, Y, type, fileName){
  if(autofitRunning) return;
  $('inW').value = X;
  $('inH').value = Y;

  if (type === 'remnant' && fileName) {
    const f = _afRemnants.find(x => x.file === fileName);
    if (f) {
      if (f.thickness) $('inThick').value = String(f.thickness);
      if (f.polygon && f.polygon.length >= 3) {
        window.stockPolygons = [f.polygon.map(([x, y]) => [x, y])];
        window._dxfMode = 'remnant';
      } else {
        window.stockPolygons = null;
        window._dxfMode = null;
      }
    }
  } else {
    window.stockPolygons = null;
    window._dxfMode = null;
  }

  import('./params.js').then(m => {
    m.updateSumGap();
    m.updateActiveProfileFromFields();
    if (m.updateStockDxfUI) m.updateStockDxfUI();
  });
  closeAutofitModal();
  $('btnNest').click();
}
