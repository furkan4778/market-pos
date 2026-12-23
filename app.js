'use strict';
/* ---------- yardımcılar: para hep kuruş (tam sayı), miktar en çok 3 ondalık ---------- */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS={get(k,d){try{return JSON.parse(localStorage.getItem('pos.'+k))??d}catch{return d}},
 set(k,v){try{localStorage.setItem('pos.'+k,JSON.stringify(v));return true}catch{return false}}};
const nf=new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2}),qf=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:3});
const tl=k=>(k<0?'-':'')+'₺'+nf.format(Math.abs(k||0)/100),plain=k=>nf.format((k||0)/100),qt=q=>qf.format(q||0);
const r3=n=>Math.round(n*1000)/1000,sum=(a,f=x=>x)=>a.reduce((s,x)=>s+(f(x)||0),0);
function num(s,money){s=String(s??'').replace(/[₺\s]/g,'');if(!s)return NaN;
 if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(money&&/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
 return /^-?\d*\.?\d+$|^-?\d+\.$/.test(s)?+s:NaN}
const kr=s=>Math.round(num(s,true)*100);
const p2=n=>String(n).padStart(2,'0');
const ymd=(d=new Date())=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const back=n=>{const d=new Date();d.setHours(12);d.setDate(d.getDate()-n);return ymd(d)};
const dmy=s=>s?s.split('-').reverse().join('.'):'';
const hm=t=>{const d=new Date(t);return p2(d.getHours())+':'+p2(d.getMinutes())},when=t=>dmy(ymd(new Date(t)))+' '+hm(t);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const norm=s=>String(s??'').toLocaleLowerCase('tr').replace(/[ıİ]/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c');
const clone=o=>JSON.parse(JSON.stringify(o));
const PM={nakit:'Nakit',kart:'Kart',yemek:'Yemek kartı',havale:'Havale / EFT',veresiye:'Veresiye',puan:'Puan'};
let tT;function toast(m,bad){const t=$('#toast');t.textContent=m;t.className='on'+(bad?' bad':'');clearTimeout(tT);tT=setTimeout(()=>t.className='',bad?5000:2600)}
let ac;function beep(ok=true){try{ac??=new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=ok?1500:260;g.gain.value=.07;o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+(ok?.07:.3))}catch{}}

/* ---------- veri: her cihaz yalnız kendi "logs" ve "agg" belgelerini yazar, çakışma olmaz ----------
 agg/<cihaz>: stok, veresiye, puan, tedarikçi borcu farkları + açık vardiya. Gerçek değer = tüm cihazların toplamı. */
const COLL=['products','customers','suppliers','campaigns','staff','parked','settings','agg','logs'];
const M=Object.fromEntries(COLL.map(c=>[c,{}]));
let OLD={},oldFrom=null,db=null,dev='',ready=false,mode='wait',Q=LS.get('queue',{}),busy=0,stuck=new Set,slow=false;
const BASE=back(35),def=new Set;
const body=o=>JSON.stringify(o);
let saveQT;const saveQ=now=>{clearTimeout(saveQT);if(now)LS.set('queue',Q);else saveQT=setTimeout(()=>LS.set('queue',Q),300)};
function putAll(list){for(const [c,id,b] of list){if(b)M[c][id]=b;else delete M[c][id];Q[c+'/'+id]=b||null;stuck.delete(c+'/'+id)}
 sums=null;saveQ(true);flush();changed()}
const put=(c,id,b)=>putAll([[c,id,b]]);
const flying=new Set;
function flush(){status();if(!db)return;
 for(const k of Object.keys(Q)){if(flying.size>=4)break;if(flying.has(k)||stuck.has(k))continue;
  const b=Q[k],ref=db.doc(k);flying.add(k);
  (b?ref.set(clone(b)):ref.delete()).then(()=>{if(Q[k]===b)delete Q[k];saveQ();flying.delete(k);flush()},e=>{
   if(['invalid_argument','quota_exceeded','transform_error'].includes(e.code)){stuck.add(k);flying.delete(k);
    toast(e.code==='quota_exceeded'?'Bu cihazda yer kalmadı, kayıt yazılamadı. Yedek alıp yer açın.':'Kayıt yazılamadı',true);flush()}
   else setTimeout(()=>{flying.delete(k);flush()},3000+Math.random()*2000)})}
 status()}
const needBk=()=>Object.keys(M.logs).length>0&&Date.now()-LS.get('bk',LS.get('first',Date.now()))>3*864e5;
function status(){const s=$('#sync'),n=Object.keys(Q).length;let t,b=0;
 if(mode==='local'){t='Kalıcı kayıt kapalı';b=1}else if(!ready){t=slow?'Kayıtlar açılamıyor':'Açılıyor…';b=slow}
 else if(stuck.size){t=stuck.size+' kayıt yazılamadı';b=1}else if(slow){t='Kayıt sorunu';b=1}else if(n)t=n+' kayıt yazılıyor';else if(needBk()){t='Yedek alın';b=1}else t='Kayıtlı';
 s.textContent=t;s.className=b?'bad':''}
function sub(c,q){q.onSnapshot(s=>{const m={};
  s.docs.forEach(d=>{const b=d.data();if(b)m[d.id]=b});
  for(const id in M[c]){const mine=M[c][id];if(mine.dev===dev&&mine.seq&&(!m[id]||m[id].seq<mine.seq))m[id]=mine}
  for(const k in Q){const i=k.indexOf('/');if(k.slice(0,i)!==c)continue;const id=k.slice(i+1),b=Q[k];
   if(!b)delete m[id];else if(m[id]?.seq>b.seq)delete Q[k];else m[id]=b}
  M[c]=m;sums=null;
  if(!s.metadata.fromCache){def.add(c);if(def.size===COLL.length){slow=false;clearTimeout(slowT);if(!ready){ready=true;boot()}}}
  status();if(ready)changed()},
 e=>{slow=true;status();toast('Kayıtlar okunamadı. Gizli sekme kullanmayın, sayfayı yenileyin.',true)})}
let slowT;
async function lockDev(){let b=LS.get('dev');if(!b){b=Math.random().toString(36).slice(2,5).toUpperCase();LS.set('dev',b)}
 if(!navigator.locks)return b;
 const take=(n,o)=>new Promise(r=>{try{navigator.locks.request('pos-'+b+n,o,l=>{r(!!l);return l?new Promise(()=>{}):null}).catch(e=>r(/Abort|Timeout/.test(e.name)?false:null))}catch{r(null)}});
 for(let i=1;i<9;i++){const ok=await take(i,i===1?{signal:AbortSignal.timeout(1500)}:{ifAvailable:true});if(ok!==false)return i===1?b:b+i}
 return b+Math.random().toString(36).slice(2,4)}
async function start(){
 dev=await lockDev();
 slowT=setTimeout(()=>{if(!ready){slow=true;status()}},10000);
 db=window.indexedDB?LOCAL.db:null;
 if(!db){clearTimeout(slowT);slow=false;mode='local';dev+='L';for(const k in Q){const i=k.indexOf('/');if(Q[k])M[k.slice(0,i)][k.slice(i+1)]=Q[k]}ready=true;boot();return}
 mode='db';for(const c of COLL)sub(c,c==='logs'?db.collection(c).where('day','>=',BASE):db.collection(c));
 flush()}
/* toplamlar */
let sums=null;
function S(){if(sums)return sums;const s={stock:{},cus:{},pts:{},sup:{}};
 for(const a of Object.values(M.agg))for(const k in s)for(const i in a[k]||{})s[k][i]=r3((s[k][i]||0)+a[k][i]);return sums=s}
const stock=id=>S().stock[id]||0,debt=id=>S().cus[id]||0,pts=id=>S().pts[id]||0,sdebt=id=>S().sup[id]||0;
const cfg=()=>({name:'Marketim',addr:'',tel:'',vkn:'',foot:'Bizi tercih ettiğiniz için teşekkür ederiz',pt:0,scale:'27',banks:[{n:'Banka POS',r:0}],...(M.settings.main||{})});
const reg=()=>LS.get('reg','')||'Kasa '+dev;
const myAgg=()=>M.agg[dev],shift=()=>myAgg()?.shift||null;
const list=c=>Object.entries(M[c]).map(([id,b])=>({id,...b}));
const prods=()=>list('products').sort((a,b)=>String(a.name).localeCompare(b.name,'tr'));
const cats=()=>[...new Set(Object.values(M.products).map(p=>p.cat||'Diğer'))].sort((a,b)=>a.localeCompare(b,'tr'));

/* tek kayıt noktası: olay günlüğü + toplam farkları birlikte yazılır */
function commit(ev,fx={}){
 const a=clone(myAgg()||{dev,seq:0,no:0,stock:{},cus:{},pts:{},sup:{},shift:null});
 ev={id:uid(),t:Date.now(),u:me().name,...ev};
 for(const k of ['stock','cus','pts','sup'])for(const i in fx[k]||{})a[k][i]=r3((a[k][i]||0)+fx[k][i]);
 if(ev.k==='s'||ev.k==='r'){a.no++;ev.no=dev+'-'+String(a.no).padStart(6,'0')}
 if(ev.k==='o')a.shift={id:ev.id,t:ev.t,u:ev.u,open:ev.a,sale:{},ref:{},tah:{},in:0,out:0,n:0,rn:0,disc:0};
 const s=a.shift,add=(o,ps)=>ps.forEach(p=>o[p.m]=(o[p.m]||0)+p.a);
 if(s){if(ev.k==='s'){add(s.sale,ev.pay);s.n++;s.disc+=ev.disc||0}if(ev.k==='r'){add(s.ref,ev.pay);s.rn++}if(ev.k==='p')add(s.tah,ev.pay);
  if(ev.k==='c')ev.a>0?s.in+=ev.a:s.out-=ev.a;if((ev.k==='b'||ev.k==='q')&&ev.m==='nakit')s.out+=ev.a}
 if(ev.k==='z')a.shift=null;
 a.seq++;const day=ymd(new Date(ev.t));let n=0,L;while(M.logs[`${day}-${dev}-${n+1}`])n++;
 L=M.logs[`${day}-${dev}-${n}`];if(L&&body(L).length>150000){n++;L=null}
 L=L?{...L,ev:[...L.ev,ev]}:{day,dev,seq:0,ev:[ev]};L.reg=reg();L.seq++;
 putAll([['logs',`${day}-${dev}-${n}`,L],['agg',dev,a]]);return ev}
const expCash=s=>s.open+(s.sale.nakit||0)-(s.ref.nakit||0)+(s.tah.nakit||0)+s.in-s.out;
function evs(from,to,k){const o=[];for(const L of Object.values({...OLD,...M.logs}))if(L.day>=from&&L.day<=to)for(const e of L.ev)if(!k||k.includes(e.k))o.push({...e,reg:L.reg,day:L.day});return o.sort((a,b)=>b.t-a.t)}
const needOld=from=>from<BASE&&(!oldFrom||from<oldFrom)&&db;
async function loadOld(from){let a=from;const got={};while(a<BASE){const d=new Date(a+'T12:00');d.setDate(d.getDate()+60);let b=ymd(d);if(b>BASE)b=BASE;
  (await db.collection('logs').where('day','>=',a).where('day','<',b).get()).docs.forEach(x=>got[x.id]=x.data());a=b}OLD=got;oldFrom=from}

/* ---------- personel ---------- */
let staffId=LS.get('staff',null);
const me=()=>M.staff[staffId]||{name:'Yönetici',role:'yonetici'};
const boss=()=>me().role==='yonetici';
const hash=async(id,p)=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id+':'+p)))].map(b=>p2(b.toString(16))).join('');
function login(force){const st=list('staff');if(!st.length)return go('ayarlar','personel');
 dlg({title:'Kasiyer seçin',force,ok:'Giriş yap',html:`<div class="fg"><label class="f">Kasiyer<select name="id">${st.map(s=>`<option value="${esc(s.id)}" ${s.id===staffId?'selected':''}>${esc(s.name)} (${s.role==='yonetici'?'yönetici':'kasiyer'})</option>`).join('')}</select></label><label class="f">PIN<input name="pin" type="password" inputmode="numeric" autocomplete="off"></label></div>`,
 async done(f){const s=M.staff[f.id];if(s.pin&&await hash(f.id,f.pin)!==s.pin)return 'PIN yanlış, tekrar deneyin.';staffId=f.id;LS.set('staff',staffId);frame();go('satis')}})}

/* ---------- pencere ---------- */
let D=null;
function dlg(o){D=o;const d=$('#dlg');d.className=o.wide?'wide':'';
 d.innerHTML=`<form id="df" novalidate><div class="dh"><h2>${esc(o.title)}</h2>${o.force?'':'<button type="button" data-a="close">Kapat</button>'}</div><div class="db">${o.html}<p class="err" id="derr" role="alert"></p>${o.ok?`<div class="btns"><button class="pri" type="submit">${esc(o.ok)}</button>${o.extra||''}</div>`:''}</div></form>`;
 if(!d.open)d.showModal();o.open?.(d);const i=$('[autofocus]',d);if(i){i.focus();i.select?.()}}
function closeDlg(){D?.close?.();D=null;$('#dlg').close();$('#dlg').innerHTML=''}
const ask=(title,html,ok,fn)=>dlg({title,html:`<p>${html}</p>`,ok,done:fn});
$('#dlg').addEventListener('cancel',e=>{e.preventDefault();if(!D?.force)closeDlg()});
$('#dlg').addEventListener('submit',async e=>{e.preventDefault();const d=D;if(!d?.done||d.run)return;d.run=1;
 const f=Object.fromEntries(new FormData(e.target));let r;try{r=await d.done(f)}catch(x){r='İşlem yapılamadı: '+x.message}d.run=0;
 if(typeof r==='string'){if($('#derr'))$('#derr').textContent=r}else if(D===d)closeDlg()});

/* ---------- sepet ---------- */
let C=LS.get('cart',null)||{lines:[]};
const saveC=()=>{LS.set('cart',C);drawCart()};
function campFor(p,q,u){let best=0,name='';const today=ymd();
 for(const c of Object.values(M.campaigns)){if(!c.on||c.from&&today<c.from||c.to&&today>c.to)continue;
  if(c.scope==='p'?c.target!==p.id:c.target&&c.target!==p.cat)continue;let d=0;
  if(c.type==='xy'){if(p.unit!=='kg')d=Math.floor(q/c.x)*(c.x-c.y)*u}else d=Math.round(q*u*c.pct/100);if(d>best){best=d;name=c.name}}
 return {best,name}}
function calc(c=C){const it=[];
 c.lines.forEach((l,i)=>{const p=l.p?M.products[l.p]&&{id:l.p,...M.products[l.p]}:{name:l.name,vat:l.vat,cost:0,cat:'Muhtelif',unit:'adet'};if(!p)return;
  const u=l.price??p.price,g=Math.round(u*l.q),k=l.p&&l.price==null?campFor(p,l.q,u):{best:0};
  it.push({i,p:l.p||'',n:p.name,q:l.q,un:p.unit,u,g,cd:k.best,cn:k.name,t:g-k.best,v:p.vat,c:p.cost||0,cat:p.cat||'Diğer'})});
 const sub=sum(it,x=>x.t);let d=0;if(c.disc)d=Math.min(sub,c.disc.pct?Math.round(sub*c.disc.v/100):c.disc.v);
 let left=d,base=sub;it.forEach(x=>{const y=base?Math.round(left*x.t/base):0;base-=x.t;left-=y;x.t-=y});
 return {it,gross:sum(it,x=>x.g),camp:sum(it,x=>x.cd),d,tot:sub-d}}
function addProd(id,q){const p=M.products[id];if(!p)return;if(p.unit==='kg'&&q==null)return askQty(id);q??=1;
 const l=C.lines.find(x=>x.p===id&&x.price==null);if(l)l.q=r3(l.q+q);else C.lines.push({p:id,q});
 beep();if(stock(id)<(l?.q??q)&&p.track!==false)toast(p.name+': stok yetersiz görünüyor ('+qt(stock(id))+')');saveC()}
function askQty(id,i){const p=id?M.products[id]:{name:C.lines[i].name,unit:'adet'},kg=p.unit==='kg',l=i!=null?C.lines[i]:null;
 dlg({title:p.name,ok:l?'Güncelle':'Sepete ekle',html:`<div class="fg"><label class="${boss()&&l?'':'f'}">${kg?'Ağırlık (kg)':'Adet'}<input class="big-in" name="q" inputmode="decimal" autocomplete="off" autofocus value="${l?qt(l.q).replace(/\./g,''):''}"></label>${boss()&&l?`<label>Birim fiyat (₺)<input class="big-in" name="u" inputmode="decimal" value="${plain(l.price??p.price)}"></label>`:''}</div>${kg?`<div class="quick">${[.25,.5,1,1.5,2].map(x=>`<button type="button" data-a="setq" data-v="${qt(x)}">${qt(x)} kg</button>`).join('')}</div>`:''}`,
 done(f){const q=r3(num(f.q));if(!(q>0)||q>99999)return 'Sıfırdan büyük bir miktar girin.';if(!kg&&q%1)return 'Adet tam sayı olmalı.';
  if(!l)return void addProd(id,q);const u=f.u!=null?kr(f.u):null;if(f.u!=null&&!(u>=0))return 'Fiyatı kontrol edin.';
  l.q=q;if(u!=null&&u!==(l.price??p.price))l.price=u;saveC()}})}
function byCode(code){code=code.trim();const ps=Object.entries(M.products).filter(([,p])=>p.on!==false);
 const x=ps.find(([,p])=>p.code&&p.code===code);if(x){addProd(x[0]);return true}
 const pre=cfg().scale;if(pre&&/^\d{13}$/.test(code)&&code.startsWith(pre)){const s=ps.find(([,p])=>p.plu&&+p.plu===+code.slice(2,7)&&p.unit==='kg');if(s){addProd(s[0],+code.slice(7,12)/1000);return true}}
 return false}
function scan(code){if(byCode(code))return true;beep(false);
 if(boss()&&/^\d{6,14}$/.test(code)){ask('Barkod kayıtlı değil',`<b>${esc(code)}</b> barkodlu ürün bulunamadı. Şimdi ekleyebilirsiniz.`,'Yeni ürün ekle',()=>{setTimeout(()=>prodForm(null,code))})}else toast(code+' bulunamadı',true);return false}

/* ---------- çerçeve ---------- */
const IC={satis:'M3 4h2l2.4 11h10.2L20 7H6M9 20h.01M17 20h.01',fisler:'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',urunler:'M3 12V4h8l10 10-8 7zM7.5 8h.01',stok:'M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9',musteriler:'M8 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-4 3-6 6-6s6 2 6 6M16 4.5a3.5 3.5 0 010 6.500M18 14.500c2.500.8 4 2.700 4 5.500',kasa:'M3 10h18v10H3zM6 10V4h12v6M10 15h4',raporlar:'M4 20V11M10 20V4M16 20v-7M21 20H3',ayarlar:'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',diger:'M4 6h16M4 12h16M4 18h16'};
const NAV=[['satis','Satış'],['fisler','Fişler, iade'],['urunler','Ürünler'],['stok','Stok'],['musteriler','Müşteriler'],['kasa','Kasa'],['raporlar','Raporlar'],['ayarlar','Ayarlar']];
const allowed=()=>NAV.filter(([k])=>boss()||['satis','fisler','musteriler','kasa'].includes(k));
let V='satis',tab={},search={},lim=100;
const nb=([k,n])=>`<button type="button" data-a="go" data-id="${k}" ${V===k?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>${n}</button>`;
function frame(){const a=allowed();$('#nav').innerHTML=a.map(nb).join('');
 const t=['satis',boss()?'urunler':'fisler','kasa',boss()?'raporlar':'musteriler'].map(k=>[k,{fisler:'Fişler'}[k]||NAV.find(x=>x[0]===k)[1]]);
 $('#tabs').innerHTML=[...t,['diger','Diğer']].map(nb).join('');$('#who').textContent=me().name;
 $('#ttl').textContent=V==='satis'?cfg().name:NAV.find(x=>x[0]===V)[1]}
function go(v,t){if(!ready)return;if(!allowed().some(x=>x[0]===v))v='satis';V=v;if(t)tab[v]=t;lim=100;const el=$('#view');el.className=v==='satis'?'sale':'';el.scrollTop=0;
 el.innerHTML=VW[v].html();try{if(location.hash.slice(1)!==v)history.replaceState(null,'','#'+v)}catch{}frame();draw()}
const draw=()=>{VW[V].draw();stackLabels()};
let pend=false,raf=0;
function changed(){if(raf||!ready)return;raf=requestAnimationFrame(()=>{raf=0;frame();
 if(V==='satis'){draw();return}const a=document.activeElement;if(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)&&$('#body')?.contains(a)){pend=true;return}draw()})}
$('#view').addEventListener('focusout',()=>{if(pend)setTimeout(()=>{if(!$('#body')?.contains(document.activeElement)){pend=false;draw()}},50)});
function stackLabels(){$$('.stack').forEach(t=>{const h=[...t.rows[0]?.cells||[]].map(c=>c.textContent);[...t.tBodies].forEach(b=>[...b.rows].forEach(r=>[...r.cells].forEach((c,i)=>c.dataset.l=h[i]||'')))})}
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(VW[h]&&h!==V)go(h)});
function boot(){if(!LS.get('first'))LS.set('first',Date.now());const h=location.hash.slice(1);if(staffId&&!M.staff[staffId])staffId=null;frame();
 go(VW[h]?h:'satis');status();if(!staffId&&list('staff').length)login(true)}
const table=(h,rows,none='Kayıt yok.')=>rows.length?`<table class="stack"><thead><tr>${h.map(x=>x[0]==='>'?`<th class="r">${x.slice(1)}</th>`:`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`:`<p class="empty">${none}</p>`;
const tabsHTML=(v,a)=>`<div class="tabs">${a.map(([k,n])=>`<button type="button" data-a="tab" data-id="${k}" aria-pressed="${(tab[v]||a[0][0])===k}">${n}</button>`).join('')}</div>`;
const finder=(ph)=>`<input id="q-${V}" data-i="search" type="search" placeholder="${ph}" aria-label="${ph}" value="${esc(search[V]||'')}" autocomplete="off">`;
const hit=(...f)=>{const q=norm(search[V]);return !q||norm(f.join(' ')).includes(q)};

/* ---------- görünümler ---------- */
let cat='';const VW={};
VW.satis={html:()=>`<section id="shop"><div class="find"><input id="find" type="search" placeholder="Barkod okutun veya ürün adı yazın" aria-label="Barkod veya ürün adı" autocomplete="off" enterkeyhint="done"><button type="button" data-a="cam">Kamera</button></div><div class="chips" id="chips"></div><div id="grid"></div></section>
<aside id="cart" aria-label="Sepet"></aside><button id="cbar" type="button" data-a="opencart"></button>`,
draw(){drawGrid();drawCart()}};
function drawGrid(){const g=$('#grid');if(!g)return;const all=prods().filter(p=>p.on!==false),q=norm($('#find').value),any=all.length;
 $('#chips').innerHTML=any?[['','Tümü'],...(all.some(p=>p.fav)?[['*','Sık satılan']]:[]),...cats().map(c=>[c,c])].map(([k,n])=>`<button type="button" data-a="cat" data-id="${esc(k)}" aria-pressed="${cat===k}">${esc(n)}</button>`).join('')+'<button type="button" data-a="misc">Barkodsuz ürün</button>':'';
 if(!any){g.innerHTML=`<div class="hero"><h2>Kasa hazır, raflar boş</h2><p>Satışa başlamak için ürün ekleyin. Denemek isterseniz 45 örnek ürün yükleyebilirsiniz; fiyatlar ve barkodlar örnektir, sonradan tek dokunuşla silinir.</p>${boss()?'<button type="button" data-a="sample">Örnek ürünleri yükle</button><button type="button" data-a="newprod">İlk ürünümü ekle</button>':''}</div>`;return}
 let l=all.filter(p=>q?norm(p.name+' '+(p.code||'')+' '+(p.cat||'')).includes(q):!cat||(cat==='*'?p.fav:(p.cat||'Diğer')===cat));const n=l.length;l=l.slice(0,80);
 g.innerHTML=l.map(p=>{const s=stock(p.id);return `<button type="button" class="tag" data-a="add" data-id="${esc(p.id)}"><b>${esc(p.name)}</b>${s<=0?'<em>Stokta yok</em>':s<=(p.min||0)?`<em>Son ${qt(s)}</em>`:''}<span><strong class="num">${tl(p.price)}</strong><i>${p.unit==='kg'?'kg':'adet'}</i></span></button>`}).join('')+(n>80?`<p class="mut">${n-80} ürün daha var, aramayla daraltın.</p>`:'')||'<p class="empty">Aramaya uyan ürün yok.</p>'}
function drawCart(){const el=$('#cart');if(!el)return;const c=calc(),cu=M.customers[C.cust],sc=$('#lines')?.scrollTop||0,n=c.it.length,pk=Object.keys(M.parked).length;
 el.innerHTML=`<div class="chead"><h2>Sepet</h2><button type="button" data-a="parked" ${pk?'':'disabled'}>Bekleyen ${pk||''}</button><button type="button" data-a="park" ${n?'':'disabled'}>Beklet<kbd>F4</kbd></button><button type="button" id="cclose" data-a="closecart">Ürünler</button></div>
<div id="lines">${c.it.map(x=>`<div class="ln"><b>${esc(x.n)}</b><span class="num r">${tl(x.g-x.cd)}</span><div class="qty"><button type="button" data-a="dec" data-id="${x.i}" aria-label="Azalt">−</button><button type="button" data-a="qty" data-id="${x.i}">${qt(x.q)}${x.un==='kg'?' kg':''}</button><button type="button" data-a="inc" data-id="${x.i}" aria-label="Artır">+</button><small>${tl(x.u)}</small></div><button type="button" class="txt" data-a="rm" data-id="${x.i}" aria-label="${esc(x.n)} sil">Sil</button>${x.cd?`<small class="pos">${esc(x.cn)}: ${tl(-x.cd)}</small>`:''}</div>`).join('')||'<p class="empty">Sepet boş. Ürün okutun veya listeden seçin.</p>'}</div>
<div id="sum"><button type="button" class="cust" data-a="pickcust"><span>${cu?esc(cu.name):'Müşteri seç'}</span><small>${cu?`Borç ${tl(debt(C.cust))}`+(cfg().pt?`, puan ${tl(pts(C.cust))}`:''):'isteğe bağlı'}</small></button>
<div><button type="button" class="txt" data-a="disc" ${n?'':'disabled'}>${c.d?'İndirimi değiştir':'İndirim ekle'}</button><button type="button" class="txt" data-a="clear" ${n?'':'disabled'}>Sepeti boşalt</button></div>${c.d?`<div><span>Sepet indirimi</span><b>${tl(-c.d)}</b></div>`:''}</div>
<div class="total"><b>Toplam</b><span class="num">${tl(c.tot)}</span></div>
<div class="pay"><button type="button" class="yel" data-a="pay" data-id="nakit" ${n?'':'disabled'}>Nakit<kbd>F8</kbd></button><button type="button" class="pri" data-a="pay" data-id="kart" ${n?'':'disabled'}>Kart<kbd>F9</kbd></button><button type="button" data-a="pay" data-id="yemek" ${n?'':'disabled'}>Diğer veya parçalı ödeme<kbd>F10</kbd></button></div>`;
 $('#lines').scrollTop=sc;$('#cbar').innerHTML=`<b>Sepet, ${n} ürün</b><span class="num">${tl(c.tot)}</span>`}

VW.fisler={html:()=>`<div class="bar">${finder('Fiş no, müşteri veya ürün ara')}<label>Tarih<input id="fday" type="date" data-i="fday" value="${tab.fday||ymd()}"></label></div><div id="body"></div>`,
draw(){const d=tab.fday||ymd();if(needOld(d)){$('#body').innerHTML='<p class="empty">Eski fişler yükleniyor…</p>';loadOld(d).then(()=>V==='fisler'&&draw(),()=>$('#body').innerHTML='<p class="empty">Eski fişler yüklenemedi. Bağlantıyı kontrol edip tarihi yeniden seçin.</p>');return}
 const q=search.fisler,l=evs(q?(oldFrom&&oldFrom<BASE?oldFrom:BASE):d,q?ymd():d,'sr').filter(e=>hit(e.no,M.customers[e.cu]?.name,e.it.map(x=>x.n).join(' ')));
 $('#body').innerHTML=table(['Fiş no','Saat','Kasiyer','Ödeme','>Tutar'],l.slice(0,lim).map(e=>`<tr data-a="fis" data-id="${esc(e.id)}"><td>${esc(e.no)}${e.k==='r'?' <span class="neg">iade</span>':''}</td><td>${q?when(e.t):hm(e.t)}</td><td>${esc(e.u)}</td><td>${e.pay.map(p=>PM[p.m]).join(' + ')}</td><td class="r ${e.k==='r'?'neg':''}">${tl(e.k==='r'?-e.tot:e.tot)}</td></tr>`),q?'Aramaya uyan fiş yok.':'Bu tarihte fiş yok.')+more(l.length)}};
const more=n=>n>lim?`<div class="btns"><button type="button" data-a="more">Daha fazla göster (${n-lim})</button></div>`:'';

VW.urunler={html:()=>`${tabsHTML('urunler',[['liste','Ürün listesi'],['kampanya','Kampanyalar']])}<div id="body0">${(tab.urunler||'liste')==='liste'?`<div class="bar">${finder('Ürün adı, barkod veya kategori ara')}<button type="button" class="pri" data-a="newprod">Yeni ürün</button><button type="button" data-a="bulk">Toplu fiyat</button><button type="button" data-a="import">Excel'den al</button><button type="button" data-a="expprod">Excel'e aktar</button><button type="button" data-a="labels">Raf etiketi</button></div>`:'<div class="bar"><button type="button" class="pri" data-a="camp">Yeni kampanya</button></div>'}</div><div id="body"></div>`,
draw(){if(tab.urunler==='kampanya'){$('#body').innerHTML=table(['Kampanya','Kural','Geçerli olduğu','Tarih','Durum'],list('campaigns').map(c=>`<tr data-a="camp" data-id="${esc(c.id)}"><td>${esc(c.name)}</td><td>${c.type==='xy'?`${c.x} al ${c.y} öde`:`%${qt(c.pct)} indirim`}</td><td>${esc(c.scope==='p'?M.products[c.target]?.name||'Silinmiş ürün':c.target||'Tüm ürünler')}</td><td>${c.from||c.to?dmy(c.from)+' – '+dmy(c.to):'Süresiz'}</td><td>${c.on?'Açık':'Kapalı'}</td></tr>`),'Henüz kampanya yok. “3 al 2 öde” veya yüzde indirim tanımlayabilirsiniz; kasada kendiliğinden uygulanır.');return}
 const l=prods().filter(p=>hit(p.name,p.code,p.cat));$('#body').innerHTML=table(['Ürün','Kategori','Barkod','>Alış','>Satış','>KDV','>Stok'],l.slice(0,lim).map(p=>`<tr data-a="editprod" data-id="${esc(p.id)}"><td>${esc(p.name)}${p.on===false?' <small>(satışa kapalı)</small>':''}</td><td>${esc(p.cat)}</td><td>${esc(p.code)}</td><td class="r">${tl(p.cost)}</td><td class="r"><b>${tl(p.price)}</b></td><td class="r">%${p.vat}</td><td class="r ${stock(p.id)<=(p.min||0)?'neg':''}">${qt(stock(p.id))} ${p.unit}</td></tr>`),'Ürün bulunamadı.')+more(l.length)+(l.some(p=>p.sample)?'<p class="mut" style="margin-top:14px">Listede örnek ürünler var; fiyatları ve barkodları gerçek değildir. <button type="button" class="txt" data-a="delsample">Örnekleri sil</button></p>':'')}};

VW.stok={html:()=>`${tabsHTML('stok',[['durum','Stok durumu'],['alis','Mal kabul'],['ted','Tedarikçiler'],['har','Hareketler']])}<div id="body"></div>`,
draw(){const t=tab.stok||'durum',b=$('#body');
 if(t==='durum'){const l=prods(),low=l.filter(p=>stock(p.id)<=(p.min||0)),soon=ymd(new Date(Date.now()+30*864e5)),ex=l.filter(p=>p.exp&&p.exp<=soon).sort((a,b)=>a.exp<b.exp?-1:1);
  b.innerHTML=`<div class="key"><div>Stok değeri (alış)<span class="num">${tl(sum(l,p=>Math.max(0,stock(p.id))*(p.cost||0)))}</span></div><div>Stok değeri (satış)<span class="num">${tl(sum(l,p=>Math.max(0,stock(p.id))*p.price))}</span></div><div>Azalan veya biten<span class="num">${low.length} ürün</span></div></div>
<div class="btns" style="margin:0 0 20px"><button type="button" class="pri" data-a="stockadj">Sayım, fire veya düzeltme</button><button type="button" data-a="explow">Sipariş listesini indir</button></div>
<div class="cols"><section><h2>Sipariş verilecekler</h2>${table(['Ürün','>Kalan','>Kritik'],low.slice(0,200).map(p=>`<tr data-a="stockadj" data-id="${esc(p.id)}"><td>${esc(p.name)}</td><td class="r neg">${qt(stock(p.id))} ${p.unit}</td><td class="r">${qt(p.min)}</td></tr>`),'Kritik seviyenin altında ürün yok.')}</section><section><h2>Son kullanma tarihi yaklaşanlar</h2>${table(['Ürün','>Tarih','>Stok'],ex.map(p=>`<tr data-a="editprod" data-id="${esc(p.id)}"><td>${esc(p.name)}</td><td class="r ${p.exp<ymd()?'neg':''}">${dmy(p.exp)}${p.exp<ymd()?' geçti':''}</td><td class="r">${qt(stock(p.id))}</td></tr>`),'30 gün içinde tarihi dolacak ürün yok.')}</section></div>`}
 if(t==='alis'){const P=LS.get('buy',{sup:'',m:'veresiye',it:[]});b.innerHTML=`<div class="bar"><label>Tedarikçi<select id="bsup" data-i="buy" data-k="sup"><option value="">Seçilmedi</option>${list('suppliers').map(s=>`<option value="${esc(s.id)}" ${P.sup===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label><label>Ödeme<select id="bm" data-i="buy" data-k="m">${[['veresiye','Borca yaz'],['nakit','Kasadan nakit'],['havale','Havale / EFT'],['kart','Kart']].map(([k,n])=>`<option value="${k}" ${P.m===k?'selected':''}>${n}</option>`).join('')}</select></label><button type="button" data-a="buyadd">Ürün ekle</button><button type="button" data-a="sup">Yeni tedarikçi</button></div>
${table(['Ürün','>Miktar','>Birim alış','>Tutar',''],P.it.map((x,i)=>`<tr><td>${esc(M.products[x.p]?.name)}</td><td class="r">${qt(x.q)}</td><td class="r">${tl(x.c)}</td><td class="r">${tl(Math.round(x.c*x.q))}</td><td class="r"><button type="button" class="txt" data-a="buyrm" data-id="${i}">Sil</button></td></tr>`),'Gelen malları ürün ekleyerek girin; kaydedince stok artar, alış fiyatı güncellenir.')}
${P.it.length?`<div class="btns"><button type="button" class="pri" data-a="buysave">Mal kabulü kaydet, ${tl(sum(P.it,x=>Math.round(x.c*x.q)))}</button></div>`:''}`}
 if(t==='ted')b.innerHTML=`<div class="bar"><button type="button" class="pri" data-a="sup">Yeni tedarikçi</button></div>`+table(['Tedarikçi','Telefon','>Borcumuz',''],list('suppliers').map(s=>`<tr data-a="sup" data-id="${esc(s.id)}"><td>${esc(s.name)}</td><td>${esc(s.tel)}</td><td class="r">${tl(sdebt(s.id))}</td><td class="r"><button type="button" data-a="suppay" data-id="${esc(s.id)}">Ödeme yap</button></td></tr>`),'Henüz tedarikçi yok.');
 if(t==='har'){const l=evs(BASE,ymd(),'ab');b.innerHTML='<p class="mut">Son 35 günün mal kabul, sayım ve fire kayıtları. Satışlar Fişler bölümündedir.</p>'+table(['İşlem','Tarih','Ayrıntı','Kullanıcı'],l.slice(0,lim).map(e=>`<tr><td>${e.k==='b'?'Mal kabul':esc(e.why)}</td><td>${when(e.t)}</td><td>${e.k==='b'?`${e.it.length} kalem, ${tl(e.a)} ${esc(M.suppliers[e.sup]?.name||'')}`:`${esc(e.n)}: ${e.q>0?'+':''}${qt(e.q)}`}</td><td>${esc(e.u)}</td></tr>`))+more(l.length)}}};

VW.musteriler={html:()=>`<div class="bar">${finder('Müşteri adı veya telefon ara')}<button type="button" class="pri" data-a="cust">Yeni müşteri</button></div><div id="body"></div>`,
draw(){const l=list('customers').filter(c=>hit(c.name,c.tel)).sort((a,b)=>debt(b.id)-debt(a.id)||a.name.localeCompare(b.name,'tr'));
 $('#body').innerHTML=`<div class="key"><div>Toplam alacak (veresiye)<span class="num">${tl(sum(list('customers'),c=>Math.max(0,debt(c.id))))}</span></div><div>Kayıtlı müşteri<span class="num">${list('customers').length}</span></div></div>`+table(['Müşteri','Telefon','>Borç','>Limit','>Puan',''],l.slice(0,lim).map(c=>`<tr data-a="custview" data-id="${esc(c.id)}"><td>${esc(c.name)}</td><td>${esc(c.tel)}</td><td class="r ${debt(c.id)>0?'neg':''}">${tl(debt(c.id))}</td><td class="r">${c.limit?tl(c.limit):'Sınırsız'}</td><td class="r">${tl(pts(c.id))}</td><td class="r"><button type="button" data-a="tah" data-id="${esc(c.id)}">Tahsilat al</button></td></tr>`),'Veresiye defteri boş. Müşteri ekleyince kasada veresiye yazabilirsiniz.')+more(l.length)}};

const zBody=s=>{const all=Object.keys(PM).filter(m=>s.sale[m]||s.ref[m]||s.tah[m]);return `<div class="row"><span>Açılış nakdi</span><b>${tl(s.open)}</b></div>${all.map(m=>`<div class="row"><span>${PM[m]} satış${s.ref[m]?`, iade ${tl(-s.ref[m])}`:''}${s.tah[m]?`, tahsilat ${tl(s.tah[m])}`:''}</span><b>${tl((s.sale[m]||0)-(s.ref[m]||0)+(s.tah[m]||0))}</b></div>`).join('')}<div class="row"><span>Kasaya giren</span><b>${tl(s.in)}</b></div><div class="row"><span>Kasadan çıkan</span><b>${tl(-s.out)}</b></div>`};
VW.kasa={html:()=>'<div id="body"></div>',draw(){const s=shift(),l=evs(BASE,ymd(),'cozqp').filter(e=>e.k!=='q'||e.m==='nakit');
 $('#body').innerHTML=`${s?`<div class="key"><div>Kasada olması gereken nakit<span class="num">${tl(expCash(s))}</span></div><div>Vardiya cirosu<span class="num">${tl(sum(Object.values(s.sale))-sum(Object.values(s.ref)))}</span></div><div>Fiş sayısı<span class="num">${s.n}</span></div></div>`:`<div class="key"><div>${esc(reg())}<span class="num">Kasa kapalı</span></div></div>`}
<div class="cols"><section>${s?`<h2>Açık vardiya</h2><p class="mut">${esc(reg())}, ${esc(s.u)} tarafından ${when(s.t)} saatinde açıldı.</p><div class="box" style="margin-top:10px">${zBody(s)}<div class="row big"><span>Beklenen nakit</span><span>${tl(expCash(s))}</span></div></div><div class="btns"><button type="button" class="pri" data-a="zclose">Kasayı kapat (gün sonu)</button><button type="button" data-a="cashin">Para girişi</button><button type="button" data-a="cashout">Para çıkışı, gider</button></div>`:'<h2>Vardiya başlat</h2><p>Satış için çekmecedeki başlangıç parasını girerek kasayı açın.</p><div class="btns"><button type="button" class="pri" data-a="zopen">Kasayı aç</button></div>'}</section>
<section><h2>Kasa hareketleri</h2>${table(['İşlem','Tarih','>Tutar'],l.slice(0,lim).map(e=>`<tr ${e.k==='z'?`data-a="zview" data-id="${esc(e.id)}"`:''}><td>${{o:'Kasa açıldı',z:'Gün sonu raporu',c:esc(e.why||''),p:'Tahsilat: '+esc(M.customers[e.cu]?.name),q:'Tedarikçi ödemesi'}[e.k]}${e.note?` <small>${esc(e.note)}</small>`:''}</td><td>${when(e.t)}</td><td class="r">${tl(e.k==='q'?-e.a:e.k==='p'?e.pay[0].a:e.a)}</td></tr>`),'Henüz kasa hareketi yok.')+more(l.length)}</section></div>`}};

/* raporlar */
let R={from:ymd(),to:ymd(),k:'bugun'};
const RNG=()=>({bugun:['Bugün',ymd(),ymd()],dun:['Dün',back(1),back(1)],h7:['Son 7 gün',back(6),ymd()],ay:['Bu ay',ymd().slice(0,8)+'01',ymd()],g30:['Son 30 gün',back(29),ymd()],yil:['Bu yıl',ymd().slice(0,5)+'01-01',ymd()]});
VW.raporlar={html:()=>`<div class="chips" style="padding-top:0">${Object.entries(RNG()).map(([k,a])=>`<button type="button" data-a="rng" data-id="${k}" aria-pressed="${R.k===k}">${a[0]}</button>`).join('')}</div><div class="bar"><label>Başlangıç<input id="rf" type="date" data-i="rf" value="${R.from}"></label><label>Bitiş<input id="rt" type="date" data-i="rt" value="${R.to}"></label><button type="button" data-a="exprep">Özeti Excel'e aktar</button><button type="button" data-a="expsales">Satışları Excel'e aktar</button></div><div id="body"></div>`,
draw(){const b=$('#body');if(needOld(R.from)){b.innerHTML='<p class="empty">Eski kayıtlar yükleniyor…</p>';loadOld(R.from).then(()=>V==='raporlar'&&draw(),()=>b.innerHTML='<p class="empty">Eski kayıtlar yüklenemedi. Bağlantıyı kontrol edip dönemi yeniden seçin.</p>');return}
 const r=report(),top=Math.max(1,...r.time.map(x=>x[1])),hb=(o,f=x=>x)=>{const a=Object.entries(o).filter(x=>x[1]).sort((x,y)=>y[1]-x[1]),m=Math.max(1,...a.map(x=>x[1]));return a.map(([k,v])=>`<div class="hb"><span>${esc(f(k))}</span><b>${tl(v)}</b><i><u style="width:${Math.max(0,v/m*100)}%"></u></i></div>`).join('')||'<p class="mut">Bu dönemde kayıt yok.</p>'};
 const mi=r.time.findIndex(x=>x[1]===top);
 b.innerHTML=`<div class="key"><div>Net ciro<span class="num">${tl(r.net)}</span></div><div>Brüt kâr${r.exv?` (%${Math.round(r.profit/r.exv*100)})`:''}<span class="num">${tl(r.profit)}</span></div><div>Fiş sayısı<span class="num">${r.n}</span></div><div>Ortalama sepet<span class="num">${tl(r.n?Math.round(r.gross/r.n):0)}</span></div></div>
<h2>${R.from===R.to?'Saatlere':'Günlere'} göre ciro</h2><div class="chart">${r.time.map(([k,v],i)=>`<div title="${esc(k)}: ${tl(v)}" class="${i===mi&&v>0?'top':''}" data-v="${tl(v)}" style="height:${Math.max(0,v/top*100)}%"></div>`).join('')}</div><div class="ax"><span>${r.time[0]?.[0]||''}</span><span>${r.time[r.time.length>>1]?.[0]||''}</span><span>${r.time.at(-1)?.[0]||''}</span></div>
<div class="cols sec"><section><h2>Ödeme türleri</h2>${hb(r.pay,k=>PM[k])}</section><section><h2>Kategoriler</h2>${hb(r.cat)}</section>
<section><h2>En çok satan ürünler</h2>${table(['Ürün','>Miktar','>Ciro','>Kâr'],r.items.slice(0,15).map(x=>`<tr><td>${esc(x.n)}</td><td class="r">${qt(x.q)}</td><td class="r">${tl(x.t)}</td><td class="r">${tl(Math.round(x.k))}</td></tr>`))}</section>
<section><h2>Gelir özeti</h2><div class="box">${[['Satışlar',r.gross],['İadeler',-r.ref],['Net ciro',r.net],['KDV',-r.vat],['Satılan malın maliyeti (KDV hariç)',-r.cost],['Banka komisyonu',-r.fee],['Giderler',-r.exp]].map(([a,v])=>`<div class="row"><span>${a}</span><b>${tl(Math.round(v))}</b></div>`).join('')}<div class="row big"><span>Kalan kâr</span><span>${tl(Math.round(r.profit-r.fee-r.exp))}</span></div></div><p class="mut" style="margin-top:8px">Uygulanan indirimler: ${tl(r.disc)}. Fire: ${tl(Math.round(r.waste))} (alış değeri).</p></section>
<section><h2>Kart tahsilatı, bankaya göre</h2>${table(['Banka','>İşlem','>Tutar','>Komisyon'],Object.entries(r.bank).map(([k,x])=>`<tr><td>${esc(k)}</td><td class="r">${x.n}</td><td class="r">${tl(x.a)}</td><td class="r">${tl(Math.round(x.f))}</td></tr>`),'Kartlı satış yok.')}</section>
<section><h2>KDV dökümü</h2>${table(['Oran','>Matrah','>KDV','>Toplam'],Object.entries(r.vats).map(([k,x])=>`<tr><td>%${esc(k)}</td><td class="r">${tl(x.t-x.v)}</td><td class="r">${tl(x.v)}</td><td class="r">${tl(x.t)}</td></tr>`))}</section>
<section><h2>Kasiyerler</h2>${table(['Kasiyer','>Fiş','>Net ciro'],Object.entries(r.staff).map(([k,x])=>`<tr><td>${esc(k)}</td><td class="r">${x.n}</td><td class="r">${tl(x.t)}</td></tr>`))}</section><section><h2>Giderler</h2>${hb(r.exps)}</section></div>`}};
function report(from=R.from,to=R.to){const E=evs(from,to),r={gross:0,ref:0,n:0,disc:0,vat:0,cost:0,exv:0,fee:0,exp:0,waste:0,pay:{},cat:{},bank:{},vats:{},staff:{},exps:{},time:[]},it={},T={},one=from===to;
 if(one)for(let h=7;h<24;h++)T[p2(h)+':00']=0;else for(let d=new Date(from+'T12:00');ymd(d)<=to;d.setDate(d.getDate()+1))T[dmy(ymd(d)).slice(0,5)+(from.slice(0,4)!==to.slice(0,4)?'.'+d.getFullYear():'')]=0;
 for(const e of E){if(e.k==='c'&&e.a<0&&e.gid){r.exp-=e.a;r.exps[e.why]=(r.exps[e.why]||0)-e.a}if(e.k==='a'&&e.why==='Fire')r.waste-=e.q*(e.c||0);
  if(e.k!=='s'&&e.k!=='r')continue;const g=e.k==='s'?1:-1;if(g>0){r.gross+=e.tot;r.n++;r.disc+=e.disc||0}else r.ref+=e.tot;
  const key=one?p2(new Date(e.t).getHours())+':00':dmy(e.day).slice(0,5)+(from.slice(0,4)!==to.slice(0,4)?'.'+e.day.slice(0,4):'');T[key]=(T[key]||0)+g*e.tot;
  const u=r.staff[e.u]??={n:0,t:0};if(g>0)u.n++;u.t+=g*e.tot;
  for(const p of e.pay){r.pay[p.m]=(r.pay[p.m]||0)+g*p.a;if(p.m==='kart'){const b=r.bank[p.b||'Belirtilmedi']??={n:0,a:0,f:0};b.n++;b.a+=g*p.a;const f=g*p.a*(p.r||0)/100;b.f+=f;r.fee+=f}}
  for(const x of e.it){const v=x.t-Math.round(x.t*100/(100+x.v)),c=x.c*x.q*100/(100+x.v),k=x.t-v-c;r.vat+=g*v;r.cost+=g*c;r.exv+=g*(x.t-v);r.cat[x.cat]=(r.cat[x.cat]||0)+g*x.t;
   const w=r.vats[x.v]??={t:0,v:0};w.t+=g*x.t;w.v+=g*v;const i=it[x.p||x.n]??={n:x.n,q:0,t:0,k:0};i.q=r3(i.q+g*x.q);i.t+=g*x.t;i.k+=g*k}}
 r.net=r.gross-r.ref;r.profit=Math.round(r.exv-r.cost);r.items=Object.values(it).sort((a,b)=>b.t-a.t);
 r.time=Object.entries(T);if(one)r.time.sort((a,b)=>a[0]<b[0]?-1:1);return r}

VW.ayarlar={html(){const t=tab.ayarlar||'market',c=cfg();return tabsHTML('ayarlar',[['market','Market bilgileri'],['banka','Banka POS'],['personel','Personel'],['veri','Veri ve yedek']])+(t==='market'?`<form id="setf" class="fg" style="max-width:680px"><label class="f">Market adı<input name="name" id="s-name" value="${esc(c.name)}"></label><label class="f">Adres<input name="addr" id="s-addr" value="${esc(c.addr)}"></label><label>Telefon<input name="tel" id="s-tel" value="${esc(c.tel)}"></label><label>Vergi dairesi ve no<input name="vkn" id="s-vkn" value="${esc(c.vkn)}"></label><label class="f">Fiş altı yazısı<input name="foot" id="s-foot" value="${esc(c.foot)}"></label><label>Müşteri puanı (%)<input name="pt" id="s-pt" inputmode="decimal" value="${qt(c.pt)}"><small>0 yazarsanız puan verilmez.</small></label><label>Terazi barkodu ön eki<input name="scale" id="s-scale" inputmode="numeric" maxlength="2" value="${esc(c.scale)}"><small>Ürün kodu 5 hane, gram 5 hane.</small></label><label class="f">Bu cihazın kasa adı<input name="reg" id="s-reg" value="${esc(reg())}"></label><div class="f"><button class="pri" type="submit">Kaydet</button></div></form>`:'')+'<div id="body"></div>'},
draw(){const t=tab.ayarlar||'market',b=$('#body');
 if(t==='market')b.innerHTML='';
 if(t==='banka')b.innerHTML='<p class="mut" style="max-width:65ch;margin-bottom:12px">Kart, bankanızın POS cihazından çekilir; burada hangi bankadan geçtiği ve komisyonu kaydedilir. Komisyon raporlarda kârdan düşülür.</p>'+table(['Banka','>Komisyon',''],cfg().banks.map((x,i)=>`<tr><td>${esc(x.n)}</td><td class="r">%${qt(x.r)}</td><td class="r"><button type="button" data-a="bank" data-id="${i}">Düzenle</button></td></tr>`))+'<div class="btns"><button type="button" class="pri" data-a="bank">Banka ekle</button></div>';
 if(t==='personel')b.innerHTML='<p class="mut" style="max-width:65ch;margin-bottom:12px">Kasiyerler satış, fiş, müşteri ve kasa bölümlerini görür; ürün, stok, rapor, ayar ve iade yöneticiye açıktır. PIN ekran kilididir, kasayı açık bırakmaya karşı korur; bilgisayarı kullanan teknik bilgili birini durdurmaz.</p>'+table(['Ad','Görev','PIN',''],list('staff').map(s=>`<tr><td>${esc(s.name)}</td><td>${s.role==='yonetici'?'Yönetici':'Kasiyer'}</td><td>${s.pin?'Var':'Yok'}</td><td class="r"><button type="button" data-a="staff" data-id="${esc(s.id)}">Düzenle</button></td></tr>`),'Henüz personel yok. İlk eklenen kişi yönetici olur.')+'<div class="btns"><button type="button" class="pri" data-a="staff">Personel ekle</button></div>';
 if(t==='veri')b.innerHTML=`<div class="box"><h3>Tüm veriyi indir</h3><p>Kayıtlar yalnız bu tarayıcıda durur. Bilgisayar bozulur veya tarayıcı verisi silinirse geri gelmesinin tek yolu yedektir. Dosyayı USB belleğe veya başka bir yere koyun.</p><p class="mut">Son yedek: ${LS.get('bk')?when(LS.get('bk')):'henüz alınmadı'}</p><div class="btns"><button type="button" class="pri" data-a="backup">Yedek indir</button></div></div><div class="box"><h3>Yedekten geri yükle</h3><p>Bu cihazdaki bütün kayıtların yerine yedek dosyasındakiler konur.</p><label style="margin-top:10px">Yedek dosyası<input type="file" id="rstf" data-i="rstf" accept=".json"></label></div><div class="box"><h3>Örnek ürünler</h3><p>Listede ${list('products').filter(p=>p.sample).length} örnek ürün var.</p><div class="btns"><button type="button" data-a="delsample">Örnekleri sil</button><button type="button" data-a="sample">Örnekleri yükle</button></div></div><div class="box"><h3>Mali fiş</h3><p>Bu program bilgi fişi üretir. Yasal satış fişi için GİB onaylı yazarkasa POS veya e-Arşiv kullanmaya devam edin.</p></div>`}};

/* ---------- ödeme ---------- */
const needShift=fn=>shift()?fn():openShift(fn);
function openShift(then){dlg({title:'Kasayı aç',ok:'Kasayı aç',html:'<label>Çekmecedeki başlangıç parası (₺)<input class="big-in" name="a" inputmode="decimal" autocomplete="off" autofocus value="0"></label>',
 done(f){const a=kr(f.a);if(!(a>=0))return 'Tutarı rakamla girin. Para yoksa 0 yazın.';commit({k:'o',a});toast('Kasa açıldı');if(then)setTimeout(then)}})}
let P;
function pay(m){const c=calc();if(!c.it.length)return;needShift(()=>{P={c,m,pays:[],done:false};dlg({title:'Ödeme al',html:'<div id="pp"></div>',ok:'',done:payAdd});drawPay()})}
const left=()=>P.c.tot-sum(P.pays,p=>p.a);
function drawPay(){const l=left(),m=P.m,cu=M.customers[C.cust],b=cfg().banks,notes=[...new Set([l,...[5000,10000,20000].map(n=>Math.ceil(l/n)*n),50000,100000].filter(x=>x>=l))].sort((x,y)=>x-y).slice(0,5);
 $('#pp').innerHTML=`<div class="due"><b>${P.pays.length?'Kalan':'Ödenecek'}</b><span class="num">${tl(l)}</span></div>${P.pays.map((p,i)=>`<div class="row"><span>${PM[p.m]}${p.b?' '+esc(p.b):''}</span><span><b>${tl(p.a)}</b> <button type="button" class="txt" data-a="payrm" data-id="${i}">Geri al</button></span></div>`).join('')}
<div class="ms">${Object.keys(PM).filter(k=>k!=='puan'||cfg().pt||pts(C.cust)>0).map(k=>`<button type="button" data-a="paym" data-id="${k}" aria-pressed="${m===k}">${PM[k]}</button>`).join('')}</div>
<label>${m==='nakit'?'Alınan para (₺)':'Tutar (₺)'}<input id="pamt" class="big-in" name="a" data-i="pamt" inputmode="decimal" autocomplete="off" value="${plain(m==='puan'?Math.min(l,Math.max(0,pts(C.cust))):l)}"></label>
${m==='nakit'?`<div class="quick">${notes.map(n=>`<button type="button" data-a="payset" data-v="${plain(n)}">${n===l?'Tam para':tl(n)}</button>`).join('')}</div><div class="row big"><span>Para üstü</span><span id="chg">${tl(0)}</span></div>`:''}
${m==='kart'?`<div class="fg" style="margin-top:12px"><label>Banka POS<select name="b">${b.map((x,i)=>`<option value="${i}" ${LS.get('bank',0)===i?'selected':''}>${esc(x.n)}</option>`).join('')}</select></label><label>Taksit<select name="ins">${[1,2,3,4,5,6,9,12].map(n=>`<option value="${n}">${n===1?'Tek çekim':n+' taksit'}</option>`).join('')}</select></label><label class="f">Onay kodu (isteğe bağlı)<input name="ap" autocomplete="off" maxlength="12"></label></div><p style="margin-top:10px">Tutarı banka cihazına girip kartı okutun. Cihaz <b>onay</b> verdikten sonra aşağıdaki düğmeye basın. Kart numarası buraya girilmez.</p>`:''}
${m==='veresiye'?`<p style="margin-top:10px">${cu?`<b>${esc(cu.name)}</b>, mevcut borç ${tl(debt(C.cust))}${cu.limit?`, limit ${tl(cu.limit)}`:''}.`:'Veresiye yazmak için müşteri seçin.'} <button type="button" data-a="paycust">${cu?'Müşteriyi değiştir':'Müşteri seç'}</button></p>`:''}
${m==='puan'?`<p style="margin-top:10px">${cu?`${esc(cu.name)} kullanılabilir puan: ${tl(pts(C.cust))}`:'Puan kullanmak için müşteri seçin.'} <button type="button" data-a="paycust">Müşteri seç</button></p>`:''}
<div class="btns"><button type="submit" class="pri" style="flex:1;min-height:58px;font-size:19px">${m==='kart'?'Cihaz onayladı, tahsil edildi':m==='veresiye'?'Borca yaz':'Tahsil et'}</button></div>`;
 const i=$('#pamt');if(matchMedia('(min-width:761px)').matches){i.focus();i.select()}}
function payAdd(f){if(P.done)return;const l=left(),m=P.m;let a=kr(f.a),g;const er=$('#derr');if(er)er.textContent='';if(!(a>0)&&!(l===0&&a===0))return 'Geçerli bir tutar girin.';
 if(a>l){if(m!=='nakit')return 'Tutar kalan ödemeden fazla olamaz.';g=a;a=l}
 const p={m,a};if(g)p.g=g;
 if(m==='kart'){const b=cfg().banks[+f.b]||{n:'',r:0};LS.set('bank',+f.b);p.b=b.n;p.r=b.r;p.i=+f.ins;if(f.ap)p.ap=f.ap}
 if(m==='veresiye'||m==='puan'){const cu=M.customers[C.cust];if(!cu)return 'Önce müşteri seçin.';const used=sum(P.pays.filter(x=>x.m===m),x=>x.a);
  if(m==='puan'&&a+used>pts(C.cust))return 'Müşterinin puanı yetersiz.';
  if(m==='veresiye'&&cu.limit&&debt(C.cust)+used+a>cu.limit)return `Veresiye limiti aşılıyor. En fazla ${tl(Math.max(0,cu.limit-debt(C.cust)-used))} yazılabilir.`}
 P.pays.push(p);if(left()>0){P.m=m==='nakit'?'kart':'nakit';drawPay();return ''}
 P.done=true;const c=P.c,cu=M.customers[C.cust]?C.cust:'',st={},it=c.it.map(({i,g,cd,cn,un,...x})=>{if(x.p)st[x.p]=(st[x.p]||0)-x.q;return x});
 const earn=cu?Math.floor(sum(P.pays.filter(x=>x.m!=='puan'),x=>x.a)*(cfg().pt||0)/100):0,sp=sum(P.pays.filter(x=>x.m==='puan'),x=>x.a),vr=sum(P.pays.filter(x=>x.m==='veresiye'),x=>x.a);
 const ev=commit({k:'s',cu,it,gross:c.gross,disc:c.camp+c.d,tot:c.tot,pay:P.pays,chg:sum(P.pays,x=>x.g?x.g-x.a:0),earn},{stock:st,cus:vr?{[cu]:vr}:{},pts:earn-sp?{[cu]:earn-sp}:{}});
 C={lines:[]};LS.set('cart',C);if(V==='satis'){$('#cart')?.classList.remove('open');$('#find').value='';draw()}
 setTimeout(()=>fisDlg(ev,true))}
/* ---------- fiş ---------- */
function fisHTML(e){const c=cfg(),v={};e.it.forEach(x=>{const k=x.t-Math.round(x.t*100/(100+x.v));v[x.v]=(v[x.v]||0)+k});
 return `<div class="fis"><h3>${esc(c.name)}</h3><p class="c">${[c.addr,c.tel,c.vkn].filter(Boolean).map(esc).join('<br>')}</p><hr><div><span>${when(e.t)}</span><span>${esc(e.no)}</span></div><div><span>Kasiyer</span><span>${esc(e.u)}</span></div>${e.cu&&M.customers[e.cu]?`<div><span>Müşteri</span><span>${esc(M.customers[e.cu].name)}</span></div>`:''}${e.k==='r'?`<h3>İADE</h3><p class="c">Satış fişi: ${esc(e.ofNo)}</p>`:''}<hr>${e.it.map(x=>`<div><span>${esc(x.n)}</span><span>*${plain(e.k==='s'?Math.round(x.u*x.q):x.t)}</span></div><small style="color:#444">&nbsp; ${qt(x.q)} x ${plain(x.u)} (%${x.v})</small>`).join('')}<hr>${e.disc?`<div><span>İndirim</span><span>-${plain(e.disc)}</span></div>`:''}${Object.entries(v).map(([k,a])=>`<div><span>KDV %${k}</span><span>*${plain(a)}</span></div>`).join('')}<div class="t"><span>TOPLAM</span><span>₺${plain(e.tot)}</span></div><hr>${e.pay.map(p=>`<div><span>${PM[p.m]}${p.b?' '+esc(p.b):''}${p.i>1?' '+p.i+' taksit':''}${p.ap?' onay '+esc(p.ap):''}</span><span>*${plain(p.g||p.a)}</span></div>`).join('')}${e.chg?`<div><span>Para üstü</span><span>*${plain(e.chg)}</span></div>`:''}${e.earn?`<div><span>Kazanılan puan</span><span>${plain(e.earn)}</span></div>`:''}<hr><p class="c">${esc(c.foot)}</p><p class="c">Bilgi fişidir, mali değeri yoktur.</p></div>`}
function zHTML(e){const s=e.s;return `<div class="fis"><h3>${esc(cfg().name)}</h3><p class="c">Gün sonu raporu</p><hr><div><span>Kasa</span><span>${esc(e.reg||reg())}</span></div><div><span>Açılış</span><span>${when(s.t)}</span></div><div><span>Kapanış</span><span>${when(e.t)}</span></div><div><span>Kasiyer</span><span>${esc(e.u)}</span></div><hr><div><span>Fiş / iade sayısı</span><span>${s.n} / ${s.rn}</span></div><div><span>İndirimler</span><span>${plain(s.disc)}</span></div>${zBody(s).replace(/class="row"/g,'')}<hr><div><span>Beklenen nakit</span><span>${plain(e.exp)}</span></div><div><span>Sayılan nakit</span><span>${plain(e.a)}</span></div><div class="t"><span>Fark</span><span>${plain(e.a-e.exp)}</span></div></div>`}
let FE;
function fisDlg(e,fresh){FE=e;const ch=fresh&&e.chg;dlg({title:fresh?'Satış tamamlandı':e.k==='z'?'Gün sonu raporu':'Fiş '+e.no,html:(ch?`<div class="due" style="margin-bottom:14px"><b>Para üstü</b><span class="num">${tl(e.chg)}</span></div>`:'')+(e.k==='z'?zHTML(e):fisHTML(e))+`<div class="btns">${fresh?'<button type="button" class="pri" data-a="close" autofocus>Yeni satış</button>':''}<button type="button" data-a="fisdl">${e.k==='z'?'Raporu yazdır':'Fişi yazdır'}</button>${e.k==='z'?'<button type="button" data-a="backup">Yedek indir</button>':''}<button type="button" data-a="fiscopy">Metni kopyala</button>${!fresh&&e.k==='s'&&boss()?'<button type="button" class="txt" data-a="refund">İade al</button>':''}</div>`})}
const findEv=id=>evs('0','9').find(e=>e.id===id);
function refund(e){const prev=evs('0','9','r').filter(r=>r.of===e.id),rest=e.it.map((x,i)=>{const d=prev.flatMap(r=>r.it).filter(y=>y.i===i);return{...x,i,rq:r3(x.q-sum(d,y=>y.q)),rt:x.t-sum(d,y=>y.t)}}).filter(x=>x.rq>0);
 if(!rest.length)return toast('Bu fişin tamamı daha önce iade edilmiş.');const ms=['nakit','kart','yemek','havale',...(e.cu?['veresiye','puan']:[])],dm=[...e.pay].sort((a,b)=>b.a-a.a)[0].m;
 dlg({title:'İade al, fiş '+e.no,ok:'İadeyi tamamla',html:rest.map(x=>`<label class="row" style="align-items:center"><span>${esc(x.n)}<br><small>En fazla ${qt(x.rq)}, ${tl(x.rt)}</small></span><input name="q${x.i}" inputmode="decimal" style="width:110px" value="${qt(x.rq).replace(/\./g,'')}"></label>`).join('')+`<div class="fg" style="margin-top:12px"><label>Para nasıl geri veriliyor?<select name="m">${ms.map(m=>`<option value="${m}" ${m===dm?'selected':''}>${m==='veresiye'?'Borcundan düş':PM[m]}</option>`).join('')}</select></label><label>Sebep<input name="why" maxlength="80"></label><label class="chk f"><input type="checkbox" name="st" checked>Ürünü stoğa geri al (bozuk veya açılmışsa kaldırın)</label></div><p class="mut">Kart iadesini banka cihazından ayrıca yapın.</p>`,
 done(f){const it=[],st={};for(const x of rest){const q=r3(num(f['q'+x.i]||'0'));if(!(q>=0)||q>x.rq)return `${x.n}: iade miktarı 0 ile ${qt(x.rq)} arasında olmalı.`;if(!q)continue;const {rq,rt,...y}=x;it.push({...y,q,t:q===rq?rt:Math.min(rt,Math.round(x.t*q/x.q)),c:f.st?x.c:0});if(f.st&&x.p)st[x.p]=(st[x.p]||0)+q}
  if(!it.length)return 'En az bir ürün için miktar girin.';const tot=sum(it,x=>x.t),back=e.earn&&e.tot?Math.round(e.earn*tot/e.tot):0,pt=(f.m==='puan'?tot:0)-back;
  const run=()=>{const r=commit({k:'r',of:e.id,ofNo:e.no,cu:e.cu,it,tot,pay:[{m:f.m,a:tot,...(f.m==='kart'?{b:e.pay.find(p=>p.m==='kart')?.b,r:e.pay.find(p=>p.m==='kart')?.r||0}:{})}],why:f.why},{stock:st,cus:f.m==='veresiye'?{[e.cu]:-tot}:{},pts:pt?{[e.cu]:pt}:{}});toast('İade kaydedildi: '+tl(tot));fisDlg(r)};
  setTimeout(()=>needShift(run))}})}
/* ---------- dosya ---------- */
async function save(filename,data){LOCAL.save(filename,data)}
const cell=v=>{v=String(v??'');if(/^[=+@\t\r]|^-(?!\d)/.test(v))v="'"+v;return /[;"\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const csv=(n,rows)=>save(n+'-'+ymd()+'.csv','\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n'));
const page=(t,css,b)=>`<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><title>${esc(t)}</title><style>*{box-sizing:border-box}body{margin:0;color:#000}${css}</style>${b}<script>onload=()=>print()<\/script></html>`;
const FISCSS='@page{size:80mm auto;margin:3mm}.fis{font:12px/1.35 monospace;width:74mm}.fis h3,.fis .c{text-align:center;margin:2px 0}.fis div{display:flex;justify-content:space-between;gap:6px}.fis hr{border:0;border-top:1px dashed #000}.fis .t{font-size:17px;font-weight:700}';
function ean(code){if(!/^\d{13}$/.test(code))return '';const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],PA=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'][+code[0]];
 const inv=s=>[...s].map(c=>c==='1'?'0':'1').join('');let b='101';for(let i=1;i<7;i++){const l=L[+code[i]];b+=PA[i-1]==='L'?l:[...inv(l)].reverse().join('')}b+='01010';for(let i=7;i<13;i++)b+=inv(L[+code[i]]);b+='101';
 return `<svg viewBox="0 0 95 30" preserveAspectRatio="none">${[...b].map((x,i)=>x==='1'?`<rect x="${i}" width="1.03" height="30"/>`:'').join('')}</svg>`}
const chk=s=>(10-sum([...s],(()=>{let i=0;return d=>+d*(i++%2?3:1)})())%10)%10;

/* ---------- formlar ---------- */
function prodForm(id,code=''){const p=id?M.products[id]:{name:'',code,price:null,cost:0,vat:1,unit:'adet',min:5,cat:cat&&cat!=='*'?cat:''};
 dlg({title:id?'Ürünü düzenle':'Yeni ürün',wide:1,ok:'Kaydet',extra:id?'<button type="button" class="txt" data-a="delprod" data-id="'+esc(id)+'">Ürünü sil</button>':'',html:`<div class="fg"><label class="f">Ürün adı<input name="name" value="${esc(p.name)}" autofocus></label><label>Barkod<input name="code" inputmode="numeric" value="${esc(p.code)}"></label><label>Kategori<input name="cat" list="cl" value="${esc(p.cat)}"><datalist id="cl">${cats().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label><label>Satış fiyatı, KDV dahil (₺)<input name="price" inputmode="decimal" value="${p.price==null?'':plain(p.price)}"></label><label>Alış fiyatı, KDV dahil (₺)<input name="cost" inputmode="decimal" value="${plain(p.cost)}"></label><label>KDV oranı<select name="vat">${[0,1,10,20].map(v=>`<option value="${v}" ${+p.vat===v?'selected':''}>%${v}</option>`).join('')}</select></label><label>Birim<select name="unit"><option value="adet">Adet</option><option value="kg" ${p.unit==='kg'?'selected':''}>Kilogram</option></select></label>${id?`<label>Stok<input value="${qt(stock(id))}" disabled><small>Stok bölümünden değişir.</small></label>`:'<label>Eldeki stok<input name="st" inputmode="decimal" value="0"></label>'}<label>Kritik stok seviyesi<input name="min" inputmode="decimal" value="${qt(p.min).replace(/\./g,'')}"></label><label>Son kullanma tarihi<input name="exp" type="date" value="${esc(p.exp)}"></label><label>Terazi kodu<input name="plu" inputmode="numeric" maxlength="5" value="${esc(p.plu)}"></label><label class="chk"><input type="checkbox" name="fav" ${p.fav?'checked':''}>Sık satılanlarda göster</label><label class="chk"><input type="checkbox" name="on" ${p.on!==false?'checked':''}>Satışa açık</label></div>`,
 done(f){const price=kr(f.price),cost=f.cost?kr(f.cost):0,min=f.min?num(f.min):0;f.code=f.code.trim();if(!f.name.trim())return 'Ürün adını yazın.';if(!(price>=0))return 'Satış fiyatını kontrol edin.';if(!(cost>=0)||!(min>=0))return 'Alış fiyatı ve kritik stok sıfır veya üzeri olmalı.';
  const o=f.code&&Object.entries(M.products).find(([i,x])=>i!==id&&x.code===f.code);if(o)return `Bu barkod “${o[1].name}” ürününde kayıtlı.`;
  const s=id?0:r3(num(f.st||'0'));if(!Number.isFinite(s))return 'Stok miktarını kontrol edin.';const nid=id||uid();
  const b={name:f.name.trim(),code:f.code,cat:f.cat.trim()||'Diğer',price,cost,vat:+f.vat,unit:f.unit,min,exp:f.exp,plu:f.plu.trim(),fav:!!f.fav,on:!!f.on};if(p.sample)b.sample=true;
  put('products',nid,b);if(s)commit({k:'a',p:nid,n:b.name,q:s,why:'Açılış stoğu',c:cost},{stock:{[nid]:s}});toast('Ürün kaydedildi')}})}
function pickProd(title,fn){dlg({title,html:'<input id="pq" data-i="pq" type="search" placeholder="Barkod veya ürün adı" aria-label="Ürün ara" autofocus autocomplete="off"><div id="res"></div>',fn,done(){const b=$('#res button');if(b)b.click();return ''}});drawPick()}
function drawPick(){const q=norm($('#pq').value);$('#res').innerHTML=prods().filter(p=>norm(p.name+' '+p.code).includes(q)).slice(0,30).map(p=>`<button type="button" data-a="picked" data-id="${esc(p.id)}"><span>${esc(p.name)}</span><small>stok ${qt(stock(p.id))}</small></button>`).join('')||'<p class="empty">Ürün bulunamadı.</p>'}
function adjForm(id){const p=M.products[id];dlg({title:p.name,ok:'Stoğu kaydet',html:`<p>Kayıtlı stok: <b>${qt(stock(id))} ${p.unit}</b></p><div class="fg" style="margin-top:10px"><label>İşlem<select name="w"><option value="Sayım">Sayım (gerçek miktarı yaz)</option><option value="Fire">Fire, bozulma (düş)</option><option value="Düzeltme girişi">Stok girişi (ekle)</option></select></label><label>Miktar<input name="q" inputmode="decimal" autofocus autocomplete="off"></label></div>`,
 done(f){const q=r3(num(f.q));if(!(q>=0))return 'Sıfır veya üzeri bir miktar girin.';const d=r3(f.w==='Sayım'?q-stock(id):f.w==='Fire'?-q:q);if(!d){toast('Stok zaten aynı, değişiklik yok');return}commit({k:'a',p:id,n:p.name,q:d,why:f.w,c:p.cost},{stock:{[id]:d}});toast('Stok güncellendi')}})}
function custForm(id,then){const c=M.customers[id]||{};dlg({title:id?'Müşteriyi düzenle':'Yeni müşteri',ok:'Kaydet',html:`<div class="fg"><label class="f">Ad soyad<input name="name" value="${esc(c.name)}" autofocus></label><label>Telefon<input name="tel" type="tel" value="${esc(c.tel)}"></label><label>Veresiye limiti (₺)<input name="limit" inputmode="decimal" value="${c.limit?plain(c.limit):''}" placeholder="Boşsa sınırsız"></label><label class="f">Not<input name="note" value="${esc(c.note)}"></label></div>`,
 done(f){if(!f.name.trim())return 'Müşteri adını yazın.';const l=f.limit?kr(f.limit):0;if(!(l>=0))return 'Limiti kontrol edin.';const n=id||uid();put('customers',n,{name:f.name.trim(),tel:f.tel,limit:l,note:f.note});if(then)setTimeout(()=>then(n));toast('Müşteri kaydedildi')}})}
function pickCust(then){dlg({title:'Müşteri seç',then,html:`<input id="cq" data-i="cq" type="search" placeholder="Ad veya telefon" aria-label="Müşteri ara" autofocus autocomplete="off"><div id="res"></div><div class="btns"><button type="button" data-a="custnew">Yeni müşteri</button>${C.cust?'<button type="button" class="txt" data-a="custpick" data-id="">Seçimi kaldır</button>':''}</div>`,done(){$('#res button')?.click();return ''}});drawCq()}
function drawCq(){const q=norm($('#cq').value);$('#res').innerHTML=list('customers').filter(c=>norm(c.name+' '+c.tel).includes(q)).slice(0,30).map(c=>`<button type="button" data-a="custpick" data-id="${esc(c.id)}"><span>${esc(c.name)}</span><small>borç ${tl(debt(c.id))}</small></button>`).join('')||'<p class="empty">Müşteri bulunamadı.</p>'}
const payForm=(title,max,fn)=>dlg({title,ok:'Kaydet',html:`<p>Güncel borç: <b>${tl(max)}</b></p><div class="fg" style="margin-top:10px"><label>Tutar (₺)<input name="a" inputmode="decimal" value="${max>0?plain(max):''}" autofocus></label><label>Ödeme<select name="m"><option value="nakit">Nakit</option><option value="kart">Kart</option><option value="havale">Havale / EFT</option></select></label></div>`,done(f){const a=kr(f.a);if(!(a>0))return 'Geçerli bir tutar girin.';setTimeout(()=>f.m==='nakit'?needShift(()=>fn(a,f.m)):fn(a,f.m))}});
function cashForm(out){needShift(()=>dlg({title:out?'Kasadan para çıkışı':'Kasaya para girişi',ok:'Kaydet',html:`<div class="fg"><label>Tutar (₺)<input name="a" inputmode="decimal" autofocus></label><label>Tür<select name="w">${(out?['Kira','Elektrik, su, doğalgaz','Personel','Vergi','Nakliye','Market gideri','Diğer gider','Bankaya yatırılan','Patrona verilen']:['Bozuk para','Diğer giriş']).map(x=>`<option>${x}</option>`).join('')}</select></label><label class="f">Açıklama<input name="n" maxlength="80"></label></div>`,
 done(f){const a=kr(f.a);if(!(a>0))return 'Geçerli bir tutar girin.';if(out&&a>expCash(shift()))return `Kasada görünen nakit ${tl(expCash(shift()))}. Daha fazla çıkış yapılamaz.`;commit({k:'c',a:out?-a:a,why:f.w,note:f.n,gid:out&&!/Bankaya|Patrona/.test(f.w)?1:0});toast('Kasa hareketi kaydedildi')}}))}
function campForm(id){const c=M.campaigns[id]||{name:'',type:'xy',scope:'p',x:3,y:2,pct:10,on:true};dlg({title:id?'Kampanyayı düzenle':'Yeni kampanya',ok:'Kaydet',extra:id?`<button type="button" class="txt" data-a="delcamp" data-id="${esc(id)}">Sil</button>`:'',html:`<div class="fg"><label class="f">Kampanya adı<input name="name" value="${esc(c.name)}" autofocus></label><label class="f">Tür<select name="type"><option value="xy">X al Y öde</option><option value="pct" ${c.type==='pct'?'selected':''}>Yüzde indirim</option></select></label><label>Al (adet)<input name="x" inputmode="numeric" value="${c.x??3}"></label><label>Öde (adet)<input name="y" inputmode="numeric" value="${c.y??2}"></label><label class="f">İndirim yüzdesi<input name="pct" inputmode="decimal" value="${qt(c.pct??10)}"><small>Yalnız “Yüzde indirim” türünde kullanılır.</small></label><label class="f">Geçerli olduğu<select name="t"><option value="g:">Tüm ürünler</option><optgroup label="Kategori">${cats().map(x=>`<option value="g:${esc(x)}" ${c.scope==='g'&&c.target===x?'selected':''}>${esc(x)}</option>`).join('')}</optgroup><optgroup label="Ürün">${prods().map(p=>`<option value="p:${esc(p.id)}" ${c.scope==='p'&&c.target===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</optgroup></select></label><label>Başlangıç<input type="date" name="from" value="${esc(c.from)}"></label><label>Bitiş<input type="date" name="to" value="${esc(c.to)}"></label><label class="chk f"><input type="checkbox" name="on" ${c.on?'checked':''}>Kampanya açık</label></div>`,
 done(f){const x=+f.x,y=+f.y,pct=num(f.pct);if(!f.name.trim())return 'Kampanya adını yazın.';if(f.type==='xy'&&!(Number.isInteger(x)&&Number.isInteger(y)&&y>=0&&x>y))return '“Al” sayısı “öde” sayısından büyük olmalı.';if(f.type==='pct'&&!(pct>0&&pct<=100))return 'Yüzde 1 ile 100 arasında olmalı.';put('campaigns',id||uid(),{name:f.name.trim(),type:f.type,x:x||0,y:y||0,pct:pct||0,scope:f.t[0],target:f.t.slice(2),from:f.from,to:f.to,on:!!f.on})}})}
function importForm(){dlg({title:"Excel'den ürün al",wide:1,ok:'Ürünleri al',html:`<p>Excel dosyanızı CSV olarak kaydedip seçin veya hücreleri kopyalayıp yapıştırın. Sütun sırası: <b>barkod, ad, kategori, satış, alış, KDV, birim, stok, kritik</b>. Aynı barkod varsa fiyatı güncellenir, stoğu değişmez.</p><label style="margin-top:12px">CSV dosyası<input type="file" id="impf" data-i="impf" accept=".csv,.txt"></label><label style="margin-top:12px">Satırlar<textarea name="t" id="impt" rows="7"></textarea></label>`,
 done(f){const rows=f.t.replace(/^\ufeff/,'').split(/\r?\n/).filter(x=>x.trim());if(!rows.length)return 'Dosya seçin veya satırları yapıştırın.';const sep=rows[0].includes('\t')?'\t':rows[0].includes(';')?';':',';
  const cut=r=>{const o=[];let c='',q=0;for(let i=0;i<r.length;i++){const h=r[i];if(q){if(h==='"'){if(r[i+1]==='"'){c+='"';i++}else q=0}else c+=h}else if(h==='"'&&!c)q=1;else if(h===sep){o.push(c);c=''}else c+=h}o.push(c);return o.map(x=>x.trim().replace(/^'/,''))};
  const L=[],st={},bad=[],code={};for(const [i,p] of Object.entries(M.products))if(p.code)code[p.code]=i;
  rows.map(cut).forEach((r,i)=>{const price=kr(r[3]);if(i===0&&!(price>=0))return;if(!r[1]||!(price>=0)){bad.push(i+1);return}
   const old=r[0]&&code[r[0]],id=old||uid()+i;if(r[0])code[r[0]]=id;const o=old&&M.products[old]||{},v=num((r[5]||'').replace('%',''));
   L.push(['products',id,{...o,name:r[1],code:r[0]||'',cat:r[2]||o.cat||'Diğer',price,cost:kr(r[4])||o.cost||0,vat:[0,1,10,20].includes(v)?v:o.vat??1,unit:/kg|kilo/i.test(r[6]||'')?'kg':'adet',min:num(r[8])||o.min||0,on:o.on??true}]);const s=num(r[7]);if(!old&&s)st[id]=r3(s)});
  if(!L.length)return 'Okunabilen ürün satırı yok. Sütun sırasını kontrol edin.';putAll(L);if(Object.keys(st).length)commit({k:'a',p:'',n:L.length+' ürün',q:0,why:"Excel'den açılış stoğu"},{stock:st});
  toast(`${L.length} ürün alındı`+(bad.length?`, ${bad.length} satır okunamadı (satır ${bad.slice(0,5).join(', ')})`:''))}})}
function staffForm(id){const s=M.staff[id]||{name:'',role:list('staff').length?'kasiyer':'yonetici'},first=!list('staff').length;dlg({title:id?'Personeli düzenle':'Personel ekle',ok:'Kaydet',extra:id?`<button type="button" class="txt" data-a="delstaff" data-id="${esc(id)}">Sil</button>`:'',html:`<div class="fg"><label class="f">Ad<input name="name" value="${esc(s.name)}" autofocus></label><label>Görev<select name="role">${first?'':'<option value="kasiyer">Kasiyer</option>'}<option value="yonetici" ${s.role==='yonetici'?'selected':''}>Yönetici</option></select></label><label>PIN<input name="pin" type="password" inputmode="numeric" autocomplete="new-password" placeholder="${s.pin?'Değişmeyecekse boş bırakın':'4 ila 8 rakam'}"></label></div>`,
 async done(f){if(!f.name.trim())return 'Adını yazın.';if(f.pin&&!/^\d{4,8}$/.test(f.pin))return 'PIN 4 ila 8 rakam olmalı.';if(id&&f.role!=='yonetici'&&lastBoss(id))return 'En az bir yönetici kalmalı.';const n=id||uid();put('staff',n,{name:f.name.trim(),role:f.role,pin:f.pin?await hash(n,f.pin):s.pin||''});if(first){staffId=n;LS.set('staff',n);frame()}}})}
const lastBoss=id=>M.staff[id]?.role==='yonetici'&&list('staff').filter(s=>s.role==='yonetici').length===1;
/* ---------- kamera ---------- */
let zx,stream;const loadZx=()=>zx??=new Promise((r,j)=>{const s=document.createElement('script');s.src='vendor/zxing.min.js';s.onload=()=>r(window.ZXing);s.onerror=()=>{zx=null;j(new Error('Barkod okuyucu yüklenemedi'))};document.head.append(s)});
function camera(){let rd;dlg({title:'Kamerayla barkod okut',html:'<video id="cv" playsinline muted hidden></video><p id="cm">Kamera açılıyor…</p><label style="margin-top:12px">Veya barkodun fotoğrafını çekin<input type="file" id="cph" data-i="cph" accept="image/*" capture="environment"></label>',close(){rd?.reset();rd=null;D.gone=1}});const d=D;
 loadZx().then(async Z=>{if(D!==d)return;rd=new Z.BrowserMultiFormatReader();let last='',lt=0;$('#cv').hidden=false;
  await rd.decodeFromConstraints({video:{facingMode:'environment'}},$('#cv'),r=>{if(!r||D!==d)return;const c=r.getText();if(c===last&&Date.now()-lt<1800)return;last=c;lt=Date.now();$('#cm').textContent=(byCode(c)?'Sepete eklendi: ':'Kayıtlı değil: ')+c});if(d.gone)rd?.reset();else if($('#cm'))$('#cm').textContent='Barkodu kameraya gösterin.'}).catch(()=>{if(D!==d)return;$('#cv').hidden=true;$('#cm').textContent='Canlı kamera burada kullanılamıyor. Aşağıdan barkodun yakın ve net bir fotoğrafını çekin.'})}
async function photo(f){const m=$('#cm');m.textContent='Fotoğraf okunuyor…';let u;try{const Z=await loadZx();u=URL.createObjectURL(f);const r=await new Z.BrowserMultiFormatReader().decodeFromImageUrl(u);const c=r.getText();closeDlg();scan(c)}catch{if($('#cm'))$('#cm').textContent='Barkod okunamadı. Daha yakından ve düz çekip tekrar deneyin.'}finally{u&&URL.revokeObjectURL(u)}}

async function restore(f){let o;const isO=x=>x&&typeof x==='object'&&!Array.isArray(x);try{o=JSON.parse(await f.text())}catch{}
 if(!isO(o)||!COLL.every(c=>isO(o[c])&&Object.values(o[c]).every(isO)))return toast('Bu dosya bir kasa yedeği değil',true);
 const L=COLL.flatMap(c=>Object.entries(o[c]).map(([i,b])=>[c+'/'+i,b])),n=x=>Object.keys(o[x]).length;
 ask('Yedekten geri yükle',`Dosyada ${n('products')} ürün, ${n('customers')} müşteri ve ${sum(Object.values(o.logs),x=>x.ev?.length)} kasa kaydı var. <b>Bu cihazdaki mevcut kayıtların hepsi silinip</b> bunlar konacak. Emin değilseniz önce yedek indirin.`,'Mevcut kayıtları sil ve yükle',async()=>{
  await LOCAL.replaceAll(L);Q={};clearTimeout(saveQT);LS.set('queue',{});LS.set('staff',null);LS.set('cart',null);if(/^[A-Z0-9]{1,4}$/.test(o._dev||''))LS.set('dev',o._dev);LS.set('bk',Date.now());location.reload();return ''})}

/* ---------- eylemler ---------- */
const A={
go(id){if(id==='diger')return dlg({title:'Bölümler',html:`<div class="ms">${allowed().map(([k,n])=>`<button type="button" data-a="gomenu" data-id="${k}">${n}</button>`).join('')}</div>`});go(id)},gomenu(id){closeDlg();go(id)},
tab(id){tab[V]=id;go(V)},more(){lim+=200;draw()},close:closeDlg,who(){login()},
sync(){if(ready&&needBk()&&!stuck.size)return A.backup();stuck.clear();flush();const n=Object.keys(Q).length;toast(mode==='local'?'Bu tarayıcı kalıcı kayda izin vermiyor. Chrome veya Edge ile normal sekmede açın.':n?'Bekleyen kayıtlar yeniden yazılıyor':'Bütün kayıtlar bu cihaza yazıldı')},
cat(id){cat=id;$('#find').value='';drawGrid()},add(id){addProd(id);if($('#find').value){$('#find').value='';drawGrid()}},cam:camera,
opencart(){$('#cart').classList.add('open')},closecart(){$('#cart').classList.remove('open')},
inc(i){C.lines[i].q=r3(C.lines[i].q+1);saveC()},dec(i){const l=C.lines[i];l.q=r3(l.q-1);if(l.q<=0)C.lines.splice(i,1);saveC()},rm(i){C.lines.splice(i,1);saveC()},qty(i){askQty(C.lines[i].p,+i)},
setq(_,b){$('[name=q]',$('#dlg')).value=b.dataset.v},clear(){const o=C;C={lines:[]};saveC();dlg({title:'Sepet boşaltıldı',html:'<p>Yanlışlıkla olduysa geri alabilirsiniz.</p>',ok:'Geri al',done(){C=o;saveC()}})},
misc(){dlg({title:'Barkodsuz ürün',ok:'Sepete ekle',html:'<div class="fg"><label class="f">Tutar (₺)<input class="big-in" name="a" inputmode="decimal" autofocus autocomplete="off"></label><label>Açıklama<input name="n" value="Muhtelif"></label><label>KDV<select name="v"><option value="1">%1</option><option value="10">%10</option><option value="20">%20</option></select></label></div>',done(f){const a=kr(f.a);if(!(a>0))return 'Geçerli bir tutar girin.';C.lines.push({name:f.n.trim()||'Muhtelif',price:a,vat:+f.v,q:1});saveC()}})},
disc(){dlg({title:'Sepet indirimi',ok:'Uygula',html:`<div class="fg"><label>İndirim<input class="big-in" name="v" inputmode="decimal" autofocus value="${C.disc?C.disc.pct?qt(C.disc.v):plain(C.disc.v):''}"></label><label>Tür<select name="t"><option value="p">Yüzde (%)</option><option value="t" ${C.disc&&!C.disc.pct?'selected':''}>Tutar (₺)</option></select></label></div><p class="mut" style="margin-top:8px">Kaldırmak için 0 yazın.</p>`,done(f){const v=f.t==='p'?num(f.v):kr(f.v);if(!(v>=0)||f.t==='p'&&v>100)return 'İndirimi kontrol edin.';C.disc=v?{pct:f.t==='p',v}:null;saveC()}})},
pickcust(){pickCust()},custpick(id){const t=D.then;C.cust=id||undefined;closeDlg();saveC();t?.()},custnew(){const t=D.then;custForm(null,n=>{C.cust=n;saveC();t?.()})},
park(){if(!C.lines.length)return;put('parked',uid(),{...C,t:Date.now(),u:me().name,tot:calc().tot});C={lines:[]};saveC();toast('Sepet bekletildi')},
parked(){dlg({title:'Bekleyen sepetler',html:`${list('parked').sort((a,b)=>b.t-a.t).map(p=>`<div class="row" style="align-items:center"><span>${hm(p.t)}, ${esc(p.u)}<br><small>${p.lines.length} kalem, ${tl(p.tot)}</small></span><span><button type="button" class="pri" data-a="unpark" data-id="${esc(p.id)}">Aç</button> <button type="button" class="txt" data-a="delpark" data-id="${esc(p.id)}">Sil</button></span></div>`).join('')}`})},
unpark(id){const p=M.parked[id];if(!p){closeDlg();return toast('Bu sepet başka kasada açılmış',true)}if(C.lines.length)A.park();C=clone({lines:p.lines,cust:p.cust,disc:p.disc});put('parked',id,null);closeDlg();saveC()},delpark(id){put('parked',id,null);closeDlg()},
pay,paym(m){P.m=m;$('#derr').textContent='';drawPay()},payset(_,b){$('#pamt').value=b.dataset.v;chg()},payrm(i){P.pays.splice(i,1);drawPay()},
paycust(){const s=P;pickCust(()=>{P=s;dlg({title:'Ödeme al',html:'<div id="pp"></div>',done:payAdd});drawPay()})},
fis(id){fisDlg(findEv(id))},zview(id){fisDlg(findEv(id))},refund(){refund(FE)},
fisdl(){LOCAL.print(page('Fiş',FISCSS,FE.k==='z'?zHTML(FE):fisHTML(FE)))},
async fiscopy(){const t=[...$('.fis').querySelectorAll('h3,p,div,small')].map(x=>x.children.length>1?[...x.children].map(c=>c.textContent).join('  '):x.textContent.trim()).filter(Boolean).join('\n');try{await navigator.clipboard.writeText(t);toast('Fiş metni kopyalandı')}catch{toast('Kopyalanamadı',true)}},
sample(){const have=new Set(Object.values(M.products).filter(p=>p.sample).map(p=>p.name)),st={},L=[];SAMPLE.split('\n').forEach((r,i)=>{const [cat,name,a,b,v,unit]=r.split('|');if(have.has(name))return;const id=uid()+i,c='200'+String(i+1).padStart(9,'0');L.push(['products',id,{name,cat,price:kr(a),cost:kr(b),vat:+v,unit,code:c+chk(c),plu:unit==='kg'?String(i+1):'',min:5,fav:[4,7,10,15,26,44].includes(i),on:true,sample:true}]);st[id]=unit==='kg'?40:24});
 if(!L.length)return toast('Örnek ürünler zaten yüklü');putAll(L);commit({k:'a',p:'',n:L.length+' örnek ürün',q:0,why:'Örnek stok'},{stock:st});toast(L.length+' örnek ürün yüklendi');go(V)},
delsample(){const l=list('products').filter(p=>p.sample);if(!l.length)return toast('Örnek ürün yok');ask('Örnek ürünleri sil',`${l.length} örnek ürün listeden silinecek. Kesilmiş fişler kalır.`,'Örnekleri sil',()=>{putAll(l.map(p=>['products',p.id,null]));go(V)})},
newprod(){prodForm()},editprod(id){prodForm(id)},delprod(id){ask('Ürünü sil',`<b>${esc(M.products[id].name)}</b> listeden silinecek. Eski fişler ve raporlar değişmez.`,'Ürünü sil',()=>put('products',id,null))},
bulk(){dlg({title:'Toplu fiyat değiştir',ok:'Fiyatları değiştir',html:`<div class="fg"><label>Kategori<select name="c"><option value="">Tüm ürünler</option>${cats().map(c=>`<option>${esc(c)}</option>`).join('')}</select></label><label>Değişim (%)<input name="p" inputmode="decimal" autofocus placeholder="10 zam, -5 indirim"></label><label class="f">Yuvarlama<select name="r"><option value="1">Yuvarlama yok</option><option value="50">50 kuruşa</option><option value="100" selected>1 liraya</option><option value="90">Sonu ,90 olsun</option></select></label></div>`,
 done(f){const p=num(f.p);if(!p||p<=-100||p>1000)return 'Yüzde olarak bir değişim yazın.';const L=Object.entries(M.products).filter(([,x])=>!f.c||(x.cat||'Diğer')===f.c).map(([i,x])=>{let n=x.price*(1+p/100);n=f.r==='90'?Math.max(90,Math.round((n-90)/100)*100+90):Math.round(n/+f.r)*+f.r;return['products',i,{...x,price:n}]});if(!L.length)return 'Bu kategoride ürün yok.';putAll(L);toast(L.length+' ürünün fiyatı değişti')}})},
import:importForm,expprod(){csv('urunler',[['barkod','ad','kategori','satış','alış','KDV','birim','stok','kritik'],...prods().map(p=>[p.code,p.name,p.cat,plain(p.price),plain(p.cost),p.vat,p.unit,qt(stock(p.id)),qt(p.min)])])},
explow(){csv('siparis-listesi',[['ürün','barkod','kalan','kritik','birim'],...prods().filter(p=>stock(p.id)<=(p.min||0)).map(p=>[p.name,p.code,qt(stock(p.id)),qt(p.min),p.unit])])},
labels(){const l=prods().filter(p=>p.on!==false&&hit(p.name,p.code,p.cat));if(!l.length)return toast('Etiketlenecek ürün yok');ask('Raf etiketi',`Listede görünen <b>${l.length} ürün</b> için A4 sayfada 3 sütun etiket hazırlanır. `,'Etiketleri yazdır',()=>{LOCAL.print(page('Raf etiketleri','@page{margin:8mm}body{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm;font-family:Arial,sans-serif}div{border:1px solid #000;padding:2mm 3mm;height:36mm;display:flex;flex-direction:column;break-inside:avoid;background:#ffd21f;-webkit-print-color-adjust:exact}b{flex:1;font-size:13px}strong{font-size:27px}svg{height:7mm;width:32mm;background:#fff}small{font-size:9px}',l.map(p=>`<div><b>${esc(p.name)}</b><strong>${tl(p.price)}<small> / ${p.unit}, KDV dahil</small></strong>${ean(p.code||'')}<small>${esc(p.code)} ${dmy(ymd())}</small></div>`).join('')))})},
camp:campForm,delcamp(id){put('campaigns',id,null);closeDlg()},
stockadj(id){id?adjForm(id):pickProd('Ürün seç',adjForm)},picked(id){D.fn(id)},
buyadd(){pickProd('Gelen ürün',id=>{const p=M.products[id];dlg({title:p.name,ok:'Listeye ekle',html:`<div class="fg"><label>Miktar (${p.unit})<input name="q" inputmode="decimal" autofocus></label><label>Birim alış, KDV dahil (₺)<input name="c" inputmode="decimal" value="${plain(p.cost)}"></label></div>`,done(f){const q=r3(num(f.q)),c=kr(f.c);if(!(q>0)||!(c>=0))return 'Miktarı ve fiyatı kontrol edin.';const P=LS.get('buy',{sup:'',m:'veresiye',it:[]});P.it.push({p:id,q,c});LS.set('buy',P);draw()}})})},
buyrm(i){const P=LS.get('buy');P.it.splice(i,1);LS.set('buy',P);draw()},
buysave(){const P=LS.get('buy');if(P.m==='veresiye'&&!M.suppliers[P.sup])return toast('Borca yazmak için tedarikçi seçin',true);const it=P.it.filter(x=>M.products[x.p]),a=sum(it,x=>Math.round(x.c*x.q)),st={};if(!it.length)return;const run=()=>{it.forEach(x=>st[x.p]=r3((st[x.p]||0)+x.q));putAll(it.map(x=>['products',x.p,{...M.products[x.p],cost:x.c}]));commit({k:'b',sup:P.sup,m:P.m,a,it:it.map(x=>({...x,n:M.products[x.p].name}))},{stock:st,sup:P.m==='veresiye'?{[P.sup]:a}:{}});LS.set('buy',{sup:P.sup,m:P.m,it:[]});toast('Mal kabul kaydedildi, stok güncellendi');draw()};P.m==='nakit'?needShift(run):run()},
sup(id){const s=M.suppliers[id]||{};dlg({title:id?'Tedarikçiyi düzenle':'Yeni tedarikçi',ok:'Kaydet',html:`<div class="fg"><label class="f">Firma adı<input name="name" value="${esc(s.name)}" autofocus></label><label>Telefon<input name="tel" type="tel" value="${esc(s.tel)}"></label><label>Not<input name="note" value="${esc(s.note)}"></label></div>`,done(f){if(!f.name.trim())return 'Firma adını yazın.';put('suppliers',id||uid(),{name:f.name.trim(),tel:f.tel,note:f.note})}})},
suppay(id){payForm(M.suppliers[id].name+' ödemesi',sdebt(id),(a,m)=>{commit({k:'q',sup:id,m,a},{sup:{[id]:-a}});toast('Ödeme kaydedildi')})},
cust(id){custForm(id)},tah(id){payForm(M.customers[id].name+' tahsilatı',debt(id),(a,m)=>{commit({k:'p',cu:id,pay:[{m,a}]},{cus:{[id]:-a}});toast('Tahsilat kaydedildi: '+tl(a))})},
custview(id){const c=M.customers[id],l=evs('0','9','srp').filter(e=>e.cu===id);dlg({title:c.name,wide:1,html:`<div class="due"><b>Borç</b><span class="num">${tl(debt(id))}</span></div><p style="margin:10px 0">${esc([c.tel,c.note].filter(Boolean).join(', '))}</p><div class="btns" style="margin-bottom:14px"><button type="button" class="pri" data-a="tah" data-id="${esc(id)}">Tahsilat al</button><button type="button" data-a="cust" data-id="${esc(id)}">Düzenle</button></div><h3>Son 35 günün ekstresi</h3>${table(['İşlem','Tarih','>Tutar','>Borca etkisi'],l.map(e=>{const v=sum((e.pay||[]).filter(p=>p.m==='veresiye'),p=>p.a),ef=e.k==='s'?v:e.k==='r'?-v:-e.pay[0].a;return `<tr ${e.k!=='p'?`data-a="fis" data-id="${esc(e.id)}"`:''}><td>${{s:'Satış',r:'İade',p:'Tahsilat'}[e.k]}</td><td>${when(e.t)}</td><td class="r">${tl(e.k==='p'?e.pay[0].a:e.tot)}</td><td class="r">${tl(ef)}</td></tr>`}),'Bu dönemde hareket yok.')}`});stackLabels()},
zopen(){openShift()},cashin(){cashForm(false)},cashout(){cashForm(true)},
zclose(){const s=shift();dlg({title:'Kasayı kapat',ok:'Kasayı kapat',html:`<div class="box">${zBody(s)}<div class="row big"><span>Beklenen nakit</span><span>${tl(expCash(s))}</span></div></div><label style="margin-top:12px">Çekmecede saydığınız nakit (₺)<input class="big-in" name="a" inputmode="decimal" autofocus autocomplete="off"></label>`,done(f){const a=kr(f.a);if(!(a>=0))return 'Saydığınız parayı girin.';const s=shift(),e=commit({k:'z',a,exp:expCash(s),s});setTimeout(()=>fisDlg(e))}})},
rng(id){const r=RNG()[id];R={k:id,from:r[1],to:r[2]};go('raporlar')},
exprep(){const r=report(),p=k=>plain(Math.round(k));csv('rapor-ozet',[['Dönem',dmy(R.from)+' - '+dmy(R.to)],['Satışlar',p(r.gross)],['İadeler',p(-r.ref)],['Net ciro',p(r.net)],['KDV',p(r.vat)],['Maliyet',p(r.cost)],['Brüt kâr',p(r.profit)],['Banka komisyonu',p(r.fee)],['Giderler',p(r.exp)],['Fiş sayısı',r.n],[],['Ödeme','Tutar'],...Object.entries(r.pay).map(([k,v])=>[PM[k],p(v)]),[],['Ürün','Miktar','Ciro','Kâr'],...r.items.map(x=>[x.n,qt(x.q),p(x.t),p(x.k)])])},
expsales(){csv('satislar',[['tarih','fiş no','tür','kasa','kasiyer','müşteri','ürün','miktar','birim fiyat','net tutar','KDV %','ödeme'],...evs(R.from,R.to,'sr').flatMap(e=>e.it.map(x=>[when(e.t),e.no,e.k==='r'?'iade':'satış',e.reg,e.u,M.customers[e.cu]?.name,x.n,qt(x.q),plain(x.u),plain(e.k==='r'?-x.t:x.t),x.v,e.pay.map(p=>PM[p.m]).join('+')]))])},
bank(i){const bs=clone(cfg().banks),b=i!=null?bs[i]:{n:'',r:0};dlg({title:i!=null?'Bankayı düzenle':'Banka ekle',ok:'Kaydet',extra:i!=null&&bs.length>1?`<button type="button" class="txt" data-a="delbank" data-id="${i}">Sil</button>`:'',html:`<div class="fg"><label>Banka adı<input name="n" value="${esc(b.n)}" autofocus></label><label>Komisyon (%)<input name="r" inputmode="decimal" value="${qt(b.r)}"></label></div>`,done(f){const r=num(f.r||'0');if(!f.n.trim())return 'Banka adını yazın.';if(!(r>=0&&r<100))return 'Komisyonu kontrol edin.';const x={n:f.n.trim(),r};i!=null?bs[i]=x:bs.push(x);put('settings','main',{...cfg(),banks:bs})}})},
delbank(i){const b=clone(cfg().banks);b.splice(i,1);put('settings','main',{...cfg(),banks:b});closeDlg()},
staff:staffForm,delstaff(id){if(lastBoss(id)&&list('staff').length>1)return $('#derr').textContent='En az bir yönetici kalmalı.';put('staff',id,null);closeDlg();if(id===staffId){staffId=null;LS.set('staff',null);frame();if(list('staff').length)login(true)}},
async backup(){toast('Yedek hazırlanıyor…');try{if(db)await loadOld('2026-01-01');await save('market-yedek-'+ymd()+'.json',JSON.stringify({_v:1,_dev:LS.get('dev'),...M,logs:{...OLD,...M.logs}}));LS.set('bk',Date.now());status();if(V==='ayarlar')draw()}catch{toast('Yedek hazırlanamadı',true)}}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;if(!ready&&b.dataset.a!=='sync')return;A[b.dataset.a]?.(b.dataset.id,b)});
const chg=()=>{const a=kr($('#pamt').value),c=$('#chg');if(c)c.textContent=tl(Math.max(0,(a||0)-left()))};
const I={search(e){search[V]=e.value;lim=100;draw()},pamt:chg,pq:drawPick,cq:drawCq,async impf(e){const f=e.files[0];if(!f)return;const b=await f.arrayBuffer();let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{t=new TextDecoder('windows-1254').decode(b)}$('#impt').value=t},async rstf(e){const f=e.files[0];if(f)await restore(f);e.value=''},cph(e){if(e.files[0])photo(e.files[0])}};
const CH={fday(e){tab.fday=e.value||ymd();draw()},rf(e){R.from=e.value||R.from;if(R.from>R.to)R.to=R.from;R.k='';go('raporlar')},rt(e){R.to=e.value||R.to;if(R.to<R.from)R.from=R.to;R.k='';go('raporlar')},buy(e){const P=LS.get('buy',{sup:'',m:'veresiye',it:[]});P[e.dataset.k]=e.value;LS.set('buy',P)}};
document.addEventListener('input',e=>{if(e.target.id==='find')return drawGrid();I[e.target.dataset?.i]?.(e.target)});
document.addEventListener('change',e=>CH[e.target.dataset?.i]?.(e.target));
document.addEventListener('submit',e=>{if(e.target.id!=='setf')return;e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),pt=num(f.pt||'0');if(!(pt>=0&&pt<=100))return toast('Puan oranı 0 ile 100 arasında olmalı',true);if(f.scale&&!/^\d\d$/.test(f.scale))return toast('Terazi ön eki 2 rakam olmalı',true);LS.set('reg',f.reg.trim());delete f.reg;put('settings','main',{...cfg(),...f,name:f.name.trim()||'Marketim',pt});toast('Ayarlar kaydedildi')});
/* klavye: USB barkod okuyucu klavye gibi yazar ve Enter basar */
let buf='',bt=0;
document.addEventListener('keydown',e=>{if(!ready||V!=='satis')return;const open=$('#dlg').open;
 if(!open){const k={F2:()=>{$('#find').focus();$('#find').select()},F4:()=>A.park(),F8:()=>pay('nakit'),F9:()=>pay('kart'),F10:()=>pay('yemek')}[e.key];if(k){e.preventDefault();return k()}}
 if(open)return;const inp=e.target.id==='find';
 if(e.key==='Enter'&&inp){e.preventDefault();const v=$('#find').value.trim();if(!v)return;if(byCode(v)){$('#find').value='';drawGrid();return}
  if(/^\d{6,}$/.test(v)){$('#find').value='';drawGrid();scan(v);return}const t=$$('#grid .tag');if(t.length)t[0].click();else{beep(false);toast('Ürün bulunamadı',true)}return}
 if(inp||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const now=Date.now();if(now-bt>120)buf='';bt=now;
 if(e.key==='Enter'){if(buf.length>5){e.preventDefault();const c=buf;buf='';scan(c)}buf=''}else if(/^[\dA-Za-z]$/.test(e.key)&&!e.ctrlKey&&!e.metaKey)buf+=e.key});
start();
