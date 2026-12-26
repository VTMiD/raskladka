// js/dialogs/menus.js
import { state } from '../state.js';
import { askFileNameWithPath, makeDestinationHint, setStatus, isServerAvailable } from '../utils.js';
import { createDropdownMenu } from '../ui.js';
import { buildReportHtml, buildLayoutHtml, doPrint } from '../report/report.js';
import { buildLabelsHtml, buildSheetLabelsHtml, buildRemnantLabelsHtml } from '../report/labels.js';
import { buildSpecificationHtml } from '../report/spec.js';
import { getCurrentProjectName, buildDefaultFileName } from '../project-io.js';
import { t } from '../../i18n/i18n.js';

import { ensureProjectSaved, openSaveProjectDialog, loadProjectFromServer, openQrProjectDialog, openProjectPicker } from './project-manager.js';
import { saveReportToFolder } from './pdf-maker.js';
import { openQrScanner } from './qr-scanner.js';
import { openImportListModal } from './import-list.js';

function formatProjectNameReadable(name) {
  if (!name) return '';
  let clean = String(name).replace(/\.dxfnest\.json$/i, '').replace(/\.json$/i, '');
  if (!clean.includes(' ')) {
    const m = clean.match(/^(PR\d+)(D\d+)(Sm\d+)(L\d+)?(T[\d.]+)?(Dt\d+)?$/i);
    if (m) {
      return [m[1], m[2], m[3], m[4], m[5], m[6]].filter(Boolean).join(' ');
    }
  }
  return clean;
}

function makeDefaultReportName(prefix) {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${prefix}_${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;
}

function makeProjectReportName(prefix) {
    let projectName = '';
    try {
        projectName = typeof getCurrentProjectName === 'function' ? getCurrentProjectName() : '';
        if (!projectName && typeof buildDefaultFileName === 'function') projectName = buildDefaultFileName();
    } catch (_) {}

    const mDef = String(projectName || '').match(/^PR(\d+)(.+)\.dxfnest\.json$/i);
    if (mDef) return `${prefix}_Pr${mDef[1]}${mDef[2]}`;

    const base = String(projectName || '').replace(/\.dxfnest\.json$/i, '').replace(/\.json$/i, '');
    if (base) {
        const d = new Date();
        const p = n => String(n).padStart(2, '0');
        const dateStr = `${p(d.getDate())}-${p(d.getMonth()+1)}-${d.getFullYear()}`;
        return `${prefix}_${base}_${dateStr}`;
    }

    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${prefix}_${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;
}

function setupReports() {
    const oldModal = document.getElementById('reportsChoiceModal');
    if (oldModal) oldModal.style.display = 'none';
    const btn = document.getElementById('btnOpenReportsMenu');
    if (!btn) return;

    createDropdownMenu({
        id: 'reportsDropdown',
        triggerBtn: btn,
        items: [
            { action: 'save-map-pdf',    icon: '📄', title: t('menu.reports.saveMapPdf'), desc: t('menu.reports.toProjectReports') },
            { action: 'save-report-pdf', icon: '📄', title: t('menu.reports.saveReportPdf'), desc: t('menu.reports.toProjectReports') },
            { action: 'save-spec-pdf',   icon: '📊', title: t('menu.reports.saveSpecPdf'), desc: t('menu.reports.toProjectReports') },
            { type: 'sep' },
            { action: 'print-layout', icon: '🖨', title: t('menu.reports.printMap'), desc: t('menu.reports.printDialog') },
            { action: 'print-report', icon: '🖨', title: t('menu.reports.printReport'), desc: t('menu.reports.printDialog') },
            { action: 'print-spec',   icon: '🖨', title: t('menu.reports.printSpec'), desc: t('menu.reports.printDialog') },
            { type: 'sep' },
            { action: 'save-map-jpg',    icon: '🖼', title: t('menu.reports.saveMapJpg'), desc: t('menu.reports.saveMapJpgDesc') },
            { action: 'save-report-jpg', icon: '🖼', title: t('menu.reports.saveReportJpg'), desc: t('menu.reports.saveReportJpgDesc') },
            { type: 'sep' },
            { action: 'save-player-html', icon: '🎬', title: t('menu.reports.savePlayerHtml'), desc: t('menu.reports.savePlayerHtmlDesc') },
            { action: 'export-csv', icon: '📊', title: t('menu.reports.exportCsv'), desc: t('menu.reports.exportCsvDesc') },
            { type: 'sep' },
            { action: 'print-remnants', icon: '📦', title: t('menu.reports.printRemnants'), desc: t('menu.reports.printRemnantsDesc') },
            { action: 'save-remnants-pdf', icon: '📄', title: t('menu.reports.saveRemnantsPdf'), desc: t('menu.reports.toRemnantsReports') },
        ],
        onAction: async (action) => {
            if (action === 'save-map-pdf') {
                if (!state.sheets.length) { alert(t('alert.nestFirst')); return; }
                await ensureProjectSaved();
                const html = await buildLayoutHtml({ includeSpec: false });
                await saveReportToFolder({
                    key: null, defaultName: makeProjectReportName('KartaRs'), dialogTitle: t('menu.reports.dialogSaveMapPdf'),
                    html, orientation: 'landscape', category: 'projects', subfolder: 'Отчеты',
                    destinationHint: makeDestinationHint('projects', 'Отчеты'),
                });
            } else if (action === 'save-report-pdf') {
                if (!state.parts.length) { alert(t('alert.addPartsFirst')); return; }
                await ensureProjectSaved();
                const html = await buildReportHtml();
                await saveReportToFolder({
                    key: null, defaultName: makeProjectReportName('OtchetRS'), dialogTitle: t('menu.reports.dialogSaveReportPdf'),
                    html, orientation: 'portrait', category: 'projects', subfolder: 'Отчеты',
                    destinationHint: makeDestinationHint('projects', 'Отчеты'),
                });
            } else if (action === 'save-spec-pdf') {
                if (!state.parts.length) { alert(t('alert.addPartsFirst')); return; }
                await ensureProjectSaved();
                const html = await buildSpecificationHtml();
                await saveReportToFolder({
                    key: null, defaultName: makeProjectReportName('Spec'), dialogTitle: t('menu.reports.dialogSaveSpecPdf'),
                    html, orientation: 'portrait', category: 'projects', subfolder: 'Отчеты',
                    destinationHint: makeDestinationHint('projects', 'Отчеты'),
                });
            } else if (action === 'print-layout') {
                if (!state.sheets.length) { alert(t('alert.nestFirst')); return; }
                await ensureProjectSaved();
                const html = await buildLayoutHtml({ includeSpec: false });
                const name = await askFileNameWithPath({ title: t('menu.reports.dialogPrintMap'), defaultName: makeProjectReportName('KartaRs'), saveLabel: t('menu.reports.printBtn') });
                if (!name) return;
                doPrint(html, 'landscape', name);
            } else if (action === 'print-report') {
                if (!state.parts.length) { alert(t('alert.addPartsFirst')); return; }
                if (!state.sheets.length && !confirm(t('confirm.printReportNoNesting'))) return;
                await ensureProjectSaved();
                const html = await buildReportHtml();
                const name = await askFileNameWithPath({ title: t('menu.reports.dialogPrintReport'), defaultName: makeProjectReportName('OtchetRS'), saveLabel: t('menu.reports.printBtn') });
                if (!name) return;
                doPrint(html, 'portrait', name);
            } else if (action === 'print-spec') {
                if (!state.parts.length) { alert(t('alert.addPartsFirst')); return; }
                const html = await buildSpecificationHtml();
                const name = await askFileNameWithPath({ title: t('menu.reports.dialogPrintSpec'), defaultName: makeProjectReportName('Spec'), saveLabel: t('menu.reports.printBtn') });
                if (!name) return;
                doPrint(html, 'portrait', name);
            } else if (action === 'save-map-jpg') {
                await ensureProjectSaved();
                const oldBtn = document.getElementById('btnSaveJpgSheets'); if (oldBtn) oldBtn.click();
            } else if (action === 'save-report-jpg') {
                await ensureProjectSaved();
                const oldBtn = document.getElementById('btnSaveHtml'); if (oldBtn) oldBtn.click();
            } else if (action === 'save-player-html') {
                if (!state.sheets.length) { alert(t('alert.nestFirst')); return; }
                import('../../GsCAM/export-player.js').then(m => {
                    const projName = makeProjectReportName('Player').replace(/[^a-zA-Z0-9_\-]/g, '_');
                    m.downloadPlayerHtmlForSheet(0, { projectBase: projName, theme: localStorage.getItem('raskladka.theme') || 'default' });
                    setStatus(t('status.playerDownloaded'));
                });
            } else if (action === 'export-csv') {
                import('../report/report-csv.js').then(m => m.exportSpecToCSV());
            } else if (action === 'print-remnants') {
                const { buildRemnantsReportHtml } = await import('../report/report.js');

                const modal = document.createElement('div');
                modal.className = 'modal-overlay active';
                modal.innerHTML = `
                  <div class="modal-window" style="width:420px">
                    <div class="modal-header" style="background:#eaf9ec;border-bottom-color:#9ed5a4;color:#1a6a25">
                      <span>${t('menu.reports.modalPrintRemnantsTitle')}</span>
                      <button class="close-btn" id="prClose" style="color:#1a6a25">✕</button>
                    </div>
                    <div class="modal-body">
                      <div style="display:flex; flex-direction:column; gap:10px;">
                        <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:14px;">
                          <input type="checkbox" id="prSheets" checked> ${t('menu.reports.modalSheets')}
                        </label>
                        <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:14px;">
                          <input type="checkbox" id="prActive" checked> ${t('menu.reports.modalActive')}
                        </label>
                        <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:14px;">
                          <input type="checkbox" id="prArchive"> ${t('menu.reports.modalArchive')}
                        </label>
                      </div>
                    </div>
                    <div class="modal-footer">
                      <button id="prPrint" class="primary">${t('menu.reports.printBtn')}</button>
                      <button id="prCancel">${t('common.cancel')}</button>
                    </div>
                  </div>
                `;
                document.body.appendChild(modal);
                const close = () => modal.remove();
                modal.querySelector('#prClose').onclick = close;
                modal.querySelector('#prCancel').onclick = close;
                modal.addEventListener('click', e => { if (e.target === modal) close(); });

                modal.querySelector('#prPrint').onclick = async () => {
                    const includeSheets = modal.querySelector('#prSheets').checked;
                    const includeActive = modal.querySelector('#prActive').checked;
                    const includeArchive = modal.querySelector('#prArchive').checked;
                    if (!includeSheets && !includeActive && !includeArchive) {
                        alert(t('menu.reports.alertSelectAtLeastOne'));
                        return;
                    }
                    close();
                    const html = await buildRemnantsReportHtml({ includeSheets, includeActive, includeArchive });
                    const d = new Date();
                    const pad = n => String(n).padStart(2, '0');
                    const dateStr = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
                    const name = await askFileNameWithPath({
                        title: t('menu.reports.dialogPrintRemnants'),
                        defaultName: t('menu.reports.defaultRemnantsName', { date: dateStr }),
                        saveLabel: t('menu.reports.printBtn'),
                    });
                    if (name) doPrint(html, 'portrait', name);
                };
            } else if (action === 'save-remnants-pdf') {
                const { buildRemnantsReportHtml } = await import('../report/report.js');
                const d = new Date();
                const pad = n => String(n).padStart(2, '0');
                const dateStr = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;

                const html = await buildRemnantsReportHtml({ includeSheets: true, includeActive: true, includeArchive: true });
                await saveReportToFolder({
                    key: null,
                    defaultName: t('menu.reports.defaultRemnantsName', { date: dateStr }),
                    dialogTitle: t('menu.reports.dialogSaveRemnantsPdf'),
                    html,
                    orientation: 'portrait',
                    category: 'remnants',
                    subfolder: 'Отчеты',
                    destinationHint: makeDestinationHint('remnants', 'Отчеты'),
                });
            }
        },
    });
}

function setupExport() {
    const oldBtnAll = document.getElementById('btnExport');
    const oldBtnSplit = document.getElementById('btnExportSplit');
    if (!oldBtnAll || !oldBtnSplit) return;
    oldBtnAll.style.display = 'none'; oldBtnSplit.style.display = 'none';

    const newBtn = document.createElement('button');
    newBtn.id = 'btnExportMenu'; newBtn.textContent = t('menu.export.btn');
    newBtn.title = t('menu.export.title');
    oldBtnAll.parentNode.insertBefore(newBtn, oldBtnAll);

    createDropdownMenu({
        id: 'exportDropdown', triggerBtn: newBtn,
        items: [
            { action: 'export-split', icon: '📄', title: t('menu.export.split'), desc: t('menu.export.splitDesc') },
            { action: 'export-all', icon: '🗂', title: t('menu.export.all'), desc: t('menu.export.allDesc') },
        ],
        onAction: (action) => {
            if (action === 'export-all') oldBtnAll.click();
            else if (action === 'export-split') oldBtnSplit.click();
        },
    });
}

function setupLabels() {
    const oldModal = document.getElementById('labelsChoiceModal');
    if (oldModal) oldModal.style.display = 'none';
    const btn = document.getElementById('btnPrintLabels');
    if (!btn) return;
    const newBtn = btn.cloneNode(true);
    newBtn.id = 'btnPrintLabelsMenu'; newBtn.textContent = t('btn.labels');
    btn.parentNode.replaceChild(newBtn, btn);

    createDropdownMenu({
        id: 'labelsDropdown', triggerBtn: newBtn,
        items: [
            { action: 'save-parts-labels-pdf', icon: '📄', title: t('menu.labels.savePartsPdf'), desc: t('menu.labels.toPartsReports') },
            { action: 'save-sheets-labels-pdf', icon: '📄', title: t('menu.labels.saveSheetsPdf'), desc: t('menu.labels.toSheetsReports') },
            { action: 'save-remnants-labels-pdf', icon: '📄', title: t('menu.labels.saveRemnantsPdf'), desc: t('menu.labels.toRemnantsReports') },
            { type: 'sep' },
            { action: 'print-parts-labels', icon: '🖨', title: t('menu.labels.printParts'), desc: t('menu.reports.printDialog') },
            { action: 'print-sheets-labels', icon: '🖨', title: t('menu.labels.printSheets'), desc: t('menu.reports.printDialog') },
            { action: 'print-remnants-labels', icon: '🖨', title: t('menu.labels.printRemnants'), desc: t('menu.reports.printDialog') },
        ],
        onAction: async (action) => {
            if (action === 'save-parts-labels-pdf') {
                if (!state.parts.length) { alert(t('alert.addPartsFirst')); return; }
                const html = await buildLabelsHtml();
                await saveReportToFolder({ key: 'labelsParts', defaultName: makeDefaultReportName(t('menu.labels.defaultPartsPrefix')), dialogTitle: t('menu.labels.dialogSavePartsPdf'), html, orientation: 'portrait', category: 'parts', subfolder: 'Отчеты', destinationHint: makeDestinationHint('parts', 'Отчеты') });
            } else if (action === 'save-sheets-labels-pdf') {
                if (!state.sheets.length) { alert(t('alert.nestFirst')); return; }
                const html = await buildSheetLabelsHtml();
                await saveReportToFolder({ key: 'labelsSheets', defaultName: makeDefaultReportName(t('menu.labels.defaultSheetsPrefix')), dialogTitle: t('menu.labels.dialogSaveSheetsPdf'), html, orientation: 'portrait', category: 'sheets', subfolder: 'Отчеты', destinationHint: makeDestinationHint('sheets', 'Отчеты') });
            } else if (action === 'save-remnants-labels-pdf') {
                if (!state.sheets.length) { alert(t('alert.nestFirst')); return; }
                const html = await buildRemnantLabelsHtml();
                await saveReportToFolder({ key: 'labelsRemnants', defaultName: makeDefaultReportName(t('menu.labels.defaultRemnantsPrefix')), dialogTitle: t('menu.labels.dialogSaveRemnantsPdf'), html, orientation: 'portrait', category: 'remnants', subfolder: 'Отчеты', destinationHint: makeDestinationHint('remnants', 'Отчеты') });
            } else if (action === 'print-parts-labels') {
                if (!state.parts.length) { alert(t('alert.addPartsFirst')); return; }
                const html = await buildLabelsHtml();
                const name = await askFileNameWithPath({ title: t('menu.labels.dialogPrintParts'), defaultName: makeDefaultReportName(t('menu.labels.defaultPartsPrefix')), storageKey: 'labelsParts', saveLabel: t('menu.reports.printBtn') });
                if (name) doPrint(html, 'portrait', name);
            } else if (action === 'print-sheets-labels') {
                if (!state.sheets.length) { alert(t('alert.nestFirst')); return; }
                const html = await buildSheetLabelsHtml();
                const name = await askFileNameWithPath({ title: t('menu.labels.dialogPrintSheets'), defaultName: makeDefaultReportName(t('menu.labels.defaultSheetsPrefix')), storageKey: 'labelsSheets', saveLabel: t('menu.reports.printBtn') });
                if (name) doPrint(html, 'portrait', name);
            } else if (action === 'print-remnants-labels') {
                if (!state.sheets.length) { alert(t('alert.nestFirst')); return; }
                const html = await buildRemnantLabelsHtml();
                const name = await askFileNameWithPath({ title: t('menu.labels.dialogPrintRemnants'), defaultName: makeDefaultReportName(t('menu.labels.defaultRemnantsPrefix')), storageKey: 'labelsRemnants', saveLabel: t('menu.reports.printBtn') });
                if (name) doPrint(html, 'portrait', name);
            }
        },
    });
}

async function setupProject() {
    const btnSave = document.getElementById('btnSaveProject');
    const btnLoad = document.getElementById('btnLoadProject');
    if (!btnSave || !btnLoad) return;
    btnSave.style.display = 'none'; btnLoad.style.display = 'none';

    const newBtn = document.createElement('button');
    newBtn.id = 'btnProjectMenu';
    newBtn.textContent = t('menu.project.btn');
    newBtn.title = t('menu.project.title');
    btnSave.parentNode.insertBefore(newBtn, btnSave);

    let recentItems = [];
    if (isServerAvailable()) {
        try {
            const res = await fetch('/api/list-projects');
            const data = await res.json();
            if (data.ok && data.files) {
                for (const f of data.files.slice(0, 5)) {
                    const prettyName = formatProjectNameReadable(f.name);
                    recentItems.push({
                      action: `load-${f.name}`,
                      icon: '🕒',
                      title: prettyName,
                      desc: ''
                    });
                }
            }
        } catch (e) {
            console.warn('[menus] Не удалось загрузить список проектов:', e);
        }
    }

    const items = [
        { action: 'load', icon: '📂', title: t('menu.project.open'), desc: t('menu.project.openDesc') },
        { action: 'save', icon: '💾', title: t('menu.project.save'), desc: t('menu.project.saveDesc'), hotkey: 'Ctrl+S' },
    ];

    if (recentItems.length) {
        items.push({ type: 'sep' });
        items.push({ action: 'noop', icon: '📌', title: t('menu.project.recent'), desc: '', disabled: true });
        items.push(...recentItems);
    }

    items.push({ type: 'sep' });
    items.push({ action: 'qr-project', icon: '📱', title: t('menu.project.qr'), desc: t('menu.project.qrDesc') });

    createDropdownMenu({
        id: 'projectDropdown', triggerBtn: newBtn, items: items,
        onAction: (action) => {
            if (action === 'save') openSaveProjectDialog(btnSave);
            else if (action === 'load') {
                import('./project-manager.js').then(m => m.openProjectPicker());
            }
            else if (action === 'qr-project') openQrProjectDialog();
            else if (action.startsWith('load-')) {
                const fname = action.replace('load-', '');
                setStatus(t('status.loadingProject', { name: fname }));
                const dummyEl = document.createElement('div');
                dummyEl.style.display = 'none';
                document.body.appendChild(dummyEl);
                loadProjectFromServer(fname, dummyEl).then(() => dummyEl.remove());
            }
        },
    });
}

function setupTools() {
    const btnAutofit = document.getElementById('btnOpenAutofit');
    const btnCatalog = document.getElementById('btnOpenRemnantCatalog');
    const btnInfo = document.getElementById('btnOpenReport');
    if (!btnAutofit || !btnCatalog || !btnInfo) return;

    btnAutofit.style.display = 'none'; btnCatalog.style.display = 'none';

    const newBtn = document.createElement('button');
    newBtn.id = 'btnToolsMenu'; newBtn.textContent = t('menu.tools.btn');
    newBtn.title = t('menu.tools.title');
    btnInfo.parentNode.insertBefore(newBtn, btnInfo);

    createDropdownMenu({
        id: 'toolsDropdown', triggerBtn: newBtn,
        items: [
            { action: 'scan-qr', icon: '📷', title: t('menu.tools.scanQr'), desc: t('menu.tools.scanQrDesc'), hotkey: 'Ctrl+Q' },
            { action: 'import-list', icon: '📋', title: t('menu.tools.importList'), desc: t('menu.tools.importListDesc') },
            { type: 'sep' },
            { action: 'autofit', icon: '🎯', title: t('menu.tools.autofit'), desc: t('menu.tools.autofitDesc') },
            { action: 'catalog', icon: '📚', title: t('menu.tools.catalog'), desc: t('menu.tools.catalogDesc') },
            { action: 'shipment', icon: '📦', title: t('menu.tools.shipment'), desc: t('menu.tools.shipmentDesc') },
            { action: 'toggle-names', icon: '🔤', title: t('menu.tools.toggleNames'), desc: t('menu.tools.toggleNamesDesc'), type: 'checkbox', checked: state.showNames !== false },
            { action: 'toggle-cut-order', icon: '🔢', title: t('menu.tools.toggleCutOrder'), desc: t('menu.tools.toggleCutOrderDesc'), type: 'checkbox', checked: state.showCutOrder !== false },
        ],
        onAction: (action, isChecked) => {
            if (action === 'scan-qr') openQrScanner();
            else if (action === 'import-list') openImportListModal();
            else if (action === 'autofit') btnAutofit.click();
            else if (action === 'catalog') {
                import('../remnants/remnant-picker.js').then(m => m.openRemnantPicker());
            }
            else if (action === 'shipment') import('../../GsCAM/shipment.js').then(m => m.openShipmentModal());
            else if (action === 'toggle-names') { state.showNames = isChecked; import('../canvas.js').then(m => m.draw()); }
            else if (action === 'toggle-cut-order') { state.showCutOrder = isChecked; import('../canvas.js').then(m => m.draw()); }
        },
    });
}

export function setupMenus() {
    setupReports();
    setupExport();
    setupLabels();
    setupProject();
    setupTools();
}
