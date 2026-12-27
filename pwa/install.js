// pwa/install.js
import { t } from '../i18n/i18n.js';
export function initPwa() {
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      console.log('[PWA] SW зарегистрирован:', reg.scope);

      // Проверка обновлений при каждой загрузке
      reg.update().catch(() => {});

      // Когда новый SW активировался — показываем баннер «Доступна новая версия»
      let refreshing = false;
      let updateBannerShown = false;

      const showUpdateBanner = () => {
        if (updateBannerShown) return;
        updateBannerShown = true;

        const banner = document.createElement('div');
        banner.id = 'pwaUpdateBanner';
        banner.style.cssText = `
          position: fixed; bottom: 16px; right: 16px;
          z-index: 9500; background: #fff8e1; border: 2px solid #f0c419;
          border-radius: 10px; padding: 12px 16px;
          box-shadow: 0 6px 24px rgba(0,0,0,0.3);
          font-size: 14px; color: #6a4c00; max-width: 360px;
          display: flex; gap: 12px; align-items: center;
        `;
        banner.innerHTML = `
          <div style="font-size: 22px;">🔄</div>
          <div style="flex: 1;">
            <div style="font-weight: 700; margin-bottom: 2px;">${t('pv.pwa.updateTitle')}</div>
            <div style="font-size: 13px; color: #555;">${t('pv.pwa.updateDesc')}</div>
          </div>
          <button id="pwaUpdateReload" style="padding: 6px 12px; font-size: 13px; background: #06c; border: 1px solid #05a; color: #fff; border-radius: 5px; cursor: pointer; font-weight: 600; white-space: nowrap;">${t('pv.pwa.updateBtn')}</button>
          <button id="pwaUpdateClose" style="background: transparent; border: none; font-size: 18px; cursor: pointer; color: #6a4c00; padding: 0 4px; line-height: 1;" title="${t('common.close')}">✕</button>
        `;
        document.body.appendChild(banner);

        banner.querySelector('#pwaUpdateClose').onclick = () => banner.remove();
        banner.querySelector('#pwaUpdateReload').onclick = () => {
          refreshing = true;
          window.location.reload();
        };
      };

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        showUpdateBanner();
      });

      // Периодическая проверка (раз в 30 минут)
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);

    } catch (err) {
      console.warn('[PWA] SW ошибка:', err);
    }
  });

  // ═══ Кнопка «📲 Установить» ═══
  let deferredPrompt = null;
  const btn = document.getElementById('btnPwaInstall');

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (btn) btn.style.display = 'inline-block';
  });

  if (btn) {
    btn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try {
        const { outcome } = await deferredPrompt.userChoice;
        console.log('[PWA] install outcome:', outcome);
      } catch (_) {}
      deferredPrompt = null;
      btn.style.display = 'none';
    });
  }

  window.addEventListener('appinstalled', () => {
    console.log('[PWA] установлено');
    if (btn) btn.style.display = 'none';
  });
}
