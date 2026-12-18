/* Luare Financeiro — service worker */
const VERSAO = 'luare-fin-v1';
const CASCO = [
  '/crm-luare/financeiro/',
  '/crm-luare/financeiro/index.html',
  '/crm-luare/financeiro/fin.css?v=20261218a',
  '/crm-luare/financeiro/fin-api.js?v=20261218a',
  '/crm-luare/financeiro/fin-app.js?v=20261218a'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSAO).then(c =>
      Promise.all(CASCO.map(u =>
        fetch(u).then(r => { if (r.ok) return c.put(u, r.clone()); })
          .catch(() => null)
      ))
    ).then(() => self.skipWaiting())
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

  // nunca cacheia Supabase — dado financeiro tem de ser sempre fresco
  if (url.hostname.endsWith('supabase.co')) return;

  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    e.respondWith(
      fetch(req).then(r => {
        const copia = r.clone();
        caches.open(VERSAO).then(c => c.put(req, copia)).catch(() => {});
        return r;
      }).catch(() => caches.match(req).then(r => r || caches.match('/crm-luare/financeiro/index.html')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(hit => {
      if (hit) return hit;
      return fetch(req).then(r => {
        if (r.ok) {
          const copia = r.clone();
          caches.open(VERSAO).then(c => c.put(req, copia)).catch(() => {});
        }
        return r;
      });
    })
  );
});
