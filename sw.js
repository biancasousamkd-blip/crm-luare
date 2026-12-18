/* ============================================================
   LUARE — service worker
   Guarda o "casco" do app (HTML, CSS, JS, ícones) para abrir
   rápido e funcionar com internet instável no evento.

   REGRA DE OURO: dados do banco (Supabase) NUNCA são cacheados.
   Só arquivos estáticos do site. Assim nada fica desatualizado.
   ============================================================ */

const VERSAO = 'luare-v2';
const CASCO = [
  '/crm-luare/',
  '/crm-luare/manifest.webmanifest',
  '/crm-luare/styles.css',
  '/crm-luare/logo.css'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSAO).then(c => {
      // um por um: se um arquivo faltar, os outros ainda entram
      return Promise.all(
        CASCO.map(u => c.add(u).catch(() => null))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // NUNCA passar pelo cache: banco, autenticação, storage
  if (url.hostname.includes('supabase.co') ||
      url.pathname.includes('/rest/v1/') ||
      url.pathname.includes('/auth/v1/') ||
      url.pathname.includes('/storage/v1/') ||
      url.pathname.includes('/rpc/')) {
    return;
  }

  // só o próprio site
  if (url.origin !== location.origin) return;

  // HTML: rede primeiro (para pegar versão nova), cache se falhar
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    e.respondWith(
      fetch(req)
        .then(r => {
          const copia = r.clone();
          caches.open(VERSAO).then(c => c.put(req, copia)).catch(() => {});
          return r;
        })
        .catch(() => caches.match(req).then(r => r || caches.match('/crm-luare/')))
    );
    return;
  }

  // estáticos (css/js/png): cache primeiro, atualiza em segundo plano
  if (/\.(css|js|png|jpg|jpeg|webp|svg|woff2?|ttf)$/i.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(cacheado => {
        const rede = fetch(req).then(r => {
          if (r && r.ok) {
            const copia = r.clone();
            caches.open(VERSAO).then(c => c.put(req, copia)).catch(() => {});
          }
          return r;
        }).catch(() => cacheado);
        return cacheado || rede;
      })
    );
    return;
  }
});
