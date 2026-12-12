// js/remnants/remnant-picker.js
import { state } from '../state.js';
import { readParams, updateStockDxfUI, updateStockMiniInfo } from '../params.js';
import { setStatus } from '../utils.js';
import { draw } from '../canvas.js';

let _activeFiles = [];
let _archiveFiles = [];
let _currentTab = 'active';
let _selected = new Set();
let _modal = null;
let _lastSelectedItem = null;

export function openRemnantPicker() {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay active';
  modal.innerHTML = `
    <div class="modal-window" style="width:820px; max-width:95vw;">
      <div class="modal-header" style="background:#eaf9ec;border-bottom-color:#9ed5a4;color:#1a6a25">
        <span>📥 Выбрать остаток из папки</span>
        <button class="close-btn" id="rpClose" style="color:#1a6a25">✕</button>
      </div>
      <div class="modal-body">
        <div style="display:flex; gap:4px; margin-bottom:10px; border-bottom:2px solid #9ed5a4;">
          <button id="rpTabActive" style="padding:8px 16px; border:none; background:transparent; font-size:13px; font-weight:600; cursor:pointer; color:#1a6a25; border-bottom:3px solid transparent;">📥 Активные</button>
          <button id="rpTabArchive" style="padding:8px 16px; border:none; background:transparent; font-size:13px; font-weight:600; cursor:pointer; color:#888; border-bottom:3px solid transparent;">📦 Архив</button>
        </div>
        <div class="remnant-catalog-toolbar">
          <input type="text" id="rpSearch" placeholder="🔍 Поиск: размер (500x1200), толщина, ID...">
          <span class="remnant-catalog-stats" id="rpStats">Загрузка...</span>
        </div>
        <div id="rpList" style="max-height:400px; overflow-y:auto; border:1px solid #d0e8d5; border-radius:4px; background:#fff;">
          <div style="padding:20px; text-align:center; color:#888;">Загрузка...</div>
        </div>
        <div class="hint" style="margin-top:8px" id="rpHint">
          Клик по строке — выделить · Shift+клик — диапазон · Ctrl+клик — добавить/убрать
        </div>
      </div>
      <div class="modal-footer" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <span id="rpSelInfo" style="font-size:12px; color:#666;">Ничего не выделено</span>
          <button id="rpPrintBtn" style="padding:6px 14px; background:#eaf4ff; color:#004a99; border:1px solid #4a90d9; border-radius:4px; cursor:pointer;">🖨 Печать</button>
          <button id="rpPickBtn" class="primary" style="padding:6px 14px;">📥 Выбрать</button>
          <button id="rpArchiveBtn" style="padding:6px 14px; background:#fdecec; color:#a00; border:1px solid #f0b8b8; border-radius:4px; cursor:pointer;">📦 В Архив</button>
          <button id="rpRestoreBtn" style="padding:6px 14px; background:#eaf9ec; color:#1a6a25; border:1px solid #9ed5a4; border-radius:4px; cursor:pointer;">↩ Вернуть из Архива</button>
        </div>
        <button id="rpClose2">Закрыть</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  _modal = modal;
  _selected.clear();
  _currentTab = 'active';
  _lastSelectedItem = null;

  const close = () => { modal.remove(); _modal = null; };
  modal.querySelector('#rpClose').onclick = close;
  modal.querySelector('#rpClose2').onclick = close;
  modal.addEventListener('click', e => { if (e.target === modal) close(); });

  modal.querySelector('#rpTabActive').onclick = () => switchTab('active');
  modal.querySelector('#rpTabArchive').onclick = () => switchTab('archive');
  modal.querySelector('#rpPickBtn').onclick = () => doPick();
  modal.querySelector('#rpArchiveBtn').onclick = () => doArchive();
  modal.querySelector('#rpRestoreBtn').onclick = () => doRestore();
  modal.querySelector('#rpPrintBtn').onclick = () => doPrint();
  modal.querySelector('#rpSearch').oninput = () => applyFilter();

  switchTab('active');
  loadActive();
  loadArchive();
}

function switchTab(tab) {
  _currentTab = tab;
  _selected.clear();
  _lastSelectedItem = null;
  if (!_modal) return;
  const tabActive = _modal.querySelector('#rpTabActive');
  const tabArchive = _modal.querySelector('#rpTabArchive');
  if (tab === 'active') {
    tabActive.style.color = '#1a6a25';
    tabActive.style.borderBottomColor = '#2a9a3c';
    tabArchive.style.color = '#888';
    tabArchive.style.borderBottomColor = 'transparent';
    renderList(_activeFiles);
  } else {
    tabArchive.style.color = '#1a6a25';
    tabArchive.style.borderBottomColor = '#2a9a3c';
    tabActive.style.color = '#888';
    tabActive.style.borderBottomColor = 'transparent';
    renderList(_archiveFiles);
  }
  updateActionButtons();
}

async function loadActive() {
  try {
    const res = await fetch('/api/list-remnants');
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Ошибка сервера');
    _activeFiles = (data.files || []).filter(f => !f.used);
    if (_currentTab === 'active') renderList(_activeFiles);
  } catch (e) {
    console.error('[remnant-picker] loadActive:', e);
  }
}

async function loadArchive() {
  try {
    const res = await fetch('/api/list-archive');
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Ошибка сервера');
    _archiveFiles = data.files || [];
    if (_currentTab === 'archive') renderList(_archiveFiles);
  } catch (e) {
    console.error('[remnant-picker] loadArchive:', e);
  }
}

function renderList(files) {
  if (!_modal) return;
  const listEl = _modal.querySelector('#rpList');
  const statsEl = _modal.querySelector('#rpStats');

  if (!files.length) {
    listEl.innerHTML = `<div style="padding:20px; text-align:center; color:#888;">
      ${_currentTab === 'active' ? 'В папке «Остаток» пока нет сохранённых остатков.' : 'В архиве пока нет остатков.'}
    </div>`;
    statsEl.textContent = 'Нет остатков';
    return;
  }

  const dateFmt = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth()+1).padStart(2, '0')}.${d.getFullYear()}`;
  };

  const rows = files.map(f => {
    const w = Math.round(f.width || 0);
    const h = Math.round(f.height || 0);
    const t = f.thickness || '?';
    const dateLabel = _currentTab === 'archive'
      ? `📦 ${dateFmt(f.archivedAt)}`
      : dateFmt(f.createdAt);
    const checked = _selected.has(f.file) ? 'checked' : '';
    return `
      <div class="rp-item" data-file="${f.file}" style="display:flex; align-items:center; gap:12px; padding:10px 14px; border-bottom:1px solid #eef6ef; cursor:pointer; transition: background .15s; ${_selected.has(f.file) ? 'background:#eaf4ff;' : ''}">
        <input type="checkbox" class="rp-check" data-file="${f.file}" ${checked} style="margin:0; cursor:pointer;">
        <div style="flex:1;">
          <div style="font-family:monospace; font-size:12px; color:#1a6a25;">${f.file}</div>
          <div style="font-size:13px; color:#333; margin-top:2px;">
            <b>${w}×${h}</b> мм · толщина <b>${t}</b> мм · ${f.material || 'steel'}
          </div>
        </div>
        <div style="font-size:11px; color:#888;">${dateLabel}</div>
      </div>
    `;
  }).join('');

  listEl.innerHTML = rows;

  listEl.querySelectorAll('.rp-check').forEach(cb => {
    cb.onchange = (e) => {
      e.stopPropagation();
      const file = cb.dataset.file;
      if (cb.checked) _selected.add(file);
      else _selected.delete(file);
      updateRowSelection();
      updateActionButtons();
    };
  });

  listEl.querySelectorAll('.rp-item').forEach(item => {
    item.onclick = (e) => {
      if (e.target.closest('.rp-check')) return;
      const file = item.dataset.file;
      const cb = item.querySelector('.rp-check');
      if (e.ctrlKey || e.metaKey) {
        cb.checked = !cb.checked;
        if (cb.checked) _selected.add(file);
        else _selected.delete(file);
      } else if (e.shiftKey && _lastSelectedItem) {
        const allItems = [...listEl.querySelectorAll('.rp-item')];
        const curIdx = allItems.indexOf(item);
        const lastIdx = allItems.indexOf(_lastSelectedItem);
        if (lastIdx >= 0) {
          const from = Math.min(lastIdx, curIdx);
          const to = Math.max(lastIdx, curIdx);
          for (let i = from; i <= to; i++) {
            const f = allItems[i].dataset.file;
            _selected.add(f);
            allItems[i].querySelector('.rp-check').checked = true;
          }
        }
      } else {
        _selected.clear();
        listEl.querySelectorAll('.rp-check').forEach(c => c.checked = false);
        _selected.add(file);
        cb.checked = true;
      }
      _lastSelectedItem = item;
      updateRowSelection();
      updateActionButtons();
    };
  });
}

function updateRowSelection() {
  if (!_modal) return;
  _modal.querySelectorAll('.rp-item').forEach(item => {
    const file = item.dataset.file;
    item.style.background = _selected.has(file) ? '#eaf4ff' : '';
  });
}

function updateActionButtons() {
  if (!_modal) return;
  const pickBtn = _modal.querySelector('#rpPickBtn');
  const archiveBtn = _modal.querySelector('#rpArchiveBtn');
  const restoreBtn = _modal.querySelector('#rpRestoreBtn');
  const printBtn = _modal.querySelector('#rpPrintBtn');
  const selInfo = _modal.querySelector('#rpSelInfo');

  const count = _selected.size;
  selInfo.textContent = count > 0 ? `Выделено: ${count}` : 'Ничего не выделено';

  // Печать — всегда активна
  printBtn.style.display = 'inline-block';
  printBtn.disabled = false;

  if (_currentTab === 'active') {
    pickBtn.style.display = 'inline-block';
    pickBtn.disabled = (count !== 1);
    pickBtn.style.opacity = (count === 1) ? '1' : '0.5';
    pickBtn.style.cursor = (count === 1) ? 'pointer' : 'not-allowed';

    archiveBtn.style.display = 'inline-block';
    archiveBtn.disabled = (count === 0);
    archiveBtn.style.opacity = (count > 0) ? '1' : '0.5';
    archiveBtn.style.cursor = (count > 0) ? 'pointer' : 'not-allowed';

    restoreBtn.style.display = 'none';
  } else {
    pickBtn.style.display = 'none';
    archiveBtn.style.display = 'none';

    restoreBtn.style.display = 'inline-block';
    restoreBtn.disabled = (count === 0);
    restoreBtn.style.opacity = (count > 0) ? '1' : '0.5';
    restoreBtn.style.cursor = (count > 0) ? 'pointer' : 'not-allowed';
  }
}

function applyFilter() {
  if (!_modal) return;
  const q = _modal.querySelector('#rpSearch').value.toLowerCase().trim();
  _modal.querySelectorAll('.rp-item').forEach(item => {
    const text = item.textContent.toLowerCase();
    item.style.display = !q || text.includes(q) ? 'flex' : 'none';
  });
}

function doPick() {
  if (_selected.size !== 1) {
    alert('Выберите один остаток для раскладки.');
    return;
  }
  const fileName = [..._selected][0];
  const f = _activeFiles.find(x => x.file === fileName);
  if (f) applyRemnant(f);
}

async function doArchive() {
  if (_selected.size === 0) return;
  const files = [..._selected];
  if (!confirm(`Отправить в Архив ${files.length} остаток(ов)?\n\n${files.join('\n')}`)) return;

  for (const fileName of files) {
    try {
      const res = await fetch('/api/archive-remnant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Ошибка');
    } catch (e) {
      console.error('[archive]', fileName, e);
      alert(`Ошибка архивации ${fileName}: ${e.message}`);
    }
  }

  _selected.clear();
  setStatus(`📦 В Архив отправлено: ${files.length}`);
  await loadActive();
  await loadArchive();
  if (_currentTab === 'active') renderList(_activeFiles);
  updateActionButtons();
}

async function doRestore() {
  if (_selected.size === 0) return;
  const files = [..._selected];
  if (!confirm(`Вернуть из Архива ${files.length} остаток(ов)?\n\n${files.join('\n')}`)) return;

  for (const fileName of files) {
    try {
      const res = await fetch('/api/restore-remnant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Ошибка');
    } catch (e) {
      console.error('[restore]', fileName, e);
      alert(`Ошибка возврата ${fileName}: ${e.message}`);
    }
  }

  _selected.clear();
  setStatus(`↩ Возвращено из Архива: ${files.length}`);
  await loadActive();
  await loadArchive();
  if (_currentTab === 'archive') renderList(_archiveFiles);
  updateActionButtons();
}

async function doPrint() {
  const { buildRemnantsReportHtml } = await import('../report/report.js');
  const { doPrint: doPrintFn } = await import('../report/report.js');
  const { askFileNameWithPath } = await import('../utils.js');

  const isActive = _currentTab === 'active';
  const html = await buildRemnantsReportHtml({
    includeSheets: false,
    includeActive: isActive,
    includeArchive: !isActive,
    title: isActive ? 'Активные остатки' : 'Архив остатков',
  });

  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  const dateStr = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const defaultName = isActive ? `Остатки_активные_${dateStr}` : `Остатки_архив_${dateStr}`;

  const name = await askFileNameWithPath({
    title: '🖨 Печать остатков',
    defaultName,
    saveLabel: '🖨 Печать',
  });
  if (!name) return;

  doPrintFn(html, 'portrait', name);
}

function applyRemnant(f) {
  const w = Math.round(f.width || 0);
  const h = Math.round(f.height || 0);
  const t = f.thickness || 3;

  const inW = document.getElementById('inW');
  const inH = document.getElementById('inH');
  const inThick = document.getElementById('inThick');
  if (inW) inW.value = String(w);
  if (inH) inH.value = String(h);
  if (inThick) inThick.value = String(t);

  window.stockPolygons = null;
  window.stockDxfName = null;
  window.stockDxfText = null;
  window._dxfMode = null;

  if (f.polygon && f.polygon.length >= 3) {
    let minX = Infinity, minY = Infinity;
    for (const [x, y] of f.polygon) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
    }
    window.stockPolygons = [f.polygon.map(([x, y]) => [x - minX, y - minY])];
    window.stockDxfName = `${f.file} (остаток)`;
    window._dxfMode = 'remnant';
  }

  if (typeof updateStockDxfUI === 'function') updateStockDxfUI();
  if (typeof updateStockMiniInfo === 'function') updateStockMiniInfo();

  state.sheets = [];
  state.selectedPart = null;
  state.selectedParts = [];
  draw();

  setStatus(`📥 Выбран остаток: ${w}×${h}×${t} мм. Нажмите «Разложить».`);
  if (_modal) { _modal.remove(); _modal = null; }
}

export function bindRemnantPickerUI() {
  const btn = document.getElementById('btnPickRemnant');
  if (btn) {
    btn.addEventListener('click', openRemnantPicker);
  }
}