// يخلي الموقع يفتح بدون نت: ملفات الموقع ومكتبات Firebase تنحفظ في الجهاز. البيانات نفسها في ذاكرة Firestore المحلية
const CACHE='rehlatna-v1';
const FILES=['./','index.html','app.js','seed.js','firebase-config.js','manifest.webmanifest','thmanyah-sans-regular.woff2','thmanyah-sans-bold.woff2','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.all(FILES.map(f=>fetch(f,{cache:'reload'}).then(r=>{if(r.ok)return c.put(f,r)})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const u=new URL(req.url);
  const lib=u.origin==='https://www.gstatic.com'&&u.pathname.startsWith('/firebasejs/');
  if(u.origin!==location.origin&&!lib)return;
  const code=req.mode==='navigate'||/\.(html|js)$/.test(u.pathname);
  if(code&&!lib){ // الشبكة أول، والذاكرة لو ما فيه نت
    e.respondWith(fetch(req,{cache:'no-cache'}).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(req,cp))}return res}).catch(()=>caches.match(req,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
  }else{
    e.respondWith(caches.match(req,{ignoreSearch:true}).then(r=>r||fetch(req).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(req,cp))}return res})));
  }
});
