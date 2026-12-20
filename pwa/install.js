// pwa/install.js
export function initPwa() {
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    // sw.js лежит в корне сайта → scope './' покрывает и корень, и подпапку /raskladka/
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then(reg => console.log('[PWA] SW зарегистрирован:', reg.scope))
      .catch(err => console.warn('[PWA] SW ошибка:', err));
  });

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