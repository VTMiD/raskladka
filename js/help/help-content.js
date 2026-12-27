// js/help/help-content.js
import { t } from '../../i18n/i18n.js';

export const HELP_STYLES = `
  .help-table { width:100%; border-collapse:collapse; margin-top:10px; font-size:13px; }
  .help-table th { background:#eaf4ff; color:#004a99; text-align:left; padding:8px 10px; border:1px solid #c9e0f5; }
  .help-table td { padding:6px 10px; border:1px solid #e0e0e0; }
  .help-table tr:nth-child(even) { background:#fafafa; }
  .help-key { display:inline-block; background:#fff; border:1px solid #bbb; border-bottom-width:2px; border-radius:4px; padding:1px 6px; font-family:monospace; font-weight:bold; font-size:12px; color:#333; box-shadow:0 1px 0 rgba(0,0,0,0.1); }
  .help-tab-btn:hover { background:#eaf4ff !important; }
  .help-tab-btn.active { background:#fff !important; border-left-color:#004a99 !important; color:#004a99 !important; font-weight:bold; }
  .help-h2 { color:#004a99; font-size:16px; margin-top:0; margin-bottom:12px; border-bottom:2px solid #c9e0f5; padding-bottom:6px; }
  .help-h3 { color:#555; font-size:14px; margin:16px 0 6px; }
  .help-note { background:#fff8e1; border-left:4px solid #f0c419; padding:8px 12px; margin:10px 0; font-size:13px; color:#6a4c00; }
`;

// Шаблон строится функцией, чтобы t() вычислялся в момент вызова (язык уже инициализирован),
// а не при загрузке модуля.
export function getHelpHtmlTemplate() {
  return `
  <div class="modal-window" style="width:800px; max-width:95vw; height:650px; max-height:90vh;">
    <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99; display: flex; align-items: center; gap: 10px;">
      <span style="font-size:16px; flex: 1;">${t('hp.header', { app: t('app.title') })}</span>
      <button class="close-btn" id="btnCloseHelp" style="color:#004a99;font-size:20px;">✕</button>
    </div>
    <div class="modal-body" style="display:flex; padding:0; overflow:hidden;">
      <!-- Левое меню (вкладки) -->
      <div style="width:210px; background:#f5f7fa; border-right:1px solid #ddd; display:flex; flex-direction:column; flex-shrink:0; overflow-y: auto;">
        <button class="help-tab-btn active" data-tab="hotkeys" style="padding:10px 15px; text-align:left; background:#fff; border:none; border-bottom:1px solid #eee; cursor:pointer; font-size:13px; font-weight:bold; color:#004a99; border-left:4px solid #004a99;">${t('hp.tab.hotkeys')}</button>
        <button class="help-tab-btn" data-tab="basics" style="padding:10px 15px; text-align:left; background:transparent; border:none; border-bottom:1px solid #eee; cursor:pointer; font-size:13px; color:#333; border-left:4px solid transparent;">${t('hp.tab.basics')}</button>
        <button class="help-tab-btn" data-tab="topbar" style="padding:10px 15px; text-align:left; background:transparent; border:none; border-bottom:1px solid #eee; cursor:pointer; font-size:13px; color:#333; border-left:4px solid transparent;">${t('hp.tab.topbar')}</button>
        <button class="help-tab-btn" data-tab="stock" style="padding:10px 15px; text-align:left; background:transparent; border:none; border-bottom:1px solid #eee; cursor:pointer; font-size:13px; color:#333; border-left:4px solid transparent;">${t('hp.tab.stock')}</button>
        <button class="help-tab-btn" data-tab="tools" style="padding:10px 15px; text-align:left; background:transparent; border:none; border-bottom:1px solid #eee; cursor:pointer; font-size:13px; color:#333; border-left:4px solid transparent;">${t('menu.tools.btn')}</button>
        <button class="help-tab-btn" data-tab="jobs" style="padding:10px 15px; text-align:left; background:transparent; border:none; border-bottom:1px solid #eee; cursor:pointer; font-size:13px; color:#333; border-left:4px solid transparent;">${t('hp.tab.jobs')}</button>
        <button class="help-tab-btn" data-tab="gcode" style="padding:10px 15px; text-align:left; background:transparent; border:none; border-bottom:1px solid #eee; cursor:pointer; font-size:13px; color:#333; border-left:4px solid transparent;">${t('hp.tab.gcode')}</button>
      </div>
      
      <!-- Контент -->
      <div id="helpContent" style="flex:1; padding:20px; overflow-y:auto; font-size:14px; line-height:1.6; color:#333;">
        <!-- Сюда JS будет вставлять текст -->
      </div>
    </div>
  </div>
`;
}

export function renderContent(tabId) {
  const el = document.getElementById('helpContent');
  if (!el) return;

  if (tabId === 'hotkeys') {
    el.innerHTML = `
      <h2 class="help-h2">${t('hp.tab.hotkeys')}</h2>
      <table class="help-table">
        <thead><tr><th style="width:40%">${t('hp.hotkeys.colAction')}</th><th>${t('hp.hotkeys.colKey')}</th></tr></thead>
        <tbody>
          <tr><td>${t('hp.hotkeys.nest')}</td><td><span class="help-key">F7</span></td></tr>
          <tr><td>${t('hp.hotkeys.save')}</td><td><span class="help-key">Ctrl</span> + <span class="help-key">S</span></td></tr>
          <tr><td>${t('hp.hotkeys.open')}</td><td><span class="help-key">Ctrl</span> + <span class="help-key">O</span></td></tr>
          <tr><td>${t('hp.hotkeys.undo')}</td><td><span class="help-key">Ctrl</span> + <span class="help-key">Z</span></td></tr>
          <tr><td>${t('hp.hotkeys.redo')}</td><td><span class="help-key">Ctrl</span> + <span class="help-key">Shift</span> + <span class="help-key">Z</span> ${t('hp.key.or')} <span class="help-key">Ctrl</span> + <span class="help-key">Y</span></td></tr>
          <tr><td>${t('hp.hotkeys.showAll')}</td><td><span class="help-key">${t('hp.key.space')}</span></td></tr>
          <tr><td>${t('hp.hotkeys.rotate')}</td><td><span class="help-key">R</span></td></tr>
          <tr><td>${t('hp.hotkeys.mirror')}</td><td><span class="help-key">Z</span></td></tr>
          <tr><td>${t('hp.hotkeys.delete')}</td><td><span class="help-key">Delete</span> ${t('hp.key.or')} <span class="help-key">Backspace</span></td></tr>
          <tr><td>${t('hp.hotkeys.deselect')}</td><td><span class="help-key">Esc</span></td></tr>
          <tr><td>${t('hp.hotkeys.selectAll')}</td><td><span class="help-key">Ctrl</span> + <span class="help-key">A</span></td></tr>
          <tr><td>${t('hp.hotkeys.duplicate')}</td><td><span class="help-key">Ctrl</span> + <span class="help-key">D</span></td></tr>
          <tr><td>${t('hp.hotkeys.cycleParts')}</td><td><span class="help-key">Tab</span> ${t('hp.key.fwd')} / <span class="help-key">Shift</span> + <span class="help-key">Tab</span> ${t('hp.key.back')}</td></tr>
          <tr><td>${t('hp.hotkeys.moveArrows')}</td><td><span class="help-key">←</span> <span class="help-key">↑</span> <span class="help-key">→</span> <span class="help-key">↓</span> ${t('hp.key.fasterWith')}<span class="help-key">Shift</span>)</td></tr>
          <tr><td>${t('hp.hotkeys.zoom')}</td><td><span class="help-key">+</span> / <span class="help-key">-</span> ${t('hp.key.orWheel')}</td></tr>
          <tr><td>${t('hp.hotkeys.sheet123')}</td><td><span class="help-key">1</span> / <span class="help-key">2</span> / <span class="help-key">3</span></td></tr>
          <tr><td>${t('hp.hotkeys.gridStep')}</td><td><span class="help-key">Alt</span> ${t('hp.key.hold')}</td></tr>
          <tr><td>${t('hp.hotkeys.noSnap')}</td><td><span class="help-key">Shift</span> ${t('hp.key.hold')}</td></tr>
        </tbody>
      </table>
    `;
  } else if (tabId === 'basics') {
    el.innerHTML = `
      <h2 class="help-h2">${t('hp.tab.basics')}</h2>
      <p>${t('hp.basics.intro')}</p>
      
      <h3 class="help-h3">${t('hp.basics.loadParts')}</h3>
      <p>${t('hp.basics.loadPrefix')}<b>${t('hp.basics.addDxfBtn')}</b>${t('hp.basics.loadSuffix')}</p>
      
      <h3 class="help-h3">${t('hp.basics.sheetSetup')}</h3>
      <p>${t('hp.basics.sheetText')}</p>
      
      <h3 class="help-h3">${t('hp.basics.nesting')}</h3>
      <p>${t('hp.basics.nestPrefix')}<b>${t('hp.basics.nestBtn')}</b>${t('hp.basics.nestMid')}${t('hp.basics.unplacedBtn')}</p>
      
      <h3 class="help-h3">${t('hp.basics.canvas')}</h3>
      <ul>
        <li><b>${t('hp.basics.liClickPartB')}</b>${t('hp.basics.liClickPartT')}</li>
        <li><b>${t('hp.basics.liClickEmptyB')}</b>${t('hp.basics.liClickEmptyT')}</li>
        <li><b>${t('hp.basics.liRmbB')}</b>${t('hp.basics.liRmbT')}</li>
        <li><b>${t('hp.basics.liRmbMoveB')}</b>${t('hp.basics.liRmbMoveT')}</li>
        <li><b>${t('hp.basics.liWheelB')}</b>${t('hp.basics.liWheelT')}</li>
      </ul>
      
      <h3 class="help-h3">${t('hp.basics.jobs')}</h3>
      <p>${t('hp.basics.jobsPrefix')}<b>${t('hp.basics.jobsBtn')}</b>.</p>
      
      <h3 class="help-h3">${t('hp.basics.export')}</h3>
      <p>${t('hp.basics.exportText')}</p>
    `;
  } else if (tabId === 'topbar') {
    el.innerHTML = `
      <h2 class="help-h2">${t('hp.topbar.h2')}</h2>
      
      <table class="help-table">
        <thead><tr><th style="width:35%">${t('hp.topbar.colButton')}</th><th>${t('hp.topbar.colDesc')}</th></tr></thead>
        <tbody>
          <tr><td><b>${t('btn.nest')}</b></td><td>${t('hp.topbar.nestDesc')}<span class="help-key">F7</span>.</td></tr>
          <tr><td><b>${t('btn.nestRemnant')}</b></td><td>${t('hp.topbar.nestRemnantDesc')}</td></tr>
          <tr><td><b>${t('btn.autofit')}</b></td><td>${t('hp.topbar.autofitDesc')}</td></tr>
          <tr><td><b>${t('btn.remnants')}</b></td><td>${t('hp.topbar.remnantsDesc')}</td></tr>
          <tr><td><b>${t('btn.saveProject')}</b></td><td>${t('hp.topbar.saveProjectDesc')}<b>.dxfnest.json</b>.</td></tr>
          <tr><td><b>${t('btn.loadProject')}</b></td><td>${t('hp.topbar.loadProjectDesc')}</td></tr>
          <tr><td><b>${t('btn.exportDxf')}</b></td><td>${t('hp.topbar.exportAllDesc')}</td></tr>
          <tr><td><b>${t('btn.exportDxfSplit')}</b></td><td>${t('hp.topbar.exportSplitDesc')}</td></tr>
          <tr><td><b>${t('btn.shipment')}</b></td><td>${t('hp.topbar.shipmentDesc')}</td></tr>
          <tr><td><b>${t('btn.layers')}</b></td><td>${t('hp.topbar.layersDesc')}</td></tr>
          <tr><td><b>${t('btn.gcode')}</b></td><td>${t('hp.topbar.gcodeDesc')}</td></tr>
          <tr><td><b>${t('btn.reports')}</b></td><td>${t('hp.topbar.reportsDesc')}</td></tr>
          <tr><td><b>${t('btn.labels')}</b></td><td>${t('hp.topbar.labelsDesc')}</td></tr>
          <tr><td><b>${t('btn.info')}</b></td><td>${t('hp.topbar.infoDesc')}</td></tr>
        </tbody>
      </table>

      <h3 class="help-h3">${t('hp.topbar.row2')}</h3>
      <table class="help-table">
        <thead><tr><th style="width:35%">${t('hp.topbar.colButton')}</th><th>${t('hp.topbar.colDesc')}</th></tr></thead>
        <tbody>
          <tr><td><b>${t('btn.jobs')}</b></td><td>${t('hp.topbar.jobsDesc')}</td></tr>
          <tr><td><b>${t('btn.frame')}</b></td><td>${t('hp.topbar.frameDesc')}</td></tr>
          <tr><td><b>${t('btn.fix')}</b></td><td>${t('hp.topbar.fixDesc')}</td></tr>
          <tr><td><b>${t('btn.unfixAll')}</b></td><td>${t('hp.desc.unfixAll')}</td></tr>
          <tr><td><b>${t('btn.duplicate')}</b></td><td>${t('hp.topbar.duplicateDesc')}</td></tr>
          <tr><td><b>${t('btn.array')}</b></td><td>${t('hp.desc.array')}</td></tr>
          <tr><td><b>${t('btn.cut')}</b></td><td>${t('hp.desc.cut')}</td></tr>
          <tr><td><b>${t('btn.remnant')}</b></td><td>${t('hp.desc.remnant')}</td></tr>
          <tr><td><b>${t('btn.measure')}</b></td><td>${t('hp.topbar.measureDesc')}</td></tr>
        </tbody>
      </table>

      <h3 class="help-h3">${t('hp.topbar.row3')}</h3>
      <table class="help-table">
        <thead><tr><th style="width:35%">${t('hp.topbar.colButtonField')}</th><th>${t('hp.topbar.colDesc')}</th></tr></thead>
        <tbody>
          <tr><td><b>${t('hp.topbar.shiftCell')}</b></td><td>${t('hp.topbar.shiftDesc')}</td></tr>
          <tr><td><b>${t('reportPanel.finance')}</b></td><td>${t('hp.topbar.financeDesc')}</td></tr>
          <tr><td><b>${t('ui.statusLogModalTitle')}</b></td><td>${t('hp.topbar.historyDesc')}</td></tr>
          <tr><td><b>${t('hp.topbar.settingsCell')}</b></td><td>${t('hp.topbar.settingsDesc')}</td></tr>
        </tbody>
      </table>
    `;
  } else if (tabId === 'stock') {
    el.innerHTML = `
      <h2 class="help-h2">${t('hp.tab.stock')}</h2>
      <p>${t('hp.stock.intro')}</p>
      
      <h3 class="help-h3">${t('hp.stock.profile')}</h3>
      <p>${t('hp.stock.profileDesc')}</p>
      
      <h3 class="help-h3">${t('hp.stock.xy')}</h3>
      <p>${t('hp.stock.xyDesc')}</p>
      
      <h3 class="help-h3">${t('stock.thickness')}</h3>
      <p>${t('hp.stock.thicknessDesc')}</p>
      
      <h3 class="help-h3">${t('stock.density')}</h3>
      <p>${t('hp.stock.densityDesc')}</p>
      
      <h3 class="help-h3">${t('stock.edge')}</h3>
      <p>${t('hp.stock.edgeDesc')}</p>
      
      <h3 class="help-h3">${t('stock.kerf')}</h3>
      <p>${t('stock.kerfHelp')}</p>
      
      <h3 class="help-h3">${t('stock.gap')}</h3>
      <p>${t('hp.stock.gapDesc')}</p>
      
      <h3 class="help-h3">${t('stock.snap')}</h3>
      <p>${t('hp.stock.snapDesc')}</p>
      
      <h3 class="help-h3">${t('stock.gridStep')}</h3>
      <p>${t('hp.stock.gridStepDesc')}</p>
      
      <h3 class="help-h3">${t('stock.rot')}</h3>
      <p>${t('hp.stock.rotDesc')}</p>
      
      <h3 class="help-h3">${t('stock.strategy')}</h3>
      <p>${t('hp.stock.strategyDesc')}</p>
      
      <h3 class="help-h3">${t('stock.maxSheets')}</h3>
      <p>${t('hp.stock.maxSheetsDesc')}</p>
      
      <h3 class="help-h3">${t('stock.remnantOn')}</h3>
      <p>${t('hp.stock.remnantOnDesc')}</p>
    `;
  } else if (tabId === 'tools') {
    el.innerHTML = `
      <h2 class="help-h2">${t('menu.tools.btn')}</h2>
      <h3 class="help-h3">${t('btn.frame')}</h3>
      <p>${t('hp.tools.frameDesc')}</p>
      <h3 class="help-h3">${t('btn.fix')}</h3>
      <p>${t('hp.tools.fixDesc')}</p>
      <h3 class="help-h3">${t('btn.unfixAll')}</h3>
      <p>${t('hp.desc.unfixAll')}</p>
      <h3 class="help-h3">${t('btn.duplicate')}</h3>
      <p>${t('hp.tools.duplicateDesc')}</p>
      <h3 class="help-h3">${t('btn.array')}</h3>
      <p>${t('hp.desc.array')}</p>
      <h3 class="help-h3">${t('btn.cut')}</h3>
      <p>${t('hp.desc.cut')}</p>
      <h3 class="help-h3">${t('btn.remnant')}</h3>
      <p>${t('hp.desc.remnant')}</p>
      <h3 class="help-h3">${t('btn.measure')}</h3>
      <p>${t('hp.tools.measureDesc')}</p>
    `;
  } else if (tabId === 'jobs') {
    el.innerHTML = `
      <h2 class="help-h2">${t('hp.tab.jobs')}</h2>
      <h3 class="help-h3">${t('hp.jobs.switchH')}</h3>
      <p>${t('hp.jobs.switchP')}</p>
      <h3 class="help-h3">${t('hp.jobs.createH')}</h3>
      <p>${t('hp.jobs.createP')}</p>
      <h3 class="help-h3">${t('hp.jobs.moveH')}</h3>
      <p>${t('hp.jobs.moveP')}</p>
      <h3 class="help-h3">${t('hp.jobs.searchH')}</h3>
      <p>${t('hp.jobs.searchP')}</p>
    `;
  } else if (tabId === 'gcode') {
    el.innerHTML = `
      <h2 class="help-h2">${t('hp.gcode.h2')}</h2>
      <h3 class="help-h3">${t('hp.gcode.exportH')}</h3>
      <p>${t('hp.gcode.exportP')}</p>
      <h3 class="help-h3">${t('hp.gcode.paramsH')}</h3>
      <ul>
        <li>${t('hp.gcode.feed')}</li>
        <li>${t('hp.gcode.kerf')}</li>
        <li>${t('hp.gcode.leadIn')}</li>
        <li>${t('gcode.useTsp')}</li>
        <li>${t('gcode.cutCw')} / ${t('gcode.partByPart')}</li>
      </ul>
      <h3 class="help-h3">${t('hp.gcode.slowPierceH')}</h3>
      <p>${t('hp.gcode.slowPierceP')}</p>
      <h3 class="help-h3">${t('hp.gcode.bridgesH')}</h3>
      <p>${t('hp.gcode.bridgesP')}</p>
      <h3 class="help-h3">${t('hp.gcode.simH')}</h3>
      <p>${t('hp.gcode.simP')}</p>
    `;
  }
}