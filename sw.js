// İnternet yokken de açılması için: önce ağ, olmazsa saklanan kopya.
const C='market-pos-v1',F=['./','index.html','style.css','data.js','local.js','app.js','manifest.webmanifest','vendor/zxing.min.js','icons/192.png','icons/512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('market-pos-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
 const font=/(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname);if(u.origin!==location.origin&&!font)return;
 const put=r=>{if(r.ok||r.type==='opaque'){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(q,k)))}return r};
 e.respondWith(font?caches.match(q).then(m=>m||fetch(q).then(put)):fetch(q).then(put).catch(()=>caches.match(q,{ignoreSearch:true}).then(m=>m||(q.mode==='navigate'?caches.match('index.html'):Response.error()))))});
