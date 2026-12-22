// Service Worker من قالب الكِت: يفتح بسرعة على نت ضعيف ويشتغل بدون نت. البيانات نفسها في ذاكرة Firestore المحلية
// غيّر V مع كل نشر
const V = 'rehlatna-v16';
const OLD = location.hostname.endsWith('.github.io');
const SHELL = ['./', 'index.html', 'ux-kit/ux-kit.css', 'ux-kit/ux-kit.js', 'rehlatna.css', 'rehlatna-ux.js', 'app.js', 'db.js', 'demo-fb.js', 'firebase-config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// ملفات الموقع الأساسية تنحفظ كلها مع بعض وقت التثبيت بس: ما يختلط index.html جديد مع app.js قديم لو انقطع النت
const SHELL_URLS = new Set(SHELL.map(u => new URL(u, self.location).href.replace(/[?#].*$/, '')));
const fromMem = new Set();
const CACHE_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'];
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // الرابط القديم (GitHub Pages) انتقل. التحويل من هنا يبقى شغالًا على الجوالات حتى بعد ما يوقف الموقع القديم
  if (OLD && e.request.mode === 'navigate') { e.respondWith(Response.redirect('https://rehlatna-sa.web.app/')); return; }
  if (u.origin === location.origin) {
    // من الشبكة أولًا. لو ما ردّت خلال ثانيتين (نت ضعيف) أو ما فيه نت: من الذاكرة، والتحميل يكمل بالخلفية
    const shell = SHELL_URLS.has(u.origin + u.pathname);
    const net = fetch(new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'})).then(r => { if (r.ok && !shell) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))); } return r; });
    const cached = () => caches.match(e.request, {ignoreSearch: true}).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined));
    e.waitUntil(net.catch(() => {}));
    const nav = e.request.mode === 'navigate';
    if (!nav && fromMem.has(e.clientId)) { e.respondWith(cached().then(r => r || net)); return; }
    e.respondWith(new Promise(res => {
      let done = false; const ok = r => { if (!done) { done = true; res(r); } };
      const mem = r => { if (nav && !done) fromMem.add(e.resultingClientId); ok(r); };
      const t = setTimeout(() => cached().then(r => { if (r) mem(r); }), 2000);
      net.then(r => { clearTimeout(t); ok(r); }, () => { clearTimeout(t); cached().then(r => r ? mem(r) : ok(Response.error())); });
    }));
  } else if (CACHE_HOSTS.includes(u.hostname)) {
    // خطوط ومكتبات ثابتة الإصدار: من الذاكرة أولًا
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const c = res.clone(); caches.open(V).then(x => x.put(e.request, c)); return res; })));
  }
});
