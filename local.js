'use strict';
/* Kayıt katmanı: her şey bu tarayıcıdaki IndexedDB'de durur, hiçbir sunucuya gitmez.
   app.js'in beklediği küçük "db" arayüzünü sağlar: doc(yol).set/delete, collection(ad).where/get/onSnapshot. */
const LOCAL=(()=>{
 const wait=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
 let opening;const open=()=>opening??=new Promise((ok,no)=>{const r=indexedDB.open('market-pos',1);r.onupgradeneeded=()=>r.result.createObjectStore('d');
  r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();ok(r.result)};r.onerror=()=>no(r.error)});
 const write=async fn=>{const t=(await open()).transaction('d','readwrite',{durability:'strict'});
  await new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=t.onerror=()=>{const e=new Error(t.error?.message||'Kayıt yazılamadı');e.code=t.error?.name==='QuotaExceededError'?'quota_exceeded':'unavailable';no(e)};fn(t.objectStore('d'))})};
 const subs=[];let ch=null;try{ch=new BroadcastChannel('market-pos');ch.onmessage=e=>e.data==='*'?location.reload():subs.forEach(s=>s.c===e.data&&s.run())}catch{}
 const tell=c=>ch?.postMessage(c);
 /* "logs" anahtarları günle başlar; gün süzgeci doğrudan anahtar aralığına çevrilir */
 const col=(c,lo='',hi='\uffff')=>{
  const read=async()=>{const s=(await open()).transaction('d').objectStore('d'),r=IDBKeyRange.bound(c+'/'+lo,c+'/'+hi,false,true);
   const [k,v]=await Promise.all([wait(s.getAllKeys(r)),wait(s.getAll(r))]);
   return {docs:k.map((x,i)=>({id:x.slice(c.length+1),data:()=>v[i]})),metadata:{fromCache:false}}};
  return {where:(f,op,v)=>op==='>='?col(c,v,hi):col(c,lo,v),get:read,onSnapshot(ok,no){const s={c,run:()=>read().then(ok,no)};subs.push(s);s.run()}}};
 const db={collection:c=>col(c),doc:k=>{const c=k.slice(0,k.indexOf('/'));return {
  set:async v=>{await write(s=>s.put(v,k));tell(c)},delete:async()=>{await write(s=>s.delete(k));tell(c)}}}};
 return {db,
  replaceAll:async list=>{await write(s=>{s.clear();for(const [k,v] of list)s.put(v,k)});tell('*')},
  save(name,data){const u=URL.createObjectURL(new Blob([data],{type:name.endsWith('.csv')?'text/csv':'application/json'})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)},
  print(html){document.getElementById('prn')?.remove();const f=document.createElement('iframe');f.id='prn';f.title='Yazdırma';f.style.cssText='position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';f.srcdoc=html;document.body.append(f)}}})();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
addEventListener('pointerdown',()=>navigator.storage?.persist?.().catch(()=>{}),{once:true});
