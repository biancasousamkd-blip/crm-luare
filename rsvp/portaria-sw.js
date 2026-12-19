/* Luare Portaria — service worker
   Guarda o app para abrir mesmo com internet ruim no salão.
   NUNCA guarda as chamadas do Supabase: a lista precisa ser a de verdade. */
const VERSAO = 'luare-portaria-v1';
const CASCO = [
  '/crm-luare/rsvp/portaria.html'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSAO)
      .then(c => Promise.all(CASCO.map(u =>
        fetch(u, { cache: 'reload' })
          .then(r => { if (r.ok) return c.put(u, r.clone()); })
          .catch(() => null)
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(
        ks.filter(k => k !== VERSAO && k.startsWith('luare-portaria'))
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // dado de convidado sai sempre da rede — nunca do cache
  if (url.hostname.endsWith('supabase.co')) return;

  // a página: tenta a rede, cai para o cache se estiver sem internet.
  // SÓ a portaria: o escopo /crm-luare/rsvp/ também cobre o convite, a
  // votação e a escolha de buffet — essas NUNCA recebem a portaria.
  var ehPortaria = url.pathname === '/crm-luare/rsvp/portaria.html' ||
                   url.pathname === '/crm-luare/rsvp/portaria';
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    if (!ehPortaria) return;   // deixa o navegador ir na rede, sem cache
    e.respondWith(
      fetch(req)
        .then(r => {
          const copia = r.clone();
          caches.open(VERSAO).then(c => c.put(req, copia)).catch(() => {});
          return r;
        })
        .catch(() => caches.match(req).then(r => r || caches.match('/crm-luare/rsvp/portaria.html')))
    );
    return;
  }

  // biblioteca do leitor de QR e afins: cache primeiro
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok) {
        const copia = r.clone();
        caches.open(VERSAO).then(c => c.put(req, copia)).catch(() => {});
      }
      return r;
    }))
  );
});
