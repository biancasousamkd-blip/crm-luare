/* Luare Financeiro — registro do PWA */
(function () {
  if (!('serviceWorker' in navigator)) return;

  // só registra no endereço publicado, nunca em teste local
  if (!location.pathname.startsWith('/crm-luare/financeiro')) return;

  window.addEventListener('load', function () {
    navigator.serviceWorker
      .register('/crm-luare/financeiro/sw.js', { scope: '/crm-luare/financeiro/' })
      .catch(function (e) { console.warn('SW financeiro:', e); });
  });

  let promptInstalar = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    promptInstalar = e;
    const b = document.getElementById('btInstalar');
    if (b) b.classList.remove('oculto');
  });

  window.instalarApp = function () {
    if (!promptInstalar) return;
    promptInstalar.prompt();
    promptInstalar = null;
  };
})();
