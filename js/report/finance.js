// js/report/finance.js
import { setStatus } from '../utils.js';
import { t } from '../../i18n/i18n.js';

const FINANCE_KEY = 'raskladka.finance.v1';

const DEFAULT_FINANCE = {
  materialPrice: 0,
  kgPrice: 0,
  machineHour: 0,
  piercePrice: 0,
  cutPrice: 0
};

export function getFinanceParams() {
  try {
    const raw = localStorage.getItem(FINANCE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_FINANCE, ...parsed };
    }
  } catch (_) {}
  return { ...DEFAULT_FINANCE };
}

export function saveFinanceParams(params) {
  try {
    localStorage.setItem(FINANCE_KEY, JSON.stringify(params));
  } catch (_) {}
}

export function openFinanceModal() {
  const params = getFinanceParams();

  const modal = document.createElement('div');
  modal.className = 'modal-overlay active';
  modal.innerHTML = `
    <div class="modal-window" style="width:520px">
      <div class="modal-header" style="background:#eaf9ec;border-bottom-color:#9ed5a4;color:#1a6a25">
        <span style="font-size:18px;">${t('finance.title')}</span>
        <button class="close-btn" id="finClose" style="color:#1a6a25;font-size:24px;">✕</button>
      </div>
      <div class="modal-body">
        <div class="hint" style="margin-bottom:15px; color:#555; font-size:15px;">
          ${t('finance.hint')}<br>
          ${t('finance.hintZero')}
        </div>
        
        <div class="row" style="margin-bottom:12px">
          <label style="flex:1; font-size:16px; font-weight:500;">${t('finance.materialPrice')}</label>
          <input id="finMaterial" type="number" min="0" step="10" value="${params.materialPrice}" style="font-size:18px; padding:8px; width:130px;">
        </div>

        <div class="row" style="margin-bottom:12px; background:#eaf4ff; padding:6px; border-radius:4px;">
          <label style="flex:1; font-size:16px; font-weight:500; color:#004a99;">${t('finance.kgPrice')}</label>
          <input id="finKg" type="number" min="0" step="1" value="${params.kgPrice}" style="font-size:18px; padding:8px; width:130px; border-color:#4a90d9;">
        </div>
        
        <div class="row" style="margin-bottom:12px">
          <label style="flex:1; font-size:16px; font-weight:500;">${t('finance.machineHour')}</label>
          <input id="finMachine" type="number" min="0" step="50" value="${params.machineHour}" style="font-size:18px; padding:8px; width:130px;">
        </div>
        
        <div class="row" style="margin-bottom:12px">
          <label style="flex:1; font-size:16px; font-weight:500;">${t('finance.piercePrice')}</label>
          <input id="finPierce" type="number" min="0" step="0.5" value="${params.piercePrice}" style="font-size:18px; padding:8px; width:130px;">
        </div>
        
        <div class="row" style="margin-bottom:12px">
          <label style="flex:1; font-size:16px; font-weight:500;">${t('finance.cutPrice')}</label>
          <input id="finCut" type="number" min="0" step="1" value="${params.cutPrice}" style="font-size:18px; padding:8px; width:130px;">
        </div>
      </div>
      <div class="modal-footer" style="padding:15px;">
        <button id="finSave" class="primary" style="background:#1a6a25;border-color:#114d19;font-size:16px; padding:8px 20px;">${t('common.save')}</button>
        <button id="finCancel" style="font-size:16px; padding:8px 20px;">${t('common.cancel')}</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const close = () => modal.remove();
  
  modal.querySelector('#finClose').onclick = close;
  modal.querySelector('#finCancel').onclick = close;
  modal.addEventListener('click', e => { if (e.target === modal) close(); });

  modal.querySelector('#finSave').onclick = () => {
    const newParams = {
      materialPrice: parseFloat(modal.querySelector('#finMaterial').value) || 0,
      kgPrice: parseFloat(modal.querySelector('#finKg').value) || 0,
      machineHour: parseFloat(modal.querySelector('#finMachine').value) || 0,
      piercePrice: parseFloat(modal.querySelector('#finPierce').value) || 0,
      cutPrice: parseFloat(modal.querySelector('#finCut').value) || 0,
    };
    
    saveFinanceParams(newParams);
    close();
    setStatus(t('finance.saved'));
    
    import('./report.js').then(m => m.updateReport()).catch(() => {});
  };
}