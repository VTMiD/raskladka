// js/autofit.js
import { $, sleep, setStatus, isServerAvailable } from './utils.js';
import { state } from './state.js';
import { nestWithOrder, STRATEGIES } from './nesting.js';
import { readParams, getAutofitValues, applyParams, updateAutofitCount } from './params.js';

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
      <label style="font-size:12px; color:#1a6a25; white-space:nowrap;">Режим:</label>
      <select id="afPickMode" style="flex:1; min-width:100px; font-size:12px; padding:4px 6px; border:1px solid #9ed5a4; border-radius:4px;">
        <option value="mixed" selected>Смешанный</option>
        <option value="remnantsOnly">Остатки</option>
      </select>
      <label style="font-size:12px; color:#555; white-space:nowrap; margin-left:8px;">Стратегия X/Y:</label>
      <select id="afMode" style="flex:1; min-width:100px; font-size:12px; padding:4px 6px; border:1px solid #bbb; border-radius:4px;">
        <option value="fixX" selected>Фиксировать X</option>
        <option value="fixY">Фиксировать Y</option>
        <option value="both">Оба свободны</option>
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
          <input type="checkbox" id="afUseRemnants" style="cursor:pointer;"> 📥 Использовать остатки из папки
        </label>
      </div>
      <div id="afRemnantsWrap" style="display:none;">
        <div style="display:flex; gap:6px; margin-bottom:6px; flex-wrap:wrap;">
          <input type="text" id="afRemnantsSearch" placeholder="🔍 Поиск: размер, толщина, ID..." style="flex:1; min-width:140px; padding:5px 8px; border:1px solid #9ed5a4; border-radius:4px; font-size:12px;">
          <button type="button" id="afSelectAll" class="small" style="padding:4px 10px; background:#eaf9ec; border:1px solid #9ed5a4; color:#1a6a25; border-radius:4px; cursor:pointer; font-size:12px;">Выбрать все</button>
          <button type="button" id="afSelectNone" class="small" style="padding:4px 10px; background:#fff; border:1px solid #bbb; color:#555; border-radius:4px; cursor:pointer; font-size:12px;">Снять все</button>
        </div>
        <div id="afRemnantsList" style="max-height:180px; overflow-y:auto; border:1px solid #9ed5a4; border-radius:4px; background:#fff;">
          <div style="padding:10px; text-align:center; color:#888; font-size:12px;">Загрузка...</div>
        </div>
        <div id="afRemnantsInfo" style="margin-top:4px; font-size:11px; color:#1a6a25;">Ничего не выделено</div>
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
    let t = null;
    searchEl.addEventListener('input', () => {
      if (t) clearTimeout(t);
      t = setTimeout(() => { t = null; renderRemnantsList(); }, 200);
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
        <button id="afApplyBtn" class="primary" disabled style="padding:6px 16px; opacity:0.5; cursor:not-allowed;">Выбрать заготовку</button>
        <div style="flex:1;"></div>
        <button id="btnAutoFit" class="primary" style="padding:6px 16px;">🎯 Подобрать</button>
        <button id="btnAutoFitStop" class="danger" disabled style="padding:6px 16px;">Стоп</button>
        <button id="btnCloseAutofit2" style="padding:6px 16px;">Закрыть</button>
      </div>
    `;
    modalFooter.style.display = 'flex';

    const stopBtn = modalFooter.querySelector('#btnAutoFitStop');
    if (stopBtn) stopBtn.onclick = () => {
      autofitStop = true;
      $('afStatus').textContent = 'Останавливаю после текущего шага...';
    };
    const closeBtn = modalFooter.querySelector('#btnCloseAutofit2');
    if (closeBtn) closeBtn.onclick = () => closeAutofitModal();
    const applyBtn = modalFooter.querySelector('#afApplyBtn');
    if (applyBtn) applyBtn.onclick = () => {
      if (!_afSelectedResult) {
        alert('Выберите строку (кликните по ней).');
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
  listEl.innerHTML = '<div style="padding:10px; text-align:center; color:#888; font-size:12px;">Загрузка...</div>';
  try {
    let files = [];
    if (isServerAvailable()) {
      // ═══ Локальный сервер ═══
      const res = await fetch('/api/list-remnants');
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Ошибка сервера');
      files = data.files || [];
    } else {
      // ═══ Браузер (FS Access API) ═══
      const { listFiles, readFile, hasFSAccess } = await import('./access/access-core.js');
      if (!hasFSAccess()) {
        listEl.innerHTML = '<div style="padding:10px; text-align:center; color:#b00; font-size:12px;">Браузер не поддерживает выбор папки. Используйте Chrome/Edge.</div>';
        if (infoEl) infoEl.textContent = 'Нет доступа';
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
    listEl.innerHTML = `<div style="padding:10px; text-align:center; color:#b00; font-size:12px;">Ошибка: ${e.message}</div>`;
    if (infoEl) infoEl.textContent = 'Ошибка загрузки';
  }
}

function renderRemnantsList() {
  const listEl = $('afRemnantsList');
  const infoEl = $('afRemnantsInfo');
  if (!listEl) return;

  if (!_afRemnants.length) {
    listEl.innerHTML = '<div style="padding:10px; text-align:center; color:#888; font-size:12px;">В папке «Остаток» нет сохранённых остатков.</div>';
    if (infoEl) infoEl.textContent = 'Нет остатков';
    return;
  }

  const q = ($('afRemnantsSearch')?.value || '').toLowerCase().trim();
  const visible = _afRemnants.filter(f => {
    if (!q) return true;
    const text = `${f.file} ${f.width}x${f.height} ${f.thickness} ${f.material}`.toLowerCase();
    return text.includes(q);
  });

  if (!visible.length) {
    listEl.innerHTML = '<div style="padding:10px; text-align:center; color:#888; font-size:12px;">Ничего не найдено по запросу.</div>';
  } else {
    listEl.innerHTML = visible.map(f => {
      const w = Math.round(f.width || 0);
      const h = Math.round(f.height || 0);
      const t = f.thickness || '?';
      const checked = _afSelectedRemnants.has(f.file) ? 'checked' : '';
      return `
        <label style="display:flex; align-items:center; gap:8px; padding:6px 10px; border-bottom:1px solid #eef6ef; cursor:pointer; font-size:12px; ${checked ? 'background:#eaf9ec;' : ''}" data-file="${f.file}">
          <input type="checkbox" class="af-rem-check" data-file="${f.file}" ${checked} style="cursor:pointer;">
          <span style="flex:1; font-family:monospace; font-size:11px; color:#1a6a25;">${f.file}</span>
          <span style="color:#333;">${w}×${h} · ${t} мм</span>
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
  infoEl.textContent = count > 0
    ? `Выделено: ${count} из ${_afRemnants.length}`
    : `Выделено: 0 из ${_afRemnants.length}`;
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
  if(!state.parts.length){ alert('Добавьте детали'); return; }
  if(autofitRunning) return;

  ensureRemnantsSection();
  const onlyRemnants = (_afPickMode === 'remnantsOnly');
  const useRemnants = onlyRemnants || !!($('afUseRemnants')?.checked);
  const selectedRemnants = useRemnants
    ? _afRemnants.filter(f => _afSelectedRemnants.has(f.file))
    : [];

  if (onlyRemnants && !selectedRemnants.length) {
    alert('Режим «Остатки»: вы не выбрали ни одного остатка. Отметьте остатки в списке.');
    return;
  }
  if (useRemnants && !selectedRemnants.length) {
    alert('Вы не выбрали ни одного остатка. Отметьте остатки или снимите галку «Использовать остатки».');
    return;
  }

  let rectVariants = [];
  if (!onlyRemnants) {
    const { xs, ys } = getAutofitValues();
    const n = xs.length * ys.length;
    if (n > 30) { alert('Слишком много вариантов. Уменьшите диапазон.'); return; }
    for (const X of xs) {
      for (const Y of ys) {
        rectVariants.push({ type: 'rect', X, Y, label: 'Прямоугольник' });
      }
    }
  }

  if (!rectVariants.length && !selectedRemnants.length) {
    alert('Нет вариантов для подбора.');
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
      label: `Остаток ${f.file}`,
      file: f,
    }));

    const allVariants = [...rectVariants, ...remVariants];
    const total = allVariants.length;
    let step = 0;

    outer:
    for (const v of allVariants) {
      if(autofitStop) break outer;
      step++;
      $('afStatus').textContent = `Шаг ${step} из ${total} — ${v.label} (${v.X}×${v.Y})`;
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

    $('afStatus').textContent = (autofitStop ? `Остановлено на шаге ${step} из ${total}.` : `Готово. Вариантов: ${results.length}.`) + ` Время: ${dt} мс.`;
    if(best) $('afStatus').textContent += ` Лучший: ${best.label} (${best.X}×${best.Y}), листов ${best.sheetsCount}, КПД ${best.eff.toFixed(1)}%.`;
    renderAutofitResults(results, best);

  } catch (err) {
    console.error('[autofit] Ошибка:', err);
    $('afStatus').textContent = 'Ошибка: ' + err.message;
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
    const typeShort = r.type === 'rect' ? '📐 Прям.' : '📥 Остаток';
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
    ? `Показаны ${MAX_SHOW} лучших из ${sorted.length}. Клик — выделить, двойной клик — применить.`
    : `Клик — выделить, двойной клик — применить.`;
  box.innerHTML = `<table><thead><tr><th></th><th>Тип</th><th>X</th><th>Y</th><th>Лист.</th><th>Разл.</th><th>Ост.</th><th>КПД</th><th>м²</th></tr></thead><tbody>${rows}</tbody></table>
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
