// js/main.js — точка входа.
import { $, sleep, setStatus, probeServer, applyServerGating, isServerAvailable } from './utils.js';
import { state, createJob, getActiveJob, HAS_OPEN_PICKER } from './state.js';
import { readParams } from './params.js';
import { nest, computeRemnants } from './nesting.js';
import { nestGA } from './nesting-ga.js';
import { draw, resetCamera } from './canvas.js';
import { updateReport } from './report/report.js';
import { refreshPartsStatus } from './part-status.js';
import { pushHistory, bindHistoryUI, initHistory } from './history.js';
import { collectFixedSeeds, buildPoolParts } from './fixing.js';
import { showProgress, hideProgress, setProgress, isCancelRequested } from './progress.js';
import { bindCutUI } from './canvas-cut.js';
import {
  loadProfiles, getActiveProfile, applyParams, renderProfileSelect,
  bindProfileUI, updateGaParamsUI, updateStockDxfUI, updateStockMiniInfo,
} from './params.js';
import { bindPartsUI, bindJobUI, renderPartsTable, renderJobSelect, openJobsModal } from './parts.js';
import { bindAutofitUI } from './autofit.js';
import { bindDxfExportUI } from './dxf-export.js';
import { bindExportsUI } from './exports.js';
import { bindArrayUI } from './array.js';
import { bindFixingUI } from './fixing.js';
import { bindRemnantCatalogUI } from './remnant-catalog.js';
import { initProjectIO } from './project-io.js';
import { initAutosave } from './autosave.js';
import { initUI, syncSavedPathsToServer } from './ui.js';
import { initDialogs } from './dialogs/dialogs.js'; 
import { installProjectHooks } from './project-hooks.js';
import { bindLayersUI } from './layers.js';
import { initSplash } from './splash.js';
import { initHelp } from './help/help.js';

import { bindRemnantPickerUI } from './remnants/remnant-picker.js';
import { saveRemnantToDisk } from './canvas-remnant.js';
import { initPwa } from '../pwa/install.js';
import { initI18n, getLang, setLang, t } from '../i18n/i18n.js';
import { assignCutOrderAllSheets } from './cut-order.js';

function initNestRunner() {
  const btnNest = $('btnNest');
  if (!btnNest) return;
  btnNest.title = t('btn.nestTitle');

  btnNest.addEventListener('click', async () => {
    if (!state.parts.length) { alert(t('alert.addDxfFirst')); return; }
    if (state.sheets.some(sh => sh.cuts && sh.cuts.length)) {
      if (!confirm(t('confirm.clearCutsOnNest'))) return;
    }

    const originalText = btnNest.textContent;
    btnNest.disabled = true;
    btnNest.textContent = '⏳ 0%';
    setStatus('');
    setProgress(0, t('progress.sub'));
    showProgress();
    await sleep(60);

    try {
      const params = readParams();
      const t0 = performance.now();
      const seeds = collectFixedSeeds();
      const hasFixed = seeds.some(s => s.placed.length > 0);
      const nestParts = hasFixed ? buildPoolParts(seeds) : state.parts;
      const shouldStop = () => isCancelRequested();

      const onProg = (pct, txt) => {
        setProgress(pct, txt);
        if (pct < 1) btnNest.textContent = `⏳ ${Math.round(pct * 100)}%`;
        else btnNest.textContent = originalText;
      };

      let result;
      if (params.strategy === 'genetic' && !hasFixed) {
        result = await nestGA(state.parts, params, onProg, shouldStop);
      } else {
        const strategy = params.strategy === 'genetic' ? 'area' : params.strategy;
        result = await nest(nestParts, params, onProg, strategy, seeds.length ? seeds : undefined, shouldStop);
      }

      if ((result && result.cancelled) || isCancelRequested()) {
        setStatus(t('status.nestCancelled'));
        return;
      }

      const { sheets, unplaced } = result;
      computeRemnants(sheets, params);
      const dt = (performance.now() - t0).toFixed(0);

      state.sheets = sheets;
      // Синхронно до draw(), иначе номера резов рисуются по старому _cutOrder
      assignCutOrderAllSheets();
      state.selectedPart = null;
      state.selectedParts = [];
      state.measurements = [];
      state.measurePoints = [];
      state.measurePreview = null;
      state.cutMode = false;
      state.cutPoints = [];
      state.cutPreview = null;
      state.remnantMode = false;
      state.remnantPreview = null;
      state.pendingEmptySelection = null;

      resetCamera();
      const job = getActiveJob();
      if (job) job.paramsSnapshot = { ...params };

      setProgress(1, t('progress.done'));
      updateReport(unplaced, dt);

      const stratInfo = result.strategyUsed ? ` · ${result.strategyUsed}` : '';
      const placedTotal = sheets.reduce((s, sh) => s + sh.placed.length, 0);
      const baseMsg = unplaced.length
          ? t('status.nestDoneUnplaced', { n: unplaced.length, max: params.maxSheets })
          : t('status.nestDone', { placed: placedTotal, sheets: sheets.length });
      setStatus(baseMsg + stratInfo);

      draw();
      refreshPartsStatus();
      await sleep(250);
      pushHistory();
    } catch (err) {
      setStatus('');
      alert(t('status.error', { msg: err.message }));
    } finally {
      hideProgress();
      btnNest.disabled = false;
      btnNest.textContent = originalText;
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'F7') return;
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'textarea' || (e.target && e.target.isContentEditable)) return;
    e.preventDefault();
    if (btnNest && !btnNest.disabled) btnNest.click();
  });
}

function safeBind(name, fn) {
  try { fn(); console.log(`[init] ✓ ${name}`); }
  catch (e) { console.error(`[init] ✗ ${name}:`, e); }
}

try {
  loadProfiles();
  const initP = getActiveProfile();
  if (initP) { try { applyParams(initP.params); } catch (_) {} }
  renderProfileSelect();
} catch (e) { console.error('Ошибка инициализации профилей:', e); }

if (!state.jobs.length) createJob(t('job.defaultName', { n: 1 }));
try { initHistory(); } catch (e) { console.error('initHistory:', e); }

safeBind('bindProfileUI',        bindProfileUI);
safeBind('bindPartsUI',          bindPartsUI);
safeBind('bindJobUI',            bindJobUI);
safeBind('bindAutofitUI',        bindAutofitUI);
safeBind('bindDxfExportUI',      bindDxfExportUI);
safeBind('bindExportsUI',        bindExportsUI);
safeBind('bindArrayUI',          bindArrayUI);
safeBind('bindFixingUI',         bindFixingUI);
safeBind('bindRemnantCatalogUI', bindRemnantCatalogUI);
safeBind('bindRemnantPickerUI',  bindRemnantPickerUI);
safeBind('bindLayersUI',         bindLayersUI);
safeBind('initUI',               initUI);
safeBind('initDialogs',          initDialogs);
safeBind('initNestRunner',       initNestRunner);
safeBind('installProjectHooks',  installProjectHooks);
safeBind('initProjectIO',        initProjectIO);
safeBind('initAutosave',         initAutosave);
safeBind('bindHistoryUI',        bindHistoryUI);
safeBind('bindCutUI',            bindCutUI);
safeBind('initHelp',             initHelp);

try { updateGaParamsUI(); } catch (_) {}
try { updateStockDxfUI(); } catch (_) {}
try { updateStockMiniInfo(); } catch (_) {}

import('../GsCAM/uicam.js')
  .then(m => { if (m && typeof m.bindGsCamUI === 'function') m.bindGsCamUI(); })
  .catch(err => console.error('[init] ✗ GsCAM не подключён:', err));

try { renderJobSelect(); } catch (e) { console.error('renderJobSelect:', e); }
try { renderPartsTable(); } catch (e) { console.error('renderPartsTable:', e); }
try { draw(); } catch (e) { console.error('draw:', e); }

if (typeof DxfParser === 'undefined') {
  window.addEventListener('load', () => setStatus(t('alert.dxfParserMissing')));
}
if (!HAS_OPEN_PICKER) setStatus(t('alert.folderPickerChromeOnly'));

console.log('[init] Приложение запущено');

probeServer().then(() => {
  applyServerGating();
  if (isServerAvailable()) syncSavedPathsToServer();
}).catch(() => {});

initSplash();
initPwa();
initI18n();

// ═══ Кнопка переключения языка (шарик-флаг текущего языка) ═══
const btnLang = document.getElementById('btnLang');
if (btnLang) {
  const updateLangBtn = () => {
    const lang = getLang(); // 'ru' или 'en' — ТЕКУЩИЙ язык
    btnLang.classList.toggle('lang-ru', lang === 'ru');
    btnLang.classList.toggle('lang-en', lang === 'en');
    btnLang.title = lang === 'ru' ? 'Переключить на English' : 'Switch to Русский';
    btnLang.setAttribute('aria-label', lang === 'ru' ? 'Switch to English' : 'Переключить на русский');
  };
  updateLangBtn();
  btnLang.addEventListener('click', () => {
    setLang(getLang() === 'ru' ? 'en' : 'ru');
    updateLangBtn();
  });
  document.addEventListener('lang-change', updateLangBtn);
}

// Перерисовка при смене языка: канвас, список заданий и таблица деталей рисуются через t()
document.addEventListener('lang-change', () => {
  try { draw(); } catch (_) {}
  try { renderJobSelect(); } catch (_) {}
  try { renderPartsTable(); } catch (_) {}
});

// Стартовая синхронизация: меню/канвас строятся до initI18n(), поэтому один раз
// диспатчим lang-change, чтобы они перерисовались под сохранённый язык
document.dispatchEvent(new CustomEvent('lang-change', { detail: getLang() }));

// ═══ КНОПКА "ЗАДАНИЯ" ═══
const btnJobs = document.getElementById('btnOpenJobsModal');
if (btnJobs) {
  btnJobs.addEventListener('click', () => {
    openJobsModal();
  });
}

// ═══ КНОПКА "В ЦЕХ" ═══
const btnShipment = document.getElementById('btnShipment');
if (btnShipment) {
  btnShipment.addEventListener('click', () => {
    import('../GsCAM/shipment.js').then(m => {
      if (m && typeof m.openShipmentModal === 'function') {
        m.openShipmentModal();
      }
    }).catch(err => {
      console.error('Ошибка загрузки модуля shipment:', err);
      alert(t('alert.shipmentLoadFailed', { msg: err.message }));
    });
  });
}

// ═══ КНОПКА «💾» (СОХРАНЕНИЕ ОСТАТКА) ═══
const _btnSaveRemnant = document.getElementById('btnSaveRemnant');
if (_btnSaveRemnant) {
  _btnSaveRemnant.addEventListener('click', async () => {
    for (let si = 0; si < state.sheets.length; si++) {
      const sh = state.sheets[si];
      if (!sh.remnants) continue;
      for (let ri = sh.remnants.length - 1; ri >= 0; ri--) {
        if (sh.remnants[ri]._manual && !sh.remnants[ri]._saved) {
          await saveRemnantToDisk(si, ri);
          return;
        }
      }
    }
    alert(t('alert.noUnsavedRemnants'));
  });
}

// ═══ Советы и обратная связь ═══
import('./advice/advice-ui.js').then(m => m.initAdvice());
