// js/ui.js
import { $, setStatus, isServerAvailable } from './utils.js';
import { state } from './state.js';
import { draw, resetCamera } from './canvas.js';
import { updateStockMiniInfo } from './params.js';
import { enterMeasureMode, exitMeasureMode } from './canvas-measure.js';
import { enterGroupSelectMode, exitGroupSelectMode } from './canvas-drag.js';
import { enterRemnantMode, exitRemnantMode, clearManualRemnants } from './canvas-remnant.js';
import { saveRemnantDialog } from './remnant-io.js';
import { openReportModal, closeReportModal } from './report/report.js';
import { requestCancel } from './progress.js';
import { pushHistory } from './history.js';
import { t } from '../i18n/i18n.js';
import { initSplash } from './splash.js';
import { openStampSettingsModal } from './report/sheet-stamp-settings.js';
import { exportSpecToCSV } from './report/report-csv.js';
import { openJobsModal, closeJobsModal } from './parts.js';

(function injectGlobalStyles() {
    if (document.getElementById('customDropdownStyles')) return;
    const style = document.createElement('style');
    style.id = 'customDropdownStyles';
    style.textContent = `
    .dropdown-menu { position: fixed; z-index: 1000; background: #fff; border: 1px solid #b0b0b0; border-radius: 6px; box-shadow: 0 4px 16px rgba(0,0,0,.25); min-width: 320px; padding: 4px 0; animation: dropIn .15s ease-out; }
    @keyframes dropIn { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
    .dropdown-item { display: flex; align-items: center; gap: 12px; padding: 8px 14px; cursor: pointer; transition: background .15s; }
    .dropdown-item:hover { background: #eaf4ff; }
    .dropdown-item .dd-icon { font-size: 20px; flex-shrink: 0; width: 24px; text-align: center; }
    .dropdown-item .dd-text { flex: 1; min-width: 0; }
    .dropdown-item .dd-text b { display: block; font-size: 13px; color: #004a99; margin-bottom: 1px; }
    .dropdown-item .dd-desc { font-size: 11px; color: #888; line-height: 1.3; }
    .dd-checkbox { margin-left: auto; width: 16px; height: 16px; accent-color: #004a99; cursor: pointer; }
    .dropdown-sep { height: 1px; background: #e0e0e0; margin: 4px 0; }
    @media print { .dropdown-menu { display: none !important; } }

    .gear-btn-wrapper { position: relative; display: flex; align-items: center; gap: 6px; }
    .unread-dot { position: absolute; top: 0px; right: 0px; width: 8px; height: 8px; background: #ff3b30; border-radius: 50%; display: none; }
    .unread-dot.active { display: block; }
    .status-modal-list { max-height: 400px; overflow-y: auto; background: #f9f9f9; border: 1px solid #ddd; border-radius: 4px; padding: 8px; }
    .status-item { padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 13px; display: flex; gap: 10px; }
    .status-item:last-child { border-bottom: none; }
    .status-time { color: #888; font-size: 11px; white-space: nowrap; font-family: monospace; }
    .status-text { flex: 1; word-break: break-word; }
    #fixBar .tools-group { margin-left: auto; display: flex; gap: 8px; align-items: center; }
    #topbar { flex-wrap: wrap !important; overflow-x: hidden !important; }
    #fixBar { flex-basis: 100% !important; flex-wrap: nowrap !important; overflow-x: auto !important; }
    .path-settings-modal .modal-body { display: flex; flex-direction: column; gap: 12px; }
    .path-settings-modal label { font-weight: 600; font-size: 13px; color: #333; display: block; margin-bottom: 4px; }
    .path-settings-modal input[type="text"] { width: 100%; padding: 8px 10px; border: 1px solid #ccc; border-radius: 4px; font-size: 13px; font-family: monospace; }
  `;
    document.head.appendChild(style);
})();

const allDropdowns = [];

export function createDropdownMenu({ id, triggerBtn, items, onAction }) {
    let dropdown = document.getElementById(id);
    if (!dropdown) {
        dropdown = document.createElement('div');
        dropdown.id = id;
        dropdown.className = 'dropdown-menu';
        dropdown.style.display = 'none';
        document.body.appendChild(dropdown);
    }

    const render = () => {
        dropdown.innerHTML = items.map(item => {
            const title = item.titleKey ? t(item.titleKey) : (item.title || '');
            const desc = item.descKey ? t(item.descKey) : (item.desc || '');
            const tip = item.serverTipKey ? t(item.serverTipKey) : item.serverTip;
            const soAttrs = `${item.serverOnly ? ' data-server-only' : ''}${tip ? ` data-server-tip="${tip}"` : ''}`;
            if (item.type === 'sep') return '<div class="dropdown-sep"></div>';
            if (item.type === 'checkbox') {
                return `<div class="dropdown-item" data-action="${item.action}" title="${title}"${soAttrs}>
          <span class="dd-icon">${item.icon}</span>
          <div class="dd-text"><b>${title}</b></div>
          <input type="checkbox" class="dd-checkbox" ${item.checked ? 'checked' : ''}>
        </div>`;
            }
            const titleAttr = item.hotkey ? `${title} (${item.hotkey})` : title;
            return `<div class="dropdown-item" data-action="${item.action}" title="${titleAttr}"${soAttrs}>
        <span class="dd-icon">${item.icon}</span>
        <div class="dd-text"><b>${title}</b><div class="dd-desc">${desc}</div></div>
      </div>`;
        }).join('');
        dropdown.querySelectorAll('.dropdown-item').forEach(el => {
            el.addEventListener('click', (e) => {
                const action = el.dataset.action;
                if (el.querySelector('.dd-checkbox')) {
                    const cb = el.querySelector('.dd-checkbox');
                    if (e.target !== cb) cb.checked = !cb.checked;
                    onAction(action, cb.checked);
                } else {
                    closeThis();
                    onAction(action);
                }
            });
        });
    };

    const closeThis = () => { dropdown.style.display = 'none'; };
    const openThis = () => {
        for (const d of allDropdowns) if (d.dropdown !== dropdown) d.close();
        const rect = triggerBtn.getBoundingClientRect();
        dropdown.style.left = Math.max(10, rect.left) + 'px';
        dropdown.style.top = (rect.bottom + 6) + 'px';
        dropdown.style.display = 'block';
    };
    allDropdowns.push({ dropdown, close: closeThis });

    triggerBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (dropdown.style.display === 'block') closeThis();
        else openThis();
    });
    document.addEventListener('click', (e) => {
        if (!dropdown.contains(e.target) && e.target !== triggerBtn) closeThis();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeThis(); });

    render();
    document.addEventListener('lang-change', render);
}

const SHIFT_KEY = 'raskladka.shift.v1';
const PATHS_KEY = 'raskladka.paths.v1';
const statusHistory = [];

function initTopbarUI() {
    const fixBar = document.getElementById('fixBar');
    const topbar = document.getElementById('topbar');
    if (!topbar || !fixBar) return;

    const oldStatus = document.getElementById('status');
    if (oldStatus) oldStatus.style.display = 'none';

    const rightControls = document.createElement('div');
    rightControls.style.cssText = 'margin-left: auto; display: flex; align-items: center; gap: 8px; padding-left: 8px; flex-shrink: 0;';

    const shiftContainer = document.createElement('div');
    shiftContainer.style.cssText = 'display: flex; align-items: center; gap: 6px;';
    shiftContainer.innerHTML = `
    <label style="font-size:12px; color:#cfe4ff; white-space:nowrap;" data-i18n="ui.shiftLabel">${t('ui.shiftLabel')}</label>
    <input id="inShiftTopbar" type="text" placeholder="${t('ui.shiftPlaceholder')}" data-i18n-placeholder="ui.shiftPlaceholder" style="width:90px;padding:4px 6px;border:1px solid #4a7fb5;border-radius:4px;font-size:12px;background:#2b5a8a;color:#fff;">
  `;

    const financeBtn = document.createElement('button');
    financeBtn.id = 'btnFinance';
    financeBtn.innerHTML = '💰';
    financeBtn.title = t('ui.financeTitle');
    financeBtn.style.cssText = 'font-size:16px; padding:4px 8px; line-height:1; border-radius:4px; background:#2b5a8a; border:1px solid #4a7fb5; color:#fff; cursor:pointer;';
    financeBtn.onmouseover = () => financeBtn.style.background = '#3a70a5';
    financeBtn.onmouseout = () => financeBtn.style.background = '#2b5a8a';
    financeBtn.onclick = () => import('./report/finance.js').then(m => m.openFinanceModal());

    const infoWrapper = document.createElement('div');
    infoWrapper.className = 'gear-btn-wrapper';
    const infoBtn = document.createElement('button');
    infoBtn.id = 'btnStatusLog';
    infoBtn.innerHTML = 'ℹ';
    infoBtn.title = t('ui.statusLogTitle');
    infoBtn.style.cssText = 'font-size:16px; padding:4px 8px; line-height:1; border-radius:4px; background:#2b5a8a; border:1px solid #4a7fb5; color:#fff; cursor:pointer;';
    infoBtn.onmouseover = () => infoBtn.style.background = '#3a70a5';
    infoBtn.onmouseout = () => infoBtn.style.background = '#2b5a8a';

    const unreadDot = document.createElement('div');
    unreadDot.className = 'unread-dot';
    unreadDot.id = 'statusUnreadDot';

    infoWrapper.appendChild(infoBtn);
    infoWrapper.appendChild(unreadDot);

    const gearBtn = document.createElement('button');
    gearBtn.id = 'btnGearMenu';
    gearBtn.innerHTML = '⚙';
    gearBtn.title = t('ui.settingsTitle');
    gearBtn.style.cssText = 'font-size:18px; padding:4px 8px; line-height:1; border-radius:4px; background:#2b5a8a; border:1px solid #4a7fb5; color:#fff; cursor:pointer;';
    gearBtn.onmouseover = () => gearBtn.style.background = '#3a70a5';
    gearBtn.onmouseout = () => gearBtn.style.background = '#2b5a8a';

    rightControls.appendChild(shiftContainer);
    rightControls.appendChild(financeBtn);
    rightControls.appendChild(infoWrapper);
    rightControls.appendChild(gearBtn);
    topbar.insertBefore(rightControls, fixBar);

    const inShift = document.getElementById('inShiftTopbar');
    try { inShift.value = localStorage.getItem(SHIFT_KEY) || ''; } catch (_) {}
    inShift.addEventListener('input', () => {
        try { localStorage.setItem(SHIFT_KEY, inShift.value); } catch (_) {}
    });

    const unreadDotEl = document.getElementById('statusUnreadDot');
    document.addEventListener('app-status', (e) => {
        const msg = e.detail;
        if (!msg) return;
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
        statusHistory.unshift({ time: timeStr, text: msg });
        if (statusHistory.length > 50) statusHistory.pop();
        unreadDotEl.classList.add('active');
    });

    const logModal = document.createElement('div');
    logModal.id = 'statusLogModal';
    logModal.className = 'modal-overlay';
    logModal.innerHTML = `
    <div class="modal-window" style="width:500px">
      <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
        <span>${t('ui.statusLogModalTitle')}</span>
        <button class="close-btn" id="btnCloseLog" style="color:#004a99">✕</button>
      </div>
      <div class="modal-body">
        <div class="status-modal-list" id="statusLogList"></div>
      </div>
      <div class="modal-footer">
        <button id="btnClearLog">${t('ui.clearLog')}</button>
        <button id="btnCloseLog2">${t('common.close')}</button>
      </div>
    </div>`;
    document.body.appendChild(logModal);

    const openLogModal = () => {
        const listEl = document.getElementById('statusLogList');
        if (!statusHistory.length) {
            listEl.innerHTML = `<div style="text-align:center; color:#888; padding:20px;">${t('ui.logEmpty')}</div>`;
        } else {
            listEl.innerHTML = statusHistory.map(item => `
        <div class="status-item">
          <span class="status-time">${item.time}</span>
          <span class="status-text">${item.text}</span>
        </div>
      `).join('');
        }
        logModal.classList.add('active');
        unreadDotEl.classList.remove('active');
    };
    infoBtn.addEventListener('click', openLogModal);

    const closeLogModal = () => logModal.classList.remove('active');
    document.getElementById('btnCloseLog').addEventListener('click', closeLogModal);
    document.getElementById('btnCloseLog2').addEventListener('click', closeLogModal);
    logModal.addEventListener('click', (e) => { if (e.target === logModal) closeLogModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && logModal.classList.contains('active')) closeLogModal(); });

    document.getElementById('btnClearLog').addEventListener('click', () => {
        statusHistory.length = 0;
        document.getElementById('statusLogList').innerHTML = `<div style="text-align:center; color:#888; padding:20px;">${t('ui.logEmpty')}</div>`;
    });

    const pathModal = document.createElement('div');
    pathModal.className = 'modal-overlay path-settings-modal';
    pathModal.id = 'pathSettingsModal';
    pathModal.innerHTML = `
    <div class="modal-window" style="width:600px">
      <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
        <span>${t('ui.pathModalTitle')}</span>
        <button class="close-btn" id="btnClosePathSettings" style="color:#004a99">✕</button>
      </div>
      <div class="modal-body">
        <div>
          <label>${t('ui.pathPartsLabel')}</label>
          <input type="text" id="pathParts" placeholder="D:\\_Раскладка_Проект\\Детали">
          <div style="font-size:11px;color:#888;margin-top:4px">${t('ui.pathPartsHint')}</div>
        </div>
        <div>
          <label>${t('ui.pathSheetsLabel')}</label>
          <input type="text" id="pathSheets" placeholder="D:\\_Раскладка_Проект\\Листы">
          <div style="font-size:11px;color:#888;margin-top:4px">${t('ui.pathSheetsHint')}</div>
        </div>
        <div>
          <label>${t('ui.pathRemnantsLabel')}</label>
          <input type="text" id="pathRemnants" placeholder="D:\\_Раскладка_Проект\\Остаток">
          <div style="font-size:11px;color:#888;margin-top:4px">${t('ui.pathRemnantsHint')}</div>
        </div>
        <div>
          <label>${t('ui.pathProjectsLabel')}</label>
          <input type="text" id="pathProjects" placeholder="D:\\_Раскладка_Проект\\Проекты">
          <div style="font-size:11px;color:#888;margin-top:4px">${t('ui.pathProjectsHint')}</div>
        </div>
		<div>
         <label>${t('ui.pathShopLabel')}</label>
         <input type="text" id="pathShop" placeholder="D:\\_Раскладка_Проект\\В цех">
       <div style="font-size:11px;color:#888;margin-top:4px">${t('ui.pathShopHint')}</div>
       </div>
        <div class="hint" style="margin-top:10px">${t('ui.pathSubfoldersHint')}</div>
      </div>
      <div class="modal-footer">
        <button id="btnSavePaths" class="primary">${t('common.save')}</button>
        <button id="btnCancelPaths">${t('common.cancel')}</button>
      </div>
    </div>`;
    document.body.appendChild(pathModal);

    const openPathModal = () => {
        const saved = localStorage.getItem(PATHS_KEY);
        let paths = { parts: '', sheets: '', remnants: '', projects: '', shop: '' };
        if (saved) { try { paths = JSON.parse(saved); } catch (_) {} }
        document.getElementById('pathParts').value = paths.parts || 'D:\\_Раскладка_Проект\\Детали';
        document.getElementById('pathSheets').value = paths.sheets || 'D:\\_Раскладка_Проект\\Листы';
        document.getElementById('pathRemnants').value = paths.remnants || 'D:\\_Раскладка_Проект\\Остаток';
        document.getElementById('pathProjects').value = paths.projects || 'D:\\_Раскладка_Проект\\Проекты';
		document.getElementById('pathShop').value = paths.shop || 'D:\\_Раскладка_Проект\\В цех';
        pathModal.classList.add('active');
    };
    const closePathModal = () => pathModal.classList.remove('active');

    document.getElementById('btnClosePathSettings').addEventListener('click', closePathModal);
    document.getElementById('btnCancelPaths').addEventListener('click', closePathModal);
    pathModal.addEventListener('click', (e) => { if (e.target === pathModal) closePathModal(); });

    document.getElementById('btnSavePaths').addEventListener('click', async () => {
        const paths = {
            parts: document.getElementById('pathParts').value.trim(),
            sheets: document.getElementById('pathSheets').value.trim(),
            remnants: document.getElementById('pathRemnants').value.trim(),
            projects: document.getElementById('pathProjects').value.trim(),
            shop: document.getElementById('pathShop').value.trim(),
        };
        if (!paths.parts && !paths.sheets && !paths.remnants && !paths.projects && !paths.shop) {
            alert(t('ui.alertAtLeastOnePath'));
            return;
        }
        try {
            setStatus(t('status.checkingPaths'));
            const res = await fetch('/api/set-paths', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(paths),
            });
            if (!res.ok) {
                const errorText = await res.text();
                throw new Error(errorText || t('pv.ui.httpStatus', { status: res.status }));
            }
            const data = await res.json();
            if (data.ok) {
                localStorage.setItem(PATHS_KEY, JSON.stringify(paths));
                setStatus(t('status.pathsSaved'));
                closePathModal();
            } else {
                alert(t('ui.alertCreateFoldersError') + '\n' + data.error);
                setStatus('');
            }
        } catch (err) {
            console.error('[Path Settings]', err);
            alert(t('ui.alertPathsError') + '\n' + err.message);
            setStatus('');
        }
    });

    createDropdownMenu({
        id: 'settingsDropdown',
        triggerBtn: gearBtn,
        items: [
            { action: 'stamp-settings', icon: '📐', titleKey: 'menu.settings.stampTitle', descKey: 'menu.settings.stampDesc' },
            { type: 'sep' },
            { action: 'set-paths', icon: '📁', titleKey: 'menu.settings.pathsTitle', descKey: 'menu.settings.pathsDesc', serverOnly: true, serverTipKey: 'menu.settings.pathsTip' },
            { type: 'sep' },
            { action: 'restore-autosave', icon: '💾', titleKey: 'menu.settings.restoreTitle', descKey: 'menu.settings.restoreDesc' },
            { type: 'sep' },
            { action: 'theme-default', icon: '🎨', titleKey: 'menu.settings.themeClassic', descKey: 'menu.settings.themeClassicDesc' },
            { action: 'theme-sheetcam', icon: '🎨', titleKey: 'menu.settings.themeSheetcam', descKey: 'menu.settings.themeSheetcamDesc' },
            { type: 'sep' },
            { action: 'toggle-splash', icon: '🎬', titleKey: 'menu.settings.splashTitle', descKey: 'menu.settings.splashDesc', type: 'checkbox', checked: localStorage.getItem('raskladka.splashEnabled') === 'true' },
            { action: 'test-splash', icon: '▶', titleKey: 'menu.settings.testSplashTitle', descKey: 'menu.settings.testSplashDesc' }
        ],
        onAction: (action, isChecked) => {
            if (action === 'stamp-settings') openStampSettingsModal();
            else if (action === 'set-paths') openPathModal();
            else if (action === 'restore-autosave') {
                import('./autosave.js').then(m => {
                    if (m.hasPendingAutosave()) {
                        m.showAutosavePopup();
                    } else {
                        setStatus(t('status.noAutosave'));
                    }
                });
            }
            else if (action === 'theme-default') {
                localStorage.setItem('raskladka.theme', 'default');
                draw();
            }
            else if (action === 'theme-sheetcam') {
                localStorage.setItem('raskladka.theme', 'sheetcam');
                draw();
            }
            else if (action === 'toggle-splash') {
                localStorage.setItem('raskladka.splashEnabled', String(isChecked));
                setStatus(isChecked ? t('status.splashOn') : t('status.splashOff'));
            }
            else if (action === 'test-splash') {
                initSplash(true);
            }
        },
    });

    const savedPaths = localStorage.getItem(PATHS_KEY);
    if (savedPaths && isServerAvailable()) {
        try {
            const paths = JSON.parse(savedPaths);
            if (paths.parts || paths.sheets || paths.remnants || paths.projects || paths.shop) {
                fetch('/api/set-paths', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(paths),
                }).catch(console.error);
            }
        } catch (_) {}
    }
}

// Отправляет сохранённые в localStorage пути на сервер.
// Вызывается из main.js после успешной пробы сервера (см. probeServer).
export function syncSavedPathsToServer() {
    if (!isServerAvailable()) return;
    const saved = localStorage.getItem(PATHS_KEY);
    if (!saved) return;
    try {
        const paths = JSON.parse(saved);
        if (paths.parts || paths.sheets || paths.remnants || paths.projects || paths.shop) {
            fetch('/api/set-paths', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(paths),
            }).catch(console.error);
        }
    } catch (_) {}
}

let activeHelpBtn = null, activeHelpTip = null;
function closeHelpTip() {
    if (activeHelpTip) { activeHelpTip.remove(); activeHelpTip = null; }
    if (activeHelpBtn) { activeHelpBtn.classList.remove('active'); activeHelpBtn = null; }
}
function openHelpTip(btn) {
    closeHelpTip();
    const tip = document.createElement('div');
    tip.className = 'help-tip';
    tip.textContent = btn.dataset.help;
    document.body.appendChild(tip);
    const r = btn.getBoundingClientRect();
    let left = r.left;
    if (left + tip.offsetWidth > window.innerWidth - 10) left = window.innerWidth - tip.offsetWidth - 10;
    tip.style.left = left + 'px';
    tip.style.top = (r.bottom + 8) + 'px';
    btn.classList.add('active');
    activeHelpBtn = btn;
    activeHelpTip = tip;
}
function initHelpTips() {
    document.querySelectorAll('.help-btn').forEach(btn => {
        btn.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            if (activeHelpBtn === btn) closeHelpTip();
            else openHelpTip(btn);
        });
    });
    document.addEventListener('click', () => closeHelpTip());
    window.addEventListener('resize', () => closeHelpTip());
    window.addEventListener('scroll', () => closeHelpTip(), true);
}

const STOCK_COLLAPSED_KEY = 'raskladka.stockCollapsed.v1';

function applyStockCollapsed(collapsed) {
    const group = document.getElementById('stockGroup');
    const btn = document.getElementById('btnToggleStock');
    if (!group) return;
    group.classList.toggle('collapsed', !!collapsed);
    if (btn) {
        btn.textContent = collapsed ? '▸' : '▾';
        btn.title = collapsed ? t('ui.stockExpandTitle') : t('stock.toggleTitle');
    }
    if (collapsed) { try { updateStockMiniInfo(); } catch (_) {} }
    try { localStorage.setItem(STOCK_COLLAPSED_KEY, collapsed ? '1' : '0'); } catch (_) {}
}
function initStockCollapse() {
    const btn = document.getElementById('btnToggleStock');
    if (!btn) return;
    let collapsed = false;
    try { collapsed = localStorage.getItem(STOCK_COLLAPSED_KEY) === '1'; } catch (_) {}
    applyStockCollapsed(collapsed);
    btn.addEventListener('click', () => {
        const group = document.getElementById('stockGroup');
        if (!group) return;
        applyStockCollapsed(!group.classList.contains('collapsed'));
    });
}

function bindReportModal() {
    const btn = document.getElementById('btnOpenReport');
    if (btn) btn.addEventListener('click', openReportModal);
    document.getElementById('btnCloseReport')?.addEventListener('click', closeReportModal);
    document.getElementById('btnCloseReport2')?.addEventListener('click', closeReportModal);
    const modal = document.getElementById('reportModal');
    if (modal) modal.addEventListener('click', e => { if (e.target === modal) closeReportModal(); });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && modal?.classList.contains('active')) closeReportModal();
    });
}

let duplicateModeActive = false;
function syncDuplicateButton() {
    const btn = $('btnDuplicateSelected');
    if (!btn) return;
    if (duplicateModeActive) {
        btn.classList.add('active');
        btn.title = t('ui.duplicateModeActiveTitle');
    } else {
        btn.classList.remove('active');
        btn.title = t('pv.ui.duplicateTitle');
    }
}
function exitDuplicateMode() {
    duplicateModeActive = false;
    state.duplicateMode = false;
    state.duplicateGhost = null;
    state.duplicateSource = null;
    const canvas = document.getElementById('canvas');
    if (canvas) canvas.style.cursor = '';
    syncDuplicateButton();
    draw();
    setStatus('');
}
function enterDuplicateMode() {
    const hasSel = (state.selectedParts && state.selectedParts.length) || state.selectedPart;
    if (!hasSel) {
        setStatus(t('status.selectPartsToDuplicate'));
        return;
    }
    duplicateModeActive = true;
    state.duplicateMode = true;
    
    const sel = (state.selectedParts && state.selectedParts.length)
        ? state.selectedParts.map(sp => ({ sheetIdx: sp.sheetIdx, placedIdx: sp.placedIdx }))
        : [{ sheetIdx: state.selectedPart.sheetIdx, placedIdx: state.selectedPart.placedIdx }];

    import('./canvas-ops.js').then(m => {
        if (m && typeof m.startDuplicateDragFromSelection === 'function') {
            m.startDuplicateDragFromSelection(sel);
            draw();
        }
    });
    syncDuplicateButton();
    setStatus(t('status.duplicateModeEnter', { n: sel.length }));
}
function onDuplicateButtonClick() {
    if (!duplicateModeActive) enterDuplicateMode();
    else setStatus(t('status.duplicateModeActiveHint'));
}
function bindDuplicateMode() {
    const btn = $('btnDuplicateSelected');
    if (btn) btn.addEventListener('click', onDuplicateButtonClick);

    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || !duplicateModeActive) return;
        if (state.duplicateGhost) {
            e.preventDefault();
            e.stopPropagation();
            import('./canvas-ops.js').then(m => m.cancelDuplicateDrag && m.cancelDuplicateDrag());
            setStatus(t('status.duplicateCancelledHint'));
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        exitDuplicateMode();
    }, true);

    document.addEventListener('keydown', e => {
        if (!(e.ctrlKey || e.metaKey)) return;
        if (!['d', 'D', 'в', 'В'].includes(e.key)) return;
        const tag = (e.target && e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || (e.target && e.target.isContentEditable)) return;
        e.preventDefault();
        onDuplicateButtonClick();
    });
}

function bindToolButtons() {
    const btnZoomFit = document.getElementById('btnZoomFit');
    if (btnZoomFit) btnZoomFit.addEventListener('click', () => { resetCamera(); draw(); setStatus(t('status.showAll')); });

    document.getElementById('btnCancelNest')?.addEventListener('click', () => requestCancel());

    const btnMeasure = document.getElementById('btnMeasure');
    if (btnMeasure) btnMeasure.addEventListener('click', () => {
        if (state.measureMode) exitMeasureMode(); else enterMeasureMode();
    });

    const btnMeasureClear = document.getElementById('btnMeasureClear');
    if (btnMeasureClear) btnMeasureClear.addEventListener('click', () => {
        state.measurements = []; state.measurePoints = []; state.measurePreview = null;
        draw(); setStatus(t('status.measurementsCleared'));
    });

    const btnSelectFrame = document.getElementById('btnSelectFrame');
    if (btnSelectFrame) btnSelectFrame.addEventListener('click', () => {
        if (state.groupSelectMode) exitGroupSelectMode(); else enterGroupSelectMode();
    });

    const btnMarkRemnant = document.getElementById('btnMarkRemnant');
    if (btnMarkRemnant) btnMarkRemnant.addEventListener('click', () => {
        if (state.pendingEmptySelection) {
            const { sheetIdx, rect, w, h } = state.pendingEmptySelection;
            const sheet = state.sheets[sheetIdx];
            if (sheet) {
                if (!sheet.remnants) sheet.remnants = [];
                sheet.remnants.push({
                    type: 'manual', _manual: true, polygon: null,
                    rect: { ...rect }, area: w * h,
                    cut: { x1: rect.x1, y1: rect.y1, x2: rect.x2, y2: rect.y1 },
                    w, h,
                });
                state.pendingEmptySelection = null;
                setStatus(t('status.remnantCreated', { w: Math.round(w), h: Math.round(h) }));
                draw(); pushHistory(); return;
            }
        }
        if (state.remnantMode) exitRemnantMode(); else enterRemnantMode();
    });

    const btnClearRemnants = document.getElementById('btnClearRemnants');
    if (btnClearRemnants) btnClearRemnants.addEventListener('click', () => {
        if (confirm(t('confirm.clearManualRemnants'))) clearManualRemnants();
    });

    const btnSaveRemnant = document.getElementById('btnSaveRemnant');
    if (btnSaveRemnant) btnSaveRemnant.addEventListener('click', () => {
        saveRemnantDialog().catch(err => {
            console.error(err);
            alert(t('pv.ui.saveRemnantError', { msg: err.message }));
        });
    });

    const btnExportCsv = document.getElementById('btnExportCsv');
    if (btnExportCsv) {
        btnExportCsv.addEventListener('click', () => {
            exportSpecToCSV();
        });
    }

    // ═══ КНОПКА "ЗАДАНИЯ" ═══
    const btnOpenJobs = document.getElementById('btnOpenJobsModal');
    if (btnOpenJobs) {
        btnOpenJobs.addEventListener('click', openJobsModal);
    }
    
    const btnCloseJobs = document.getElementById('btnCloseJobsModal');
    if (btnCloseJobs) {
        btnCloseJobs.addEventListener('click', closeJobsModal);
    }
    
    const btnCloseJobs2 = document.getElementById('btnCloseJobsModal2');
    if (btnCloseJobs2) {
        btnCloseJobs2.addEventListener('click', closeJobsModal);
    }
    
    const btnCreateNewJob = document.getElementById('btnCreateNewJob');
    if (btnCreateNewJob) {
        btnCreateNewJob.addEventListener('click', () => {
            closeJobsModal();
            setTimeout(() => {
                document.getElementById('btnNewJob')?.click();
            }, 100);
        });
    }
}

function initToolbarButtons() {
    bindReportModal();
    bindToolButtons();
    bindDuplicateMode();
}

export function initUI() {
    initTopbarUI();
    initHelpTips();
    initStockCollapse();
    initToolbarButtons();
}
