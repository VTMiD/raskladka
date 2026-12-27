// js/params.js
import { t } from '../i18n/i18n.js';
import { state, DEFAULT_PARAMS, profilesStore, PROFILES_KEY, ACTIVE_KEY, genId } from './state.js';
import { $, setStatus, sanitizeFileName } from './utils.js';
import { parseDxfText } from './dxf-import.js';
import { schedulePush } from './history.js';
import { getCurrentProjectName } from './project-io.js';

// ─── DXF заготовки ───
let _stockDxfBound = false;

export function bindStockDxfUI() {
  if (_stockDxfBound) return;
  _stockDxfBound = true;

  const fileInput = $('stockDxfInput');
  const btnLoadSheet = $('btnLoadStockDxf');
  const btnLoadRemnant = $('btnLoadRemnantDxf');
  const btnClearSheet = $('btnClearStockDxf');
  const btnClearRemnant = $('btnClearRemnantDxf');

  // ═══ КНОПКА «📂 ЛИСТ ИЗ DXF» ═══
  if (btnLoadSheet && fileInput) {
    btnLoadSheet.addEventListener('click', () => {
      window._dxfMode = 'sheet';
      fileInput.click();
    });
  }

  // ═══ КНОПКА «📥 ОСТАТОК ИЗ DXF» ═══
  if (btnLoadRemnant && fileInput) {
    btnLoadRemnant.addEventListener('click', () => {
      window._dxfMode = 'remnant';
      fileInput.click();
    });
  }

  // ═══ ОБРАБОТЧИК ЗАГРУЗКИ ФАЙЛА ═══
  if (fileInput) {
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const isRemnant = (window._dxfMode === 'remnant');
        setStatus(isRemnant ? t('ex.params.loadingRemnantContour') : t('ex.params.loadingSheetContour'));
        const text = await file.text();
        const parsed = parseDxfText(text, file.name);
        window.stockPolygons = parsed.polygons;
        window.stockDxfName = file.name;
        window.stockDxfText = text;

        const inW = $('inW');
        const inH = $('inH');
        if (inW && parsed.width) inW.value = Math.round(parsed.width);
        if (inH && parsed.height) inH.value = Math.round(parsed.height);

        updateStockDxfUI();
        updateStockMiniInfo();
        setStatus(isRemnant
          ? t('ex.params.remnantLoaded', { w: Math.round(parsed.width), h: Math.round(parsed.height) })
          : t('ex.params.sheetContourLoaded', { w: Math.round(parsed.width), h: Math.round(parsed.height) })
        );
        import('./canvas.js').then(m => m.draw()).catch(() => {});
        schedulePush(500);
      } catch (err) {
        setStatus(t('ex.params.contourLoadError', { msg: err.message }));
        alert(t('ex.params.dxfLoadError', { msg: err.message }));
      }
    });
  }

  // ═══ КНОПКА «✕» (СБРОС ЛИСТА) ═══
  if (btnClearSheet) {
    btnClearSheet.addEventListener('click', () => {
      window.stockPolygons = null;
      window.stockDxfName = null;
      window.stockDxfText = null;
      window._dxfMode = null;
      updateStockDxfUI();
      updateStockMiniInfo();
      setStatus(t('ex.params.sheetContourReset'));
      import('./canvas.js').then(m => m.draw()).catch(() => {});
      schedulePush(500);
    });
  }

  // ═══ КНОПКА «✕» (СБРОС ОСТАТКА) ═══
  if (btnClearRemnant) {
    btnClearRemnant.addEventListener('click', () => {
      window.stockPolygons = null;
      window.stockDxfName = null;
      window.stockDxfText = null;
      window._dxfMode = null;
      updateStockDxfUI();
      updateStockMiniInfo();
      setStatus(t('ex.params.remnantReset'));
      import('./canvas.js').then(m => m.draw()).catch(() => {});
      schedulePush(500);
    });
  }
}

// ─── Профили ───
export function loadProfiles() {
  try {
    const saved = localStorage.getItem(PROFILES_KEY);
    if (saved) {
      profilesStore.profiles = JSON.parse(saved);
    }
  } catch(e) { console.warn('loadProfiles error:', e); }

  if (!profilesStore.profiles || !profilesStore.profiles.length) {
    profilesStore.profiles = [{
      id: genId(),
      name: t('ex.params.defaultProfileName'),
      nameCustom: false,
      params: { ...DEFAULT_PARAMS }
    }];
    saveProfiles();
  }

  try {
    profilesStore.activeId = localStorage.getItem(ACTIVE_KEY);
  } catch(e) {}

  if (!profilesStore.activeId || !profilesStore.profiles.some(p => p.id === profilesStore.activeId)) {
    profilesStore.activeId = profilesStore.profiles[0].id;
  }
}

export function saveProfiles() {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profilesStore.profiles));
    if (profilesStore.activeId) localStorage.setItem(ACTIVE_KEY, profilesStore.activeId);
  } catch(e) { console.warn('saveProfiles error:', e); }
}

export function getActiveProfile() {
  return profilesStore.profiles.find(p => p.id === profilesStore.activeId);
}

export function updateActiveProfileFromFields() {
  const p = getActiveProfile();
  if (!p) return;
  p.params = readParams();
  saveProfiles();
}

// ─── Чтение параметров ───
export function readParams() {
  const p = { ...DEFAULT_PARAMS };

  const getVal = (id, defaultVal) => {
    const el = $(id);
    if (!el) return defaultVal;
    if (el.type === 'checkbox') return el.checked;
    if (el.type === 'number') {
      const v = parseFloat(el.value);
      return isNaN(v) ? defaultVal : v;
    }
    return el.value;
  };

  p.sheetW = getVal('inW', 3000);
  p.sheetH = getVal('inH', 1500);
  p.thickness = getVal('inThick', 6);
  p.edge = getVal('inEdge', 5);
  p.kerf = getVal('inKerf', 5);
  p.gap = getVal('inGap', 2);
  p.rotMode = parseInt(getVal('inRot', '4'), 10) || 4;
  p.strategy = getVal('inStrategy', 'all');
  p.maxSheets = getVal('inMaxSheets', 5);
  p.remnantOn = getVal('inRemnantOn', false);
  p.remnantMin = getVal('inRemnantMin', 300);
  p.remnantGridStep = getVal('inRemnantGridStep', 10);
  p.snapThreshold = getVal('inSnapThreshold', 10);
  p.gridStep = getVal('inGridStep', 10);
  p.gridShow = getVal('inGridShow', false);
  p.pricePerM2 = getVal('inPricePerM2', 0);

  p.gaPop = getVal('inGaPop', 16);
  p.gaGen = getVal('inGaGen', 25);
  p.gaMut = getVal('inGaMut', 20);

  p.afMode = getVal('afMode', 'fixX');
  p.afCriterion = getVal('afCriterion', 'area');
  p.afXFrom = getVal('afXFrom', 2000);
  p.afXTo = getVal('afXTo', 4000);
  p.afXStep = getVal('afXStep', 100);
  p.afYFrom = getVal('afYFrom', 500);
  p.afYTo = getVal('afYTo', 1000);
  p.afYStep = getVal('afYStep', 50);

  p.sheetPolygons = window.stockPolygons || null;
  p.dxfMode = window._dxfMode || null;

  return p;
}

// ─── Применение параметров ───
export function applyParams(params) {
  if (!params) return;

  const setVal = (id, val) => {
    const el = $(id);
    if (!el || val === undefined || val === null) return;
    if (el.type === 'checkbox') {
      el.checked = !!val;
    } else {
      el.value = String(val);
    }
  };

  setVal('inW', params.sheetW);
  setVal('inH', params.sheetH);
  setVal('inThick', params.thickness);
  setVal('inEdge', params.edge);
  setVal('inKerf', params.kerf);
  setVal('inGap', params.gap);
  setVal('inRot', params.rotMode);
  setVal('inStrategy', params.strategy);
  setVal('inMaxSheets', params.maxSheets);
  setVal('inRemnantOn', params.remnantOn);
  setVal('inRemnantMin', params.remnantMin);
  setVal('inRemnantGridStep', params.remnantGridStep);
  setVal('inSnapThreshold', params.snapThreshold);
  setVal('inGridStep', params.gridStep);
  setVal('inGridShow', params.gridShow);
  setVal('inPricePerM2', params.pricePerM2);

  setVal('inGaPop', params.gaPop);
  setVal('inGaGen', params.gaGen);
  setVal('inGaMut', params.gaMut);

  setVal('afMode', params.afMode);
  setVal('afCriterion', params.afCriterion);
  setVal('afXFrom', params.afXFrom);
  setVal('afXTo', params.afXTo);
  setVal('afXStep', params.afXStep);
  setVal('afYFrom', params.afYFrom);
  setVal('afYTo', params.afYTo);
  setVal('afYStep', params.afYStep);

  if (params.sheetPolygons !== undefined) {
    if (!params.sheetPolygons || params.sheetPolygons.length === 0) {
      window.stockPolygons = null;
      window.stockDxfText = null;
      window.stockDxfName = null;
      window._dxfMode = null;
    } else {
      window.stockPolygons = params.sheetPolygons;
      window._dxfMode = params.dxfMode || 'sheet';
    }
    updateStockDxfUI();
  }

  updateSumGap();
  updateGaParamsUI();
}

// ─── UI ───
export function renderProfileSelect() {
  const sel = $('profileSelect');
  if (!sel) return;
  sel.innerHTML = '';
  for (const p of profilesStore.profiles) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    if (p.id === profilesStore.activeId) opt.selected = true;
    sel.appendChild(opt);
  }
}

export function bindProfileUI() {
  bindStockDxfUI();

  $('profileSelect')?.addEventListener('change', (e) => {
    profilesStore.activeId = e.target.value;
    const p = getActiveProfile();
    if (p) {
      applyParams(p.params);
      saveProfiles();
      updateStockMiniInfo();
      schedulePush(100);
    }
  });

  $('btnNewProfile')?.addEventListener('click', () => {
    const p = readParams();
    const name = prompt(t('ex.params.newProfilePrompt'), t('ex.params.profileDefaultName', { n: profilesStore.profiles.length + 1 }));
    if (name === null) return;
    const newProf = {
      id: genId(),
      name: (name || '').trim() || t('stock.newProfile'),
      nameCustom: true,
      params: p
    };
    profilesStore.profiles.push(newProf);
    profilesStore.activeId = newProf.id;
    saveProfiles();
    renderProfileSelect();
    setStatus(t('ex.params.profileCreated', { name: newProf.name }));
  });

  $('btnSaveProfile')?.addEventListener('click', () => {
    const p = getActiveProfile();
    if (!p) return;
    p.params = readParams();
    saveProfiles();
    setStatus(t('ex.params.profileSaved', { name: p.name }));
  });

  $('btnRenameProfile')?.addEventListener('click', () => {
    const p = getActiveProfile();
    if (!p) return;
    const name = prompt(t('ex.params.renameProfilePrompt'), p.name);
    if (name === null) return;
    p.name = (name || '').trim() || p.name;
    p.nameCustom = true;
    saveProfiles();
    renderProfileSelect();
    setStatus(t('ex.params.profileRenamed', { name: p.name }));
  });

  $('btnDeleteProfile')?.addEventListener('click', () => {
    if (profilesStore.profiles.length <= 1) {
      alert(t('ex.params.cannotDeleteOnlyProfile'));
      return;
    }
    const p = getActiveProfile();
    if (!p) return;
    if (!confirm(t('ex.params.confirmDeleteProfile', { name: p.name }))) return;
    profilesStore.profiles = profilesStore.profiles.filter(x => x.id !== p.id);
    profilesStore.activeId = profilesStore.profiles[0].id;
    saveProfiles();
    renderProfileSelect();
    applyParams(profilesStore.profiles[0].params);
    setStatus(t('ex.params.profileDeleted'));
  });

  const inputs = ['inW', 'inH', 'inThick', 'inEdge', 'inKerf', 'inGap', 'inRot', 'inStrategy', 'inMaxSheets', 'inRemnantMin', 'inRemnantGridStep', 'inSnapThreshold', 'inGridStep', 'inPricePerM2', 'inGaPop', 'inGaGen', 'inGaMut'];
  for (const id of inputs) {
    $(id)?.addEventListener('input', () => {
      updateSumGap();
      updateStockMiniInfo();
      updateActiveProfileFromFields();
      schedulePush(600);
    });
    $(id)?.addEventListener('change', () => {
      updateSumGap();
      updateStockMiniInfo();
      updateActiveProfileFromFields();
      schedulePush(100);
    });
  }
  
  $('inRemnantOn')?.addEventListener('change', () => {
    updateActiveProfileFromFields();
    schedulePush(100);
  });
  
  $('inGridShow')?.addEventListener('change', () => {
    updateActiveProfileFromFields();
    import('./canvas.js').then(m => m.draw()).catch(() => {});
    schedulePush(100);
  });
}

export function updateSumGap() {
  const el = $('sumGap');
  if (!el) return;
  const kerf = parseFloat($('inKerf')?.value) || 0;
  const gap = parseFloat($('inGap')?.value) || 0;
  el.textContent = (kerf + gap).toFixed(1).replace(/\.0$/, '');
}

export function updateGaParamsUI() {
  const strategy = $('inStrategy')?.value;
  const gaWrap = document.querySelector('.ga-params');
  if (gaWrap) {
    gaWrap.style.display = strategy === 'genetic' ? 'block' : 'none';
  }
}

export function updateStockDxfUI() {
  const info = $('stockDxfInfo');
  const infoRem = $('remnantDxfInfo');
  const btnClearSheet = $('btnClearStockDxf');
  const btnClearRemnant = $('btnClearRemnantDxf');
  const inW = $('inW');
  const inH = $('inH');

  const mode = window._dxfMode || (window.stockPolygons ? 'sheet' : null);

  if (window.stockPolygons && window.stockPolygons.length) {
    if (mode === 'remnant') {
      if (info) info.style.display = 'none';
      if (infoRem) {
        infoRem.style.display = 'block';
        infoRem.textContent = t('ex.params.remnantFromDxf', { name: window.stockDxfName || t('ex.params.contourFallback') });
      }
      if (btnClearSheet) btnClearSheet.style.display = 'none';
      if (btnClearRemnant) btnClearRemnant.style.display = 'inline-block';
    } else {
      if (info) {
        info.style.display = 'block';
        info.textContent = t('ex.params.sheetFromDxf', { name: window.stockDxfName || t('ex.params.contourFallback') });
      }
      if (infoRem) infoRem.style.display = 'none';
      if (btnClearSheet) btnClearSheet.style.display = 'inline-block';
      if (btnClearRemnant) btnClearRemnant.style.display = 'none';
    }
    if (inW) inW.readOnly = true;
    if (inH) inH.readOnly = true;
  } else {
    if (info) info.style.display = 'none';
    if (infoRem) infoRem.style.display = 'none';
    if (btnClearSheet) btnClearSheet.style.display = 'none';
    if (btnClearRemnant) btnClearRemnant.style.display = 'none';
    if (inW) inW.readOnly = false;
    if (inH) inH.readOnly = false;
  }
}

export function updateStockMiniInfo() {
  const el = $('stockMiniInfo');
  if (!el) return;
  const p = readParams();
  el.textContent = `${Math.round(p.sheetW)}×${Math.round(p.sheetH)}×${p.thickness}`;
}

// ─── Autofit ───
export function getAutofitValues() {
  const getVal = (id, def) => {
    const el = $(id);
    return el ? (parseFloat(el.value) || def) : def;
  };
  const mode = $('afMode')?.value || 'fixX';
  const xs = [];
  const ys = [];

  const xFrom = getVal('afXFrom', 2000);
  const xTo = getVal('afXTo', 4000);
  const xStep = Math.max(1, getVal('afXStep', 100));

  const yFrom = getVal('afYFrom', 500);
  const yTo = getVal('afYTo', 1000);
  const yStep = Math.max(1, getVal('afYStep', 50));

  if (mode === 'fixX' || mode === 'both') {
    for (let x = xFrom; x <= xTo; x += xStep) xs.push(x);
  } else {
    xs.push(getVal('inW', 3000));
  }

  if (mode === 'fixY' || mode === 'both') {
    for (let y = yFrom; y <= yTo; y += yStep) ys.push(y);
  } else {
    ys.push(getVal('inH', 1500));
  }

  return { xs, ys };
}

export function updateAutofitCount() {
  const el = $('afCount');
  if (!el) return;
  const { xs, ys } = getAutofitValues();
  const n = xs.length * ys.length;
  el.textContent = t('ex.params.variantsCount', { n });
  el.className = n > 30 ? 'af-count warn' : 'af-count ok';
}

// ─── Base Name ───
export function makeBaseName() {
  const p = readParams();
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  const dateStr = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  return t('ex.params.baseName', { w: Math.round(p.sheetW), h: Math.round(p.sheetH), t: p.thickness, date: dateStr });
}

export function makeSafeBaseName() {
  return sanitizeFileName(makeBaseName(), 100, true);
}

/**
 * Формирует имя для экспорта DXF.
 * Пример: Rs01 PR02 L1500x1250x3 Dt8
 */
export function makeDxfExportName(sheetIndex = null, rsNum = '01', prNum = '01') {
  const p = readParams();
  
  const sheetDim = `L${Math.round(p.sheetW)}x${Math.round(p.sheetH)}x${p.thickness}`;

  let dtCount = 0;
  if (state && state.sheets) {
    if (sheetIndex !== null && state.sheets[sheetIndex]) {
      dtCount = state.sheets[sheetIndex].placed.length;
    } else {
      dtCount = state.sheets.reduce((sum, sh) => sum + sh.placed.length, 0);
    }
  }
  
  const dtStr = `Dt${dtCount}`;

  return `Rs${rsNum} PR${prNum} ${sheetDim} ${dtStr}`;
}
