# i18n — локализация

- `i18n.js` — ядро: `initI18n`, `setLang`, `t`, `applyTranslations`.
- `ru.js`, `en.js` — словари (ключ → текст).
- Новый язык: создать `i18n/<lang>.js` с `export const <LANG> = { ... }`, добавить импорт и запись в `DICTS` в `i18n.js`.

## В HTML

```html
<button data-i18n="btn.nest">▶ Разложить</button>
<input data-i18n-placeholder="parts.search">
<div data-i18n-title="btn.nest"></div>