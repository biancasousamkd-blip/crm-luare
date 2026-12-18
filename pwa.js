/* ============================================================
   LUARE — transforma o CRM em app instalável
   Uma linha no index.html basta:
       <script src="/crm-luare/pwa.js?v=20261218" defer></script>

   - registra o service worker
   - avisa o navegador do manifest
   - mostra um botão "Instalar app" quando o aparelho permite
   ============================================================ */
(function () {
  'use strict';

  var RAIZ = '/crm-luare/';

  /* ---------- 1. manifest + ícones (caso o index não tenha) ---------- */
  function injetarManifest() {
    if (document.querySelector('link[rel="manifest"]')) return;
    var l = document.createElement('link');
    l.rel = 'manifest';
    l.href = RAIZ + 'manifest.webmanifest';
    document.head.appendChild(l);

    var tema = document.createElement('meta');
    tema.name = 'theme-color';
    tema.content = '#04153E';
    document.head.appendChild(tema);

    var apple = document.createElement('link');
    apple.rel = 'apple-touch-icon';
    apple.href = 'https://cpvqnvonltcuzsnoigci.supabase.co/storage/v1/object/public/pwa-luare/apple-touch-icon.png';
    document.head.appendChild(apple);

    var capaz = document.createElement('meta');
    capaz.name = 'apple-mobile-web-app-capable';
    capaz.content = 'yes';
    document.head.appendChild(capaz);

    var status = document.createElement('meta');
    status.name = 'apple-mobile-web-app-status-bar-style';
    status.content = 'black-translucent';
    document.head.appendChild(status);

    var titulo = document.createElement('meta');
    titulo.name = 'apple-mobile-web-app-title';
    titulo.content = 'Luare';
    document.head.appendChild(titulo);
  }

  /* ---------- 2. service worker ---------- */
  function registrarSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
    navigator.serviceWorker.register(RAIZ + 'sw.js', { scope: RAIZ })
      .catch(function (e) { console.warn('SW não registrou:', e && e.message); });
  }

  /* ---------- 3. botão de instalar ---------- */
  var eventoInstalar = null;

  function jaInstalado() {
    return window.matchMedia('(display-mode: standalone)').matches ||
           window.navigator.standalone === true;
  }

  function esconderBotao() {
    var b = document.getElementById('luareInstalar');
    if (b) b.remove();
  }

  function mostrarBotao() {
    if (jaInstalado() || document.getElementById('luareInstalar')) return;

    var b = document.createElement('button');
    b.id = 'luareInstalar';
    b.type = 'button';
    b.textContent = '⬇  Instalar app';
    b.setAttribute('aria-label', 'Instalar o CRM como aplicativo');
    b.style.cssText = [
      'position:fixed', 'left:50%', 'transform:translateX(-50%)',
      'bottom:18px', 'z-index:99998',
      'background:#B08145', 'color:#fff', 'border:none',
      'padding:13px 24px', 'border-radius:999px',
      'font:600 15px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      'box-shadow:0 6px 22px rgba(4,21,62,.38)',
      'cursor:pointer', 'letter-spacing:.2px'
    ].join(';');

    b.addEventListener('click', function () {
      if (!eventoInstalar) return;
      eventoInstalar.prompt();
      eventoInstalar.userChoice.then(function () {
        eventoInstalar = null;
        esconderBotao();
      });
    });

    document.body.appendChild(b);
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    eventoInstalar = e;
    mostrarBotao();
  });

  window.addEventListener('appinstalled', function () {
    eventoInstalar = null;
    esconderBotao();
  });

  /* iOS não tem beforeinstallprompt: mostra instrução curta */
  function dicaIOS() {
    if (jaInstalado()) return;
    var iOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    var safari = /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS/.test(navigator.userAgent);
    if (!iOS || !safari) return;
    if (localStorage.getItem('luare_dica_ios') === '1') return;

    var d = document.createElement('div');
    d.style.cssText = [
      'position:fixed', 'left:12px', 'right:12px', 'bottom:16px', 'z-index:99998',
      'background:#04153E', 'color:#fff', 'border-radius:14px', 'padding:14px 16px',
      'font:14px/1.5 -apple-system,BlinkMacSystemFont,sans-serif',
      'box-shadow:0 8px 28px rgba(0,0,0,.35)'
    ].join(';');
    d.innerHTML = '<b>Instalar como app</b><br>Toque em <b>Compartilhar</b> ⬆️ e depois em ' +
                  '<b>Adicionar à Tela de Início</b>.' +
                  '<div style="margin-top:10px;text-align:right">' +
                  '<button style="background:#B08145;color:#fff;border:none;border-radius:8px;' +
                  'padding:8px 16px;font:600 14px inherit">Entendi</button></div>';
    d.querySelector('button').addEventListener('click', function () {
      localStorage.setItem('luare_dica_ios', '1');
      d.remove();
    });
    document.body.appendChild(d);
  }

  function iniciar() {
    injetarManifest();
    registrarSW();
    setTimeout(dicaIOS, 1800);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
