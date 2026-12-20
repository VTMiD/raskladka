// js/advice/advice-ui.js
import { ADVICE, CATEGORIES, FEEDBACK } from './advice-data.js';

const ENABLED_KEY = 'raskladka.adviceEnabled';
const DATE_KEY = 'raskladka.adviceDate';
const PWA_TIP_SHOWN_KEY = 'raskladka.pwa.tip.shown.v1';

export function isAdviceEnabled() {
  try { return localStorage.getItem(ENABLED_KEY) !== 'false'; }
  catch (_) { return true; }
}

export function setAdviceEnabled(enabled) {
  try { localStorage.setItem(ENABLED_KEY, String(!!enabled)); }
  catch (_) {}
}

// ═══ PWA: установлено ли приложение и доступна ли установка ═══
function isPwaInstalled() {
  try {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    if (navigator.standalone === true) return true;
  } catch (_) {}
  return false;
}

function isPwaInstallAvailable() {
  const btn = document.getElementById('btnPwaInstall');
  return !!(btn && btn.style.display !== 'none');
}

function getPwaAdvice() {
  if (isPwaInstalled()) return null;
  if (!isPwaInstallAvailable()) return null;

  // Показываем один раз
  try {
    if (localStorage.getItem(PWA_TIP_SHOWN_KEY) === '1') return null;
  } catch (_) {}

  const idx = ADVICE.findIndex(a => a.title && a.title.includes('Установить как приложение'));
  if (idx === -1) return null;

  try { localStorage.setItem(PWA_TIP_SHOWN_KEY, '1'); } catch (_) {}
  return { advice: ADVICE[idx], index: idx };
}

export function getRandomAdvice() {
  // Если доступна установка PWA и совет ещё не показывали — сначала он
  const pwa = getPwaAdvice();
  if (pwa) return pwa.advice;
  return ADVICE[Math.floor(Math.random() * ADVICE.length)];
}

// ═══ Ссылки на обратную связь ═══
function renderFeedbackLinks() {
  return `
    <span style="font-size: 13px; color: #555;">
      📝 Есть вопрос или идея? →
      <a href="mailto:${FEEDBACK.email}" style="color: #004a99;">Email</a>
      ${FEEDBACK.max ? ` · <a href="${FEEDBACK.max}" target="_blank" rel="noopener" style="color: #004a99;">MAX</a>` : ''}
      ${FEEDBACK.telegram ? ` · <a href="${FEEDBACK.telegram}" target="_blank" rel="noopener" style="color: #004a99;">Telegram</a>` : ''}
      ${FEEDBACK.github ? ` · <a href="${FEEDBACK.github}" target="_blank" rel="noopener" style="color: #004a99;">GitHub</a>` : ''}
    </span>
  `;
}

// ═══ Баннер «Совет дня» ═══
export function showAdviceBanner() {
  if (!isAdviceEnabled()) return;
  const today = new Date().toDateString();
  try {
    if (localStorage.getItem(DATE_KEY) === today) return;
    localStorage.setItem(DATE_KEY, today);
  } catch (_) {}

  document.getElementById('adviceBanner')?.remove();

  // Сначала PWA-совет (если доступен и ещё не показан), иначе случайный
  const pwa = getPwaAdvice();
  let idx = pwa ? pwa.index : Math.floor(Math.random() * ADVICE.length);

  const banner = document.createElement('div');
  banner.id = 'adviceBanner';
  banner.style.cssText = `
    position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
    z-index: 9000; background: #eaf4ff; border: 2px solid #4a90d9;
    border-radius: 10px; padding: 14px 18px;
    box-shadow: 0 6px 24px rgba(0,0,0,0.3);
    font-size: 15px; color: #004a99; max-width: 640px;
    display: flex; gap: 14px; align-items: flex-start;
  `;

  function renderBanner() {
    const advice = ADVICE[idx];
    banner.innerHTML = `
      <div style="font-size: 26px; line-height: 1;">💡</div>
      <div style="flex: 1;">
        <div style="font-weight: 700; margin-bottom: 4px; font-size: 16px;">${advice.title}</div>
        <div style="font-size: 14px; color: #222; line-height: 1.45;">${advice.text}</div>
        <div style="font-size: 13px; margin-top: 8px;">
          ${renderFeedbackLinks()}
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 8px;">
          <span style="font-size: 11px; color: #888;">Совет ${idx + 1} из ${ADVICE.length}</span>
          <button id="adviceBannerNext" style="padding: 3px 10px; font-size: 12px; background: #fff; border: 1px solid #4a90d9; color: #004a99; border-radius: 4px; cursor: pointer;">➡ Следующий</button>
        </div>
      </div>
      <button id="adviceBannerClose" style="background: transparent; border: none; font-size: 20px; cursor: pointer; color: #004a99; padding: 0 4px; line-height: 1;" title="Закрыть">✕</button>
    `;

    banner.querySelector('#adviceBannerClose').onclick = () => banner.remove();
    banner.querySelector('#adviceBannerNext').onclick = () => {
      idx = (idx + 1) % ADVICE.length;
      renderBanner();
    };
  }

  renderBanner();
  document.body.appendChild(banner);

  setTimeout(() => banner.remove(), 30000);
}

// ═══ Модалка «📚 База знаний» ═══
export function showAdviceModal() {
  document.getElementById('adviceModal')?.remove();

  let _currentCategory = 'Все';
  let _searchQuery = '';

  const modal = document.createElement('div');
  modal.id = 'adviceModal';
  modal.className = 'modal-overlay active';
  modal.innerHTML = `
    <div class="modal-window" style="width: 720px; max-width: 95vw;">
      <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99;font-size:16px;">
        <span>📚 База знаний</span>
        <button class="close-btn" id="adviceModalClose" style="color:#004a99">✕</button>
      </div>
      <div class="modal-body" style="padding: 0;">
        <div style="display: flex; gap: 4px; padding: 10px 16px 0; border-bottom: 2px solid #c9e0f5; flex-wrap: wrap;" id="adviceTabs"></div>
        <div style="padding: 10px 16px;">
          <input type="text" id="adviceSearch" placeholder="🔍 Поиск по советам..." style="width: 100%; padding: 6px 10px; border: 1px solid #bbb; border-radius: 4px; font-size: 13px; box-sizing: border-box;">
        </div>
        <div id="adviceList" style="max-height: 340px; overflow-y: auto; padding: 0 16px 10px;"></div>
      </div>
      <div class="modal-footer" style="justify-content: space-between; align-items:center; gap: 10px;">
        <div>${renderFeedbackLinks()}</div>
        <button id="adviceModalOk" class="primary" style="font-size: 14px; padding: 8px 18px;">Закрыть</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const tabsEl = modal.querySelector('#adviceTabs');
  const listEl = modal.querySelector('#adviceList');
  const searchEl = modal.querySelector('#adviceSearch');

  function renderTabs() {
    tabsEl.innerHTML = '';
    CATEGORIES.forEach(cat => {
      const btn = document.createElement('button');
      btn.textContent = cat;
      btn.style.cssText = `
        padding: 7px 14px; border: none; background: transparent;
        font-size: 13px; font-weight: 600; cursor: pointer;
        color: ${cat === _currentCategory ? '#004a99' : '#888'};
        border-bottom: 3px solid ${cat === _currentCategory ? '#4a90d9' : 'transparent'};
      `;
      btn.onclick = () => {
        _currentCategory = cat;
        renderTabs();
        renderList();
      };
      tabsEl.appendChild(btn);
    });
  }

  function renderList() {
    const q = _searchQuery.toLowerCase().trim();
    const filtered = ADVICE.filter(a => {
      if (_currentCategory !== 'Все' && a.category !== _currentCategory) return false;
      if (!q) return true;
      return (a.title + ' ' + a.text + ' ' + (a.category || '')).toLowerCase().includes(q);
    });

    if (!filtered.length) {
      listEl.innerHTML = '<div style="padding: 20px; text-align: center; color: #888;">Ничего не найдено.</div>';
      return;
    }

    listEl.innerHTML = filtered.map(a => `
      <div style="padding: 10px 12px; margin-bottom: 8px; background: #f0f7ff; border: 1px solid #c9e0f5; border-radius: 6px;">
        <div style="font-size: 14px; font-weight: 700; color: #004a99; margin-bottom: 4px;">
          <span style="font-size: 11px; background: #c9e0f5; color: #004a99; padding: 2px 6px; border-radius: 3px; margin-right: 6px;">${a.category || '—'}</span>
          ${a.title}
        </div>
        <div style="font-size: 13px; color: #222; line-height: 1.5;">${a.text}</div>
      </div>
    `).join('');
  }

  searchEl.oninput = () => {
    _searchQuery = searchEl.value;
    renderList();
  };

  const close = () => modal.remove();
  modal.querySelector('#adviceModalClose').onclick = close;
  modal.querySelector('#adviceModalOk').onclick = close;
  modal.addEventListener('click', e => { if (e.target === modal) close(); });

  renderTabs();
  renderList();
}

// ═══ Блок в «ℹ Информация» ═══
export function renderAdviceInReport() {
  const box = document.getElementById('reportContent');
  if (!box) return;
  if (document.getElementById('adviceReportBlock')) return;

  let idx = parseInt(localStorage.getItem('raskladka.adviceReportIdx') || '0', 10);
  if (isNaN(idx) || idx < 0 || idx >= ADVICE.length) idx = 0;

  function render() {
    const block = document.getElementById('adviceReportBlock');
    if (!block) return;
    const advice = ADVICE[idx];
    const enabled = isAdviceEnabled();

    block.innerHTML = `
      <div style="font-weight: 700; color: #004a99; margin-bottom: 6px; font-size: 15px;">📚 База знаний</div>
      <div style="color: #222; margin-bottom: 10px; line-height: 1.5;">
        <b>${advice.title}</b>: ${advice.text}
      </div>
      <div style="margin-bottom: 10px;">
        ${renderFeedbackLinks()}
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
        <span style="font-size: 12px; color: #888;">Совет ${idx + 1} из ${ADVICE.length}</span>
        <button id="adviceNextBtn" style="padding: 4px 12px; font-size: 12px; background: #eaf4ff; border: 1px solid #4a90d9; color: #004a99; border-radius: 4px; cursor: pointer;">➡ Следующий</button>
      </div>
      <label style="display: flex; align-items: center; gap: 6px; font-size: 13px; color: #333; cursor: pointer;">
        <input type="checkbox" id="adviceEnabledCheck" ${enabled ? 'checked' : ''} style="cursor: pointer;">
        Показывать советы дня
      </label>
    `;

    block.querySelector('#adviceNextBtn').onclick = () => {
      idx = (idx + 1) % ADVICE.length;
      try { localStorage.setItem('raskladka.adviceReportIdx', String(idx)); } catch (_) {}
      render();
    };

    block.querySelector('#adviceEnabledCheck').onchange = (e) => {
      setAdviceEnabled(e.target.checked);
    };
  }

  const block = document.createElement('div');
  block.id = 'adviceReportBlock';
  block.style.cssText = 'margin-top: 16px; padding: 12px 14px; background: #eaf4ff; border: 1px solid #c9e0f5; border-radius: 6px; font-size: 14px;';
  box.appendChild(block);
  render();
}

// ═══ Наблюдатель за «ℹ Информация» ═══
function initReportObserver() {
  const target = document.getElementById('reportContent');
  if (!target) return;
  renderAdviceInReport();
  const obs = new MutationObserver(() => {
    if (!document.getElementById('adviceReportBlock')) {
      renderAdviceInReport();
    }
  });
  obs.observe(target, { childList: true, subtree: false });
}

// ═══ Наблюдатель за меню «🛠 Инструменты» ═══
function initToolsMenuObserver() {
  const obs = new MutationObserver(() => {
    const dropdown = document.getElementById('toolsDropdown');
    if (!dropdown) return;
    if (dropdown.querySelector('#btnShowAdvice')) return;

    const items = dropdown.querySelectorAll('.dropdown-item');
    if (!items.length) return;

    const adviceItem = document.createElement('div');
    adviceItem.className = 'dropdown-item';
    adviceItem.id = 'btnShowAdvice';
    adviceItem.innerHTML = `
      <span class="di-icon" style="font-size:18px;">📚</span>
      <div class="di-text">
        <div class="di-title" style="font-size:14px; font-weight:600;">База знаний</div>
        <div class="di-desc" style="font-size:12px;">Все советы по темам</div>
      </div>
    `;
    adviceItem.addEventListener('click', () => {
      showAdviceModal();
      dropdown.style.display = 'none';
    });

    const lastItem = items[items.length - 1];
    const parent = lastItem ? lastItem.parentNode : dropdown;

    const sep = document.createElement('div');
    sep.className = 'dropdown-sep';
    sep.style.cssText = 'height:1px; background:#e0e0e0; margin:4px 0;';
    parent.appendChild(sep);
    parent.appendChild(adviceItem);
  });
  obs.observe(document.body, { childList: true, subtree: true });
}

// ═══ ГЛАВНАЯ ФУНКЦИЯ ═══
export function initAdvice() {
  initReportObserver();
  initToolsMenuObserver();
  setTimeout(() => showAdviceBanner(), 2000);
}