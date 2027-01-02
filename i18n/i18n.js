// i18n/i18n.js
import { RU } from './ru.js';
import { EN } from './en.js';

const DICTS = { ru: RU, en: EN };
const LANG_KEY = 'raskladka.lang';

let currentLang = 'ru';

export function getLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved && DICTS[saved]) return saved;
    const nav = (navigator.language || 'ru').slice(0, 2).toLowerCase();
    return DICTS[nav] ? nav : 'ru';
  } catch (_) {
    return 'ru';
  }
}

export function setLang(lang) {
  if (!DICTS[lang]) return;
  currentLang = lang;
  try { localStorage.setItem(LANG_KEY, lang); } catch (_) {}
  document.documentElement.lang = lang;
  applyTranslations();
  document.dispatchEvent(new CustomEvent('lang-change', { detail: lang }));
}

export function t(key, vars) {
  const dict = DICTS[currentLang] || DICTS.ru;
  let str = dict[key] ?? DICTS.ru[key] ?? key;
  if (vars && typeof vars === 'object') {
    str = str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : ''));
  }
  return str;
}

export function applyTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
  root.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
  });
}

export function initI18n() {
  currentLang = getLang();
  document.documentElement.lang = currentLang;
  applyTranslations();
  stabilizeTopbarWidths();
}

// Фиксирует ширину кнопок верхнего тулбара по максимуму двух языков,
// чтобы при переключении ru/en кнопки не «скакали» (размеры одинаковые).
function stabilizeTopbarWidths() {
  const bar = document.getElementById('topbar');
  if (!bar) return;
  bar.querySelectorAll('button[data-i18n], h1[data-i18n]').forEach(el => {
    if (!el.offsetWidth) return; // скрытые кнопки пропускаем
    const key = el.getAttribute('data-i18n');
    const orig = el.textContent;
    el.textContent = RU[key] ?? key;
    const wRu = el.offsetWidth;
    el.textContent = EN[key] ?? key;
    const wEn = el.offsetWidth;
    el.textContent = orig;
    el.style.minWidth = Math.max(wRu, wEn) + 'px';
  });
}
