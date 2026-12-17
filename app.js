import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,collection,onSnapshot,getDoc,getDocFromServer,setDoc,deleteDoc,writeBatch,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";

// رحلة واحدة مشتركة بين عبدالله وزوجته: trips/main (+ places، photos). الصلاحية في قواعد Firestore بالإيميل
const TRIP="main";
const app=initializeApp(firebaseConfig);
const auth=getAuth(app);
const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
const CITIES=[{id:"madinah",name:"المدينة المنورة",en:"Medina",lat:24.4672,lon:39.6111},{id:"istanbul",name:"إسطنبول",en:"Istanbul",lat:41.0082,lon:28.9784}];
const MAXDAY=10;
const VIEWS=["home","plan","today","settings","memories"];
const $=i=>document.getElementById(i);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cname=id=>CITIES.find(c=>c.id===id)?.name||"";
const num=n=>Number(n).toLocaleString("en-US");
const AR="ar-SA-u-ca-gregory-nu-latn";
const S={view:"home",city:"madinah",pri:"all",day:1,places:[],trip:{},ready:false,canWrite:false,edit:null,photos:[],type:"sight"};

/* ===== أيقونات وأنواع الأماكن ===== */
const IC={
  sight:"M12 2 2 7v2h20V7zM4 10h2.5v8H4zm4.5 0H11v8H8.5zm4.5 0h2.5v8H13zm4.5 0H20v8h-2.5zM2 19h20v3H2z",
  food:"M6 2v7a2 2 0 0 0 1.5 1.94V22h2V10.94A2 2 0 0 0 11 9V2H9.8v6.2H9V2H8v6.2h-.8V2zm10 0c-2.2 0-3.5 2.6-3.5 6.5 0 2.3 1 3.7 2.5 4V22h2V2z",
  cafe:"M3 5h14v7a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zm14 2h1.5a3 3 0 0 1 0 6H17v-2h1.5a1 1 0 0 0 0-2H17zM2 19h17v2H2z",
  park:"M12 2a6 6 0 0 0-4.9 9.5A4.5 4.5 0 0 0 9 20h2v2h2v-2h2a4.5 4.5 0 0 0 1.9-8.5A6 6 0 0 0 12 2z",
  shop:"M6 7V6a6 6 0 0 1 12 0v1h3l-1.2 15H4.2L3 7zm2 0h8V6a4 4 0 0 0-8 0z",
  stay:"M2 5h2v8h7V8h7a4 4 0 0 1 4 4v8h-2v-3H4v3H2zm5.5 2.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z",
  move:"M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z",
  map:"M15 4 9 2 3 4v18l6-2 6 2 6-2V2zm-1 15.5-4-1.3V4.5l4 1.3z",
  car:"M5 11 6.5 6.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11a2 2 0 0 1 2 2v5h-2v2h-3v-2H8v2H5v-2H3v-5a2 2 0 0 1 2-2zm2.2 0h9.6l-1-3.2a1 1 0 0 0-1-.8H9.2a1 1 0 0 0-1 .8zM6.5 16a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm11 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  grip:"M8 5h2v2H8zm6 0h2v2h-2zM8 11h2v2H8zm6 0h2v2h-2zM8 17h2v2H8zm6 0h2v2h-2z",
  photo:"M4 5h3l2-2h6l2 2h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm8 3.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z",
  cal:"M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9h14v11H5z"};
const svg=(k,cls="")=>`<svg viewBox="0 0 24 24" aria-hidden="true"${cls?` class="${cls}"`:""}><path d="${IC[k]}"/></svg>`;
const TYPES=[["sight","معلم"],["food","مطعم"],["cafe","كافيه"],["park","طبيعة"],["shop","تسوق"],["stay","إقامة"],["move","تنقّل"]];
// تخمين النوع للأماكن القديمة اللي ما لها نوع
function guessType(n=""){
  if(/مطار|طيران|عبور|عبّارة|التوجه|الوصول|رحلة/.test(n))return "move";
  if(/فندق|الاستقرار/.test(n))return "stay";
  if(/قهوة|كافيه|حلى|شاي/.test(n))return "cafe";
  if(/عشاء|فطور|غداء|مطعم|بقلاوة|حلويات/.test(n))return "food";
  if(/حديقة|البوسفور|الماء|بحر|تأمل/.test(n))return "park";
  if(/محل|محلات|شراء|تسوق|هدايا|سيراميك/.test(n))return "shop";
  return "sight"}
const ptype=p=>p.type||guessType(p.name);

/* ===== تواريخ ===== */
function localDate(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function daysLeft(iso){if(!iso)return null;const [y,m,d]=iso.split("-").map(Number);const t=new Date(y,m-1,d);const n=new Date();const today=new Date(n.getFullYear(),n.getMonth(),n.getDate());return Math.round((t-today)/864e5)}
function tripDays(){return Array.isArray(S.trip.days)&&S.trip.days.length?S.trip.days:Array.from({length:MAXDAY},()=>({}))}
function dayObj(n){if(!S.trip.date)return null;const [y,m,d]=S.trip.date.split("-").map(Number);return new Date(y,m-1,d+n-1)}
function dayDate(n,opt){const t=dayObj(n);return t?t.toLocaleDateString(AR,opt):""}
// رقم يوم الرحلة لليوم الحالي (0 = قبل الرحلة، أكبر من عدد الأيام = بعدها)
function tripIndex(){const dl=daysLeft(S.trip.date);return dl===null?null:1-dl}
function phase(){const i=tripIndex(),D=tripDays();if(i===null||i<1)return "before";if(i>D.length)return "after";return D[i-1].city||"istanbul"}
const ord=(a,b)=>(a.order||0)-(b.order||0)||String(a.time||"").localeCompare(String(b.time||""));
const dayItems=d=>S.places.filter(p=>p.day===d).sort(ord);
const hhmm=t=>{if(!t)return "";const [h,m]=t.split(":").map(Number);const pm=h>=12;return `${((h+11)%12)+1}:${String(m).padStart(2,"0")}${pm?"م":"ص"}`};

/* ===== الخرائط والسوّاق ===== */
function mapsUrl(p){
  const l=(p.links||[]).find(u=>/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google|maps\.apple\.com)/i.test(u));
  if(l)return l;
  const c=CITIES.find(x=>x.id===p.city);
  return "https://maps.apple.com/?q="+encodeURIComponent(`${p.tr||p.name} ${c?.en||""}`.trim())}
function showDriver(p){const o=$("over");o.className="over drv";o.hidden=false;
  o.innerHTML=`<button class="close2" type="button">إغلاق</button><small>أرجو أن توصلنا إلى</small><b>${esc(p.tr)}</b><small>${esc(p.name)}</small>`}
function showPic(src,cap){const o=$("over");o.className="over pic";o.hidden=false;
  o.innerHTML=`<button class="close2" type="button">إغلاق</button><img alt="" src="${esc(src)}"><small>${esc(cap||"")}</small>`}
$("over").addEventListener("click",()=>{$("over").hidden=true;$("over").innerHTML=""});

/* ===== الطقس (Open-Meteo مجاني بدون مفتاح، 16 يوم قدّام) ===== */
const WX={};
const wxIcon=c=>c===0?"☀️":c<=2?"🌤️":c===3?"☁️":c<=48?"🌫️":c<=67?"🌧️":c<=77?"❄️":c<=82?"🌦️":c<=86?"🌨️":"⛈️";
async function loadWeather(){
  const dl=daysLeft(S.trip.date);if(dl===null||dl>15||dl<-tripDays().length)return;
  for(const c of CITIES){const key="wx-"+c.id;let v=null;
    try{v=JSON.parse(localStorage.getItem(key)||"null")}catch(e){}
    if(!v||Date.now()-v.at>3*36e5){
      try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=16`);
        const j=await r.json();v={at:Date.now(),d:{}};j.daily.time.forEach((t,i)=>v.d[t]={c:j.daily.weather_code[i],hi:Math.round(j.daily.temperature_2m_max[i]),lo:Math.round(j.daily.temperature_2m_min[i])});
        localStorage.setItem(key,JSON.stringify(v))}catch(e){continue}}
    WX[c.id]=v.d}
  render()}
const wxFor=(n)=>{const t=dayObj(n),c=tripDays()[n-1]?.city;return t&&c&&WX[c]?WX[c][localDate(t)]:null};

/* ===== الرئيسية ===== */
function renderHome(){
  const ph=phase(),D=tripDays();
  document.querySelectorAll("#route span").forEach(s=>s.classList.toggle("here",s.dataset.c===ph));
  const card=$("h-card");
  if(!S.ready){card.innerHTML=`<div class="cd"><b class="sk">00</b><div class="tx"><strong class="sk">——————————</strong><small class="sk" style="margin-top:4px">—————</small></div></div>`;}
  else if(ph==="madinah"||ph==="istanbul"){card.innerHTML=nowNext()}
  else if(ph==="after"){card.innerHTML=`<button class="cd press" data-go="memories"><b>${svg("photo")}</b><div class="tx"><strong>ذكرياتنا</strong><small>صور الرحلة يوم بيوم</small></div><span class="chev">‹</span></button>`;
    card.querySelector("b").style.cssText="font-size:0;color:var(--acc)";card.querySelector("svg").style.cssText="width:34px;height:34px"}
  else{const dl=daysLeft(S.trip.date),P=prepList(),done=P.filter(x=>x.done).length;
    const [big,lab]=dl===null?["—","حدد تاريخ السفر"]:dl===1?["بكرة","جهّزوا الشنط"]:dl===0?["اليوم","رحلة سعيدة"]:[num(dl),"يوم على الرحلة"];
    const range=S.trip.date?`${dayDate(1,{day:"numeric"})}–${dayDate(D.length,{day:"numeric",month:"long"})}`:"";
    card.innerHTML=`<button class="cd press" data-open="prep"><b>${big}</b><div class="tx"><strong>${lab}</strong><small>${range} · <span class="prog">التجهيز ${num(done)}/${num(P.length)} <i><b style="width:${P.length?done/P.length*100:0}%"></b></i></span></small></div><span class="chev">‹</span></button>`}
  renderCal();
  for(const c of CITIES){const ps=S.places.filter(p=>p.city===c.id);const m=ps.filter(p=>p.pri==="must").length;
    $("c-"+c.id).innerHTML=!S.ready?`<span class="sk">——————</span>`:ps.length?`${num(ps.length)} أماكن · ${num(m)} ما نفوّته`:"لا أماكن بعد"}
}
function nowNext(){
  const i=tripIndex(),ps=dayItems(i),k=ps.findIndex(p=>!p.done),cur=ps[k],nxt=k>=0?ps.slice(k+1).find(p=>!p.done):null;
  if(!ps.length)return `<div class="cd nn"><span class="lb">اليوم ${num(i)}</span><h3>يوم حر، ما فيه خطة</h3><div class="nx">استمتعوا 🙂</div></div>`;
  if(!cur)return `<div class="cd nn"><span class="lb">اليوم ${num(i)}</span><h3>خلّصتوا خطة اليوم</h3><div class="nx">${dayItems(i+1)[0]?"بكرة: "+esc(dayItems(i+1)[0].name):"يومكم سعيد"}</div></div>`;
  return `<div class="cd nn"><span class="lb">الحين${cur.time?" · "+hhmm(cur.time):""}</span><h3>${esc(cur.name)}</h3><div class="nx">${nxt?`التالي: ${esc(nxt.name)}${nxt.time?" · "+hhmm(nxt.time):""}`:"آخر فقرة اليوم"}</div>
    <div class="acts"><a class="pill p" href="${esc(mapsUrl(cur))}" target="_blank" rel="noopener">${svg("map")}خذني</a>${cur.tr?`<button class="pill" data-drv="${esc(cur.id)}">${svg("car")}للسوّاق</button>`:""}<button class="pill" data-done="${esc(cur.id)}">تم ✓</button></div></div>`}

// تقويم: من الأسبوع اللي قبل الرحلة إلى الأسبوع اللي بعدها، يبدأ من الأحد
function renderCal(){const el=$("cal");
  if(!S.ready){el.innerHTML=`<div class="mh"><span class="sk">——————</span></div><div class="sk" style="height:180px;border-radius:10px"></div>`;return}
  if(!S.trip.date){el.innerHTML=`<div class="empty" style="padding:18px">${"حددوا تاريخ السفر من الإعدادات"}<button data-go="settings">الإعدادات</button></div>`;return}
  const [y,m,d]=S.trip.date.split("-").map(Number),D=tripDays(),start=new Date(y,m-1,d),end=new Date(y,m-1,d+D.length-1);
  const a=new Date(y,m-1,d-7);a.setDate(a.getDate()-a.getDay());const b=new Date(end);b.setDate(b.getDate()+7+(6-b.getDay()));
  const today=localDate(new Date()),fmt=o=>start.toLocaleDateString(AR,o);
  const wd=["أحد","إثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت"].map(w=>`<span>${w}</span>`).join("");
  let g="";for(const t=new Date(a);t<=b;t.setDate(t.getDate()+1)){const i=Math.round((t-start)/864e5)+1,inT=i>=1&&i<=D.length,city=inT?(D[i-1].city||""):"";
    const cls=[inT?"trip "+city:"",inT&&(i===1||t.getDay()===0||D[i-2]?.city!==city)?"s":"",inT&&(i===D.length||t.getDay()===6||D[i]?.city!==city)?"e":"",localDate(t)===today?"now":"",t.getMonth()!==start.getMonth()&&!inT?"o":""].filter(Boolean).join(" ");
    const w=inT?wxFor(i):null;
    const lab=w?`<small class="wx">${wxIcon(w.c)}${w.hi}°</small>`:t.getDate()===1?`<small class="m1">${t.toLocaleDateString(AR,{month:"short"})}</small>`:"";
    g+=inT?`<button class="${cls}" data-day="${i}" aria-label="يوم ${i}"><span>${t.getDate()}</span>${lab}</button>`:`<div class="${cls}"><span>${t.getDate()}</span>${lab}</div>`}
  el.innerHTML=`<div class="mh">${fmt({month:"long",year:"numeric"})}<small><span><i style="background:var(--mad)"></i>المدينة</span><span><i style="background:var(--ist)"></i>إسطنبول</span></small></div><div class="wd">${wd}</div><div class="gd">${g}</div>`}
$("cal").addEventListener("click",e=>{const b=e.target.closest("[data-day]");if(!b)return;S.day=+b.dataset.day;go("today")});

/* ===== التخطيط ===== */
const PH=new Map();
function loadPhoto(id){if(!PH.has(id))PH.set(id,getDoc(doc(db,"trips",TRIP,"photos",id)).then(s=>s.exists()?s.data().data:"").catch(()=>{PH.delete(id);return ""}));return PH.get(id)}
function fillPhotos(root){root.querySelectorAll("img[data-ph]").forEach(im=>{const id=im.dataset.ph;loadPhoto(id).then(u=>{if(u&&/^data:image\//.test(u)&&im.dataset.ph===id)im.src=u})})}
const cover=p=>p.photos?.length?`<img class="cover" alt="" data-ph="${esc(p.photos[0])}">`:`<div class="cover ${esc(p.city)}">${svg(ptype(p))}</div>`;

function seg(el,items,cur,on){el.innerHTML=items.map(([k,v])=>`<button data-k="${k}" aria-pressed="${cur===k}">${v}</button>`).join("");
  el.onclick=e=>{const b=e.target.closest("button");if(!b)return;on(b.dataset.k);render()}}
function renderPlan(){
  seg($("p-city"),CITIES.map(c=>[c.id,c.name]),S.city,k=>S.city=k);
  seg($("p-pri"),[["all","الكل"],["must","ما نفوّته"],["maybe","إذا تيسّر"]],S.pri,k=>S.pri=k);
  if(!S.ready){$("p-grid").innerHTML=Array.from({length:6},()=>`<div class="card"><div class="cover sk" style="border-radius:0"></div><div class="b"><h3 class="sk">————————</h3><div class="tags"><span class="tag sk">————</span></div></div></div>`).join("");$("p-empty").innerHTML="";return}
  const ps=S.places.filter(p=>p.city===S.city&&(S.pri==="all"||p.pri===S.pri));
  ps.sort((a,b)=>(a.day||99)-(b.day||99)||ord(a,b));
  const cn=cname(S.city),pn=S.pri==="must"?" من «ما نفوّته»":S.pri==="maybe"?" من «إذا تيسّر»":"";
  $("p-empty").innerHTML=ps.length?"":`<div class="empty"><span class="ic">${svg("map")}</span><strong>${esc(cn)} ما فيها أماكن${pn} بعد</strong>أضيفي أول مكان، وارفقي صورته ورابطه.<button data-add>أضيفي مكان في ${esc(cn)}</button></div>`;
  $("p-grid").innerHTML=ps.map(p=>{
    const tags=[`<span class="tag ${p.pri==="must"?"must":""}">${p.pri==="must"?"ما نفوّته":"إذا تيسّر"}</span>`];
    if(p.day)tags.push(`<span class="tag">يوم ${num(p.day)}</span>`);
    if(p.photos?.length>1)tags.push(`<span class="tag">${svg("photo")}${num(p.photos.length)}</span>`);
    return `<button class="card press" data-id="${esc(p.id)}">${cover(p)}<div class="b"><h3>${esc(p.name)}</h3><div class="tags">${tags.join("")}</div></div></button>`}).join("");
  fillPhotos($("p-grid"));
}

/* ===== اليوم: خط زمني ===== */
function renderToday(){
  const D=tripDays();if(S.day>D.length||S.day<1)S.day=1;
  $("t-days").innerHTML=D.map((x,i)=>{const d=i+1;const dt=dayDate(d,{day:"numeric",month:"short"});
    return `<button data-d="${d}" aria-pressed="${S.day===d}">يوم<b>${num(d)}</b><small>${esc(dt||cname(x.city)||"")}</small></button>`}).join("");
  const sel=$("t-days").querySelector("[aria-pressed=true]");if(sel)sel.scrollIntoView({inline:"nearest",block:"nearest"});
  if(!S.ready){$("t-body").innerHTML=`<div class="dayh x sk" style="height:96px"></div><div class="tl">${Array.from({length:4},()=>`<div class="sk" style="height:56px;border-radius:12px;margin-inline-start:82px"></div>`).join("")}</div>`;return}
  const x=D[S.day-1]||{},ps=dayItems(S.day),isToday=tripIndex()===S.day,k=isToday?ps.findIndex(p=>!p.done):-1,w=wxFor(S.day);
  const un=S.places.filter(p=>!p.day&&p.pri==="must").length;
  const head=`<div class="dayh ${esc(x.city||"x")}"><small><span>${esc(dayDate(S.day,{weekday:"long",day:"numeric",month:"long"}))}${x.city?" · "+esc(cname(x.city)):""}</span>${w?`<span>${wxIcon(w.c)} ${w.hi}° / ${w.lo}°</span>`:""}</small><h2>${esc(x.title||"اليوم "+num(S.day))}</h2>${x.move?`<p>التنقل: ${esc(x.move)}</p>`:""}${x.note?`<p>${esc(x.note)}</p>`:""}</div>`;
  const row=(p,i)=>`<div class="ti ${p.pri}${p.done?" done":""}${i===k?" cur":""}" data-pid="${esc(p.id)}">
    <span class="tt">${esc(hhmm(p.time))}</span>
    <button class="dot" data-done="${esc(p.id)}" aria-label="${p.done?"إلغاء تم":"تم"}"><i>${p.done?"✓":""}</i></button>
    <div class="tc"><button class="n" data-id="${esc(p.id)}"><h3>${svg(ptype(p))}${esc(p.name)}</h3>${p.note?`<p>${esc(p.note)}</p>`:""}</button>
      <div class="acts"><a class="pill" href="${esc(mapsUrl(p))}" target="_blank" rel="noopener">${svg("map")}خذني</a>${p.tr?`<button class="pill" data-drv="${esc(p.id)}">${svg("car")}للسوّاق</button>`:""}</div></div>
    <span class="hd" aria-label="اسحب لتغيير الترتيب">${svg("grip")}</span></div>`;
  $("t-body").innerHTML=head+(ps.length?`<div class="tl${ps.some(p=>p.time)?"":" nt"}" id="tl">${ps.map(row).join("")}</div>`:
    `<div class="empty"><span class="ic">${svg("cal")}</span><strong>يوم ${num(S.day)} فاضي</strong>اختاري أماكن من ${esc(cname(x.city)||"التخطيط")} وحطيها في هذا اليوم.<button data-go="plan" data-city="${esc(x.city||S.city)}">افتحي التخطيط</button></div>`)
    +(un?`<p class="sub2">${num(un)} من «ما نفوّته» ما لها يوم بعد.</p>`:"");
}
$("t-days").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||drag)return;S.day=+b.dataset.d;render()});

// السحب: يرتّب داخل اليوم، أو تفلته على يوم ثاني فوق فينتقل له
let drag=null;
$("t-body").addEventListener("pointerdown",e=>{
  const h=e.target.closest(".hd");if(!h||!S.canWrite)return;e.preventDefault();
  const row=h.closest(".ti"),rows=[...$("tl").children],idx=rows.indexOf(row);
  drag={row,rows,idx,to:idx,y0:e.clientY,mids:rows.map(r=>{const b=r.getBoundingClientRect();return b.top+b.height/2}),hgt:row.getBoundingClientRect().height+10,dropDay:null,id:e.pointerId};
  row.classList.add("dragging");h.setPointerCapture(e.pointerId);navigator.vibrate?.(8)});
$("t-body").addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id)return;
  const dy=e.clientY-drag.y0;drag.row.style.transform=`translateY(${dy}px) scale(1.02)`;
  const c=drag.mids[drag.idx]+dy;let to=drag.idx;
  drag.mids.forEach((m,j)=>{if(j<drag.idx&&c<m)to=Math.min(to,j);if(j>drag.idx&&c>m)to=Math.max(to,j)});
  drag.to=to;drag.rows.forEach((r,j)=>{if(r===drag.row)return;r.style.transform=j>drag.idx&&j<=to?`translateY(${-drag.hgt}px)`:j<drag.idx&&j>=to?`translateY(${drag.hgt}px)`:""});
  const over=document.elementFromPoint(e.clientX,e.clientY)?.closest("#t-days button");
  document.querySelectorAll("#t-days button.drop").forEach(b=>b!==over&&b.classList.remove("drop"));
  drag.dropDay=over&&+over.dataset.d!==S.day?+over.dataset.d:null;if(drag.dropDay)over.classList.add("drop")});
const endDrag=async e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;
  document.querySelectorAll("#t-days button.drop").forEach(b=>b.classList.remove("drop"));
  const ids=d.rows.map(r=>r.dataset.pid),mv=ids[d.idx];
  if(e.type==="pointercancel"){render();return}
  if(d.dropDay){const p=S.places.find(x=>x.id===mv),prev={day:p.day,order:p.order};p.day=d.dropDay;p.order=Date.now();render();
    try{await setDoc(doc(db,"trips",TRIP,"places",mv),{day:p.day,order:p.order},{merge:true});
      snack(`انتقل «${p.name}» ليوم ${num(d.dropDay)}`,async()=>{await setDoc(doc(db,"trips",TRIP,"places",mv),prev,{merge:true})})}
    catch(err){toast("تعذّر النقل")}return}
  if(d.to===d.idx){render();return}
  ids.splice(d.to,0,ids.splice(d.idx,1)[0]);
  const b=writeBatch(db);ids.forEach((id,i)=>{const p=S.places.find(x=>x.id===id);p.order=(i+1)*1000;b.set(doc(db,"trips",TRIP,"places",id),{order:p.order},{merge:true})});
  render();try{await b.commit()}catch(err){toast("تعذّر حفظ الترتيب")}};
$("t-body").addEventListener("pointerup",endDrag);$("t-body").addEventListener("pointercancel",endDrag);

/* ===== الذكريات ===== */
function renderMemories(){
  if(!S.ready){$("m-body").innerHTML=`<div class="mgrid">${Array.from({length:9},()=>`<div class="sk" style="aspect-ratio:1;border-radius:0"></div>`).join("")}</div>`;return}
  const D=tripDays(),groups=D.map((x,i)=>({x,n:i+1,ps:dayItems(i+1)})).concat([{x:{title:"بدون يوم"},n:0,ps:S.places.filter(p=>!p.day)}]);
  const html=groups.map(g=>{const ph=g.ps.flatMap(p=>(p.photos||[]).map(id=>({id,name:p.name})));if(!ph.length)return "";
    return `<div class="mday"><h2>${g.n?`يوم ${num(g.n)} · `:""}${esc(g.x.title||cname(g.x.city))}</h2><small>${g.n?esc(dayDate(g.n,{weekday:"long",day:"numeric",month:"long"})):""}</small>
      <div class="mgrid">${ph.map(f=>`<button data-pic="${esc(f.id)}" data-cap="${esc(f.name)}" aria-label="${esc(f.name)}"><img alt="" data-ph="${esc(f.id)}"></button>`).join("")}</div></div>`}).join("");
  $("m-body").innerHTML=html||`<div class="empty"><span class="ic">${svg("photo")}</span><strong>ما فيه صور بعد</strong>الصور اللي تضيفونها للأماكن تتجمّع هنا يوم بيوم.</div>`;
  fillPhotos($("m-body"))}
$("m-body").addEventListener("click",async e=>{const b=e.target.closest("[data-pic]");if(!b)return;const u=await loadPhoto(b.dataset.pic);if(u)showPic(u,b.dataset.cap)});

/* ===== قائمة التجهيز (محفوظة في مستند الرحلة) ===== */
const PREP0=[["جوازات السفر صالحة 6 أشهر على الأقل",30],["تأكيد حجز الطيران",21],["تأكيد حجوزات الفنادق",21],["تأمين السفر",14],["شريحة أو eSIM لتركيا",7],["ليرة تركية وبطاقة بدون رسوم تحويل",7],["تنزيل الخرائط بدون نت",3],["ملابس شتوية وطبقات وشال",3],["شنطة الأدوية والشواحن",2],["نسخة من الجوازات والحجوزات في الجوال",1]];
const prepList=()=>Array.isArray(S.trip.prep)?S.trip.prep:PREP0.map(([t,d],i)=>({id:"p"+i,t,d,done:false}));
async function savePrep(list){S.trip.prep=list;render();renderPrep();try{await setDoc(doc(db,"trips",TRIP),{prep:list},{merge:true})}catch(e){toast("تعذّر الحفظ")}}
let prepOpenDone=false;
const CHK=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
function prepWhen(x){return x.d==null?"":x.d===1?"قبل السفر بيوم":x.d===2?"قبل السفر بيومين":`قبل السفر بـ ${num(x.d)} يوم`}
function renderPrep(){
  const dl=daysLeft(S.trip.date),L=prepList(),done=L.filter(x=>x.done),todo=L.filter(x=>!x.done).sort((a,b)=>(b.d??-1)-(a.d??-1));
  const due=x=>dl!==null&&x.d!=null&&dl<=x.d,soon=x=>!due(x)&&dl!==null&&x.d!=null&&dl-x.d<=7;
  const secs=[["الحين",todo.filter(due)],["هالأسبوع",todo.filter(soon)],["لاحقاً",todo.filter(x=>!due(x)&&!soon(x))]];
  const C=2*Math.PI*16,f=L.length?done.length/L.length:0;
  $("prep-ring").innerHTML=`${num(done.length)} من ${num(L.length)}<svg viewBox="0 0 40 40"><circle class="bgc" cx="20" cy="20" r="16"/><circle class="fgc" cx="20" cy="20" r="16" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-f)}"/></svg>`;
  const row=x=>`<div class="swipe"><button class="delb" data-rmp="${esc(x.id)}">حذف</button><div class="row2${x.done?" on":""}" data-sid="${esc(x.id)}"><button class="cbx" data-tg="${esc(x.id)}" aria-label="${esc(x.t)}" aria-pressed="${x.done}">${CHK}</button><div class="tx"><div class="t">${esc(x.t)}</div>${x.d!=null?`<div class="w">${prepWhen(x)}</div>`:""}</div></div></div>`;
  $("prep-list").innerHTML=secs.filter(([,a])=>a.length).map(([h,a])=>`<div class="psec">${h}<small>${num(a.length)}</small></div><div class="grp">${a.map(row).join("")}</div>`).join("")
    +`<form class="addi" id="prep-add"><span class="plus">+</span><input id="prep-in" placeholder="بند جديد" aria-label="بند جديد" autocomplete="off" enterkeyhint="done"></form>`
    +(done.length?`<button class="psec donebtn${prepOpenDone?" open":""}" id="prep-dt">تم <small>${num(done.length)}</small> <i>‹</i></button>${prepOpenDone?`<div class="grp">${done.map(row).join("")}</div>`:""}`:"");
  if(!todo.length&&done.length)$("prep-list").insertAdjacentHTML("afterbegin",`<div class="empty" style="padding:20px 0 0"><strong>جاهزين 🎉</strong>خلّصتوا كل التجهيز</div>`);
  $("s-prep").textContent=`${num(done.length)}/${num(L.length)}`}
$("prep-list").addEventListener("click",e=>{
  const t=e.target.closest("[data-tg]"),r=e.target.closest("[data-rmp]");
  if(e.target.closest("#prep-dt")){prepOpenDone=!prepOpenDone;renderPrep();return}
  if(t){const id=t.dataset.tg,row=t.closest(".row2");row.classList.toggle("on");navigator.vibrate?.(6);
    setTimeout(()=>savePrep(prepList().map(x=>x.id===id?{...x,done:!x.done}:x)),380);return}
  if(r){const old=prepList();savePrep(old.filter(x=>x.id!==r.dataset.rmp));snack("انحذف البند",()=>savePrep(old))}});
$("prep-list").addEventListener("submit",e=>{e.preventDefault();const i=$("prep-in"),t=i.value.trim();if(!t)return;
  savePrep([...prepList(),{id:"u"+Date.now(),t,d:null,done:false}]);setTimeout(()=>$("prep-in")?.focus(),50)});
// السحب لكشف زر الحذف (في الواجهة العربية الزر على اليسار)
let sw=null;
$("prep-list").addEventListener("pointerdown",e=>{const r=e.target.closest(".row2");if(!r||e.target.closest(".cbx"))return;
  document.querySelectorAll(".row2.open").forEach(o=>{if(o!==r){o.classList.remove("open");o.style.transform=""}});
  sw={r,x0:e.clientX,y0:e.clientY,base:r.classList.contains("open")?88:0,dx:0,lock:null,id:e.pointerId}});
$("prep-list").addEventListener("pointermove",e=>{if(!sw||e.pointerId!==sw.id)return;const dx=e.clientX-sw.x0,dy=e.clientY-sw.y0;
  if(sw.lock===null&&(Math.abs(dx)>8||Math.abs(dy)>8)){sw.lock=Math.abs(dx)>Math.abs(dy);if(sw.lock){sw.r.classList.add("sw");sw.r.setPointerCapture(e.pointerId)}}
  if(!sw.lock)return;sw.dx=Math.max(0,Math.min(120,sw.base+dx));sw.r.style.transform=`translateX(${sw.dx}px)`});
const swEnd=e=>{if(!sw||e.pointerId!==sw.id)return;const s=sw;sw=null;if(!s.lock)return;s.r.classList.remove("sw");
  const open=s.dx>44;s.r.classList.toggle("open",open);s.r.style.transform=open?"translateX(88px)":""};
$("prep-list").addEventListener("pointerup",swEnd);$("prep-list").addEventListener("pointercancel",swEnd);

/* ===== التنقل ===== */
function render(){
  for(const v of VIEWS)$("v-"+v).hidden=S.view!==v;
  document.querySelectorAll(".tabs button").forEach(b=>{if(b.dataset.go===S.view)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
  $("fab").hidden=S.view!=="plan"||!S.canWrite;
  const ph=phase();document.documentElement.dataset.phase=ph;
  document.querySelector('meta[name=theme-color]').content={before:"#3f3596",madinah:"#0a5f4e",istanbul:"#173f73",after:"#7a3c2a"}[ph];
  ({home:renderHome,plan:renderPlan,today:renderToday,settings:renderSettings,memories:renderMemories})[S.view]();
  syncNav();
}
function go(v){S.view=v;if(location.hash!=="#"+v)history.replaceState(null,"","#"+v);$("scroller").scrollTo(0,0);render()}
const fromHash=()=>{const h=location.hash.slice(1);return VIEWS.includes(h)?h:"home"};
addEventListener("hashchange",()=>{S.view=fromHash();render()});

document.addEventListener("click",e=>{
  if(e.target.closest("#over"))return;
  const dn=e.target.closest("[data-done]");if(dn){toggleDone(dn.dataset.done);return}
  const dv=e.target.closest("[data-drv]");if(dv){const p=S.places.find(x=>x.id===dv.dataset.drv);if(p)showDriver(p);return}
  const op=e.target.closest("[data-open]");if(op){openSheet(op.dataset.open);return}
  const g=e.target.closest("[data-go]");if(g){if(g.dataset.city)S.city=g.dataset.city;go(g.dataset.go);return}
  if(e.target.closest("[data-add]")){openEd(null);return}
  const c=e.target.closest("[data-id]");if(c&&!e.target.closest("a")){openEd(c.dataset.id)}
});
async function toggleDone(id){const p=S.places.find(x=>x.id===id);if(!p||!S.canWrite)return;p.done=!p.done;navigator.vibrate?.(8);render();
  try{await setDoc(doc(db,"trips",TRIP,"places",id),{done:p.done},{merge:true})}catch(e){toast("تعذّر الحفظ")}}

/* ===== الأوراق المنبثقة: فتح وإغلاق بحركة، وسحب لتحت للإغلاق ===== */
function openSheet(id){const s=$(id);if(id==="prep")renderPrep();s.hidden=false;$("scroller").style.overflow="hidden";requestAnimationFrame(()=>requestAnimationFrame(()=>s.classList.add("show")))}
function closeSheet(id){const s=$(id);if(s.hidden)return;s.classList.remove("show");const pan=s.querySelector(".pan");if(pan.style.transform)pan.style.transform="translateY(100%)";
  const done=()=>{s.hidden=true;pan.style.transform="";if(document.querySelectorAll(".sheet:not([hidden])").length===0)$("scroller").style.overflow=""};
  matchMedia("(prefers-reduced-motion:reduce)").matches?done():setTimeout(done,300);if(id==="sheet")S.edit=null}
document.querySelectorAll(".sheet").forEach(s=>{
  s.addEventListener("click",e=>{if(e.target===s||e.target.closest("[data-close]"))closeSheet(s.id)});
  const pan=s.querySelector(".pan");let sy=null,dy=0;
  pan.addEventListener("pointerdown",e=>{if(!e.target.closest(".grab,.bar")||e.target.closest("button"))return;sy=e.clientY;dy=0;pan.style.transition="none";pan.setPointerCapture(e.pointerId)});
  pan.addEventListener("pointermove",e=>{if(sy===null)return;dy=Math.max(0,e.clientY-sy);pan.style.transform=`translateY(${dy}px)`});
  const up=()=>{if(sy===null)return;sy=null;pan.style.transition="";if(dy>90)closeSheet(s.id);else pan.style.transform=""};
  pan.addEventListener("pointerup",up);pan.addEventListener("pointercancel",up)});
addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll(".sheet:not([hidden])").forEach(s=>closeSheet(s.id))});

/* ===== ورقة المكان ===== */
function dayOpts(){$("f-day").innerHTML=`<option value="0">بدون يوم</option>`+tripDays().map((x,i)=>{const dt=dayDate(i+1,{day:"numeric",month:"short"});return `<option value="${i+1}">يوم ${num(i+1)}${dt?" · "+dt:""}${x.city?" · "+cname(x.city):""}</option>`}).join("")}
function renderTypes(){$("f-type").innerHTML=TYPES.map(([k,v])=>`<button type="button" data-t="${k}" aria-pressed="${S.type===k}">${svg(k)}${v}</button>`).join("")}
$("f-type").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;S.type=b.dataset.t;renderTypes()});
function renderPhotos(){
  $("f-photos").innerHTML=S.photos.map((id,i)=>`<div class="ph"><img alt="" data-ph="${esc(id)}"><button type="button" data-rm="${i}" aria-label="إزالة الصورة">×</button></div>`).join("")
   +`<label class="addph" for="f-file">+ صورة</label>`;
  fillPhotos($("f-photos"))}
$("f-photos").addEventListener("click",e=>{const b=e.target.closest("[data-rm]");if(!b)return;S.photos.splice(+b.dataset.rm,1);renderPhotos()});

// لصق رابط خرائط: نطلّع الاسم منه إذا الرابط فيه الاسم
function nameFromUrl(u){try{const x=new URL(u);
  const m=x.pathname.match(/\/maps\/place\/([^/]+)/);if(m)return decodeURIComponent(m[1].replace(/\+/g," "));
  if(/maps\.apple\.com/.test(x.hostname))return x.searchParams.get("q")||x.searchParams.get("name")||"";
  const q=x.searchParams.get("q")||x.searchParams.get("query");if(q&&!/^-?\d/.test(q))return q}catch(e){}return ""}
function takeLink(u){const ls=$("f-links").value.split(/\s+/).filter(Boolean);if(!ls.includes(u))ls.push(u);$("f-links").value=ls.join("\n");
  const n=nameFromUrl(u);if(n){if(!$("f-name").value.trim()||/^https?:/.test($("f-name").value))$("f-name").value=n;if(!$("f-tr").value.trim())$("f-tr").value=n;$("ed-err").textContent="";$("ph-msg").textContent="أخذنا الاسم من الرابط ✓"}
  else{if(/^https?:/.test($("f-name").value))$("f-name").value="";$("ph-msg").textContent="انحفظ الرابط. هذا النوع ما فيه الاسم، اكتبيه فوق";$("f-name").focus()}}
$("f-name").addEventListener("input",()=>{$("ed-err").textContent="";const v=$("f-name").value.trim();if(/^https?:\/\/\S+$/.test(v))takeLink(v)});
$("f-links").addEventListener("paste",()=>setTimeout(()=>{const u=$("f-links").value.split(/\s+/).filter(x=>/^https?:/.test(x)).pop();if(u&&!$("f-name").value.trim())takeLink(u)}));

function openEd(id){
  if(!S.canWrite)return;
  const p=id?S.places.find(x=>x.id===id):null;
  S.edit=p?p.id:null;S.photos=p?[...(p.photos||[])]:[];S.type=p?ptype(p):"sight";
  $("ed-title").textContent=p?"تعديل المكان":"مكان جديد";
  $("f-name").value=p?.name||"";$("f-tr").value=p?.tr||"";$("f-city").value=p?.city||S.city;$("f-pri").value=p?.pri||"must";
  dayOpts();$("f-links").value=(p?.links||[]).join("\n");$("f-note").value=p?.note||"";
  $("f-day").value=String(p?.day||0);$("f-time").value=p?.time||"";
  $("ed-del").hidden=!p;$("ed-err").textContent="";$("ph-msg").textContent="";
  renderTypes();renderPhotos();openSheet("sheet");
}
$("ed-close").onclick=()=>closeSheet("sheet");

// الصورة تتصغر وتنحفظ داخل Firestore (بدون Storage المدفوع): حد المستند 1MB
function shrink(file){return new Promise((res,rej)=>{const img=new Image();const u=URL.createObjectURL(file);
  img.onload=()=>{URL.revokeObjectURL(u);let m=1280,q=.78,out="";
    for(let i=0;i<6;i++){const r=Math.min(1,m/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement("canvas");
      c.width=Math.round(img.naturalWidth*r);c.height=Math.round(img.naturalHeight*r);c.getContext("2d").drawImage(img,0,0,c.width,c.height);
      out=c.toDataURL("image/jpeg",q);if(out.length<700000)return res(out);m=Math.round(m*.8);q=Math.max(.6,q-.05)}
    rej(new Error("الصورة كبيرة جداً"))};
  img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error("تعذّر قراءة الصورة"))};img.src=u})}
$("f-file").addEventListener("change",async e=>{
  const files=[...e.target.files];e.target.value="";if(!files.length||!S.canWrite)return;
  $("ph-msg").textContent="جاري رفع الصور…";let ok=0;
  for(const f of files){try{const d=await shrink(f);const ref=doc(collection(db,"trips",TRIP,"photos"));await setDoc(ref,{data:d,by:auth.currentUser.uid,created:serverTimestamp()});PH.set(ref.id,Promise.resolve(d));S.photos.push(ref.id);ok++;renderPhotos()}
    catch(err){$("ph-msg").textContent=err?.message||"تعذّر رفع صورة. جربي صورة أخرى."}}
  if(ok===files.length)$("ph-msg").textContent="";
});

// الوقت يحدد مكان الفقرة بين الفقرات اللي لها وقت، والسحب يرتّب الباقي
function orderFor(day,time,selfId,old){
  if(!day)return old||Date.now();
  const others=dayItems(day).filter(p=>p.id!==selfId);
  if(!time)return old&&dayItems(day).some(p=>p.id===selfId)?old:(others.length?(others[others.length-1].order||0)+1000:1000);
  const i=others.findIndex(p=>p.time&&p.time>time);
  if(i<0)return (others.length?(others[others.length-1].order||0):0)+1000;
  const after=others[i].order||0,before=i>0?(others[i-1].order||0):after-2000;return (before+after)/2}
$("ed").addEventListener("submit",async e=>{
  e.preventDefault();
  const name=$("f-name").value.trim();if(!name){$("ed-err").textContent="اكتبي اسم المكان أولاً";$("f-name").focus();return}
  if(!S.canWrite){$("ed-err").textContent="الحفظ غير متاح الآن";return}
  const old=S.edit?S.places.find(x=>x.id===S.edit):null,day=+$("f-day").value,time=$("f-time").value;
  const reorder=!old||old.day!==day||(old.time||"")!==time;
  const data={name,type:S.type,tr:$("f-tr").value.trim(),city:$("f-city").value,pri:$("f-pri").value,links:$("f-links").value.split(/\s+/).map(s=>s.trim()).filter(Boolean),
    note:$("f-note").value.trim(),day,time,photos:S.photos,done:old?.done||false,
    order:reorder?orderFor(day,time,old?.id,old?.order):old.order,created:old?.created||Date.now()};
  // بدون نت: الكتابة تنحفظ في الجهاز وتتزامن لحالها لما يرجع النت، فما ننتظر تأكيد السيرفر
  try{const ref=S.edit?doc(db,"trips",TRIP,"places",S.edit):doc(collection(db,"trips",TRIP,"places"));const p=setDoc(ref,data);S.city=data.city;closeSheet("sheet");navigator.vibrate?.(10);await p}
  catch(err){toast(err?.code==="permission-denied"?"ليس لديك صلاحية التعديل":"تعذّر الحفظ، حاولي مرة أخرى")}
});
// الحذف مباشر مع «تراجع» 5 ثواني
$("ed-del").onclick=async()=>{
  const id=S.edit,p=S.places.find(x=>x.id===id);if(!p)return;const {id:_,...data}=p;closeSheet("sheet");
  try{await deleteDoc(doc(db,"trips",TRIP,"places",id));snack(`انحذف «${p.name}»`,()=>setDoc(doc(db,"trips",TRIP,"places",id),data))}catch(err){toast("تعذّر الحذف")}};

let dateT;
$("f-date").addEventListener("change",()=>{clearTimeout(dateT);const v=$("f-date").value;
  dateT=setTimeout(async()=>{if(!S.canWrite||!v||v===S.trip.date)return;try{await setDoc(doc(db,"trips",TRIP),{date:v},{merge:true})}catch(e){toast("تعذّر حفظ التاريخ")}},400)});

/* ===== رسائل قصيرة ===== */
let snackT,snackFn=null;
function snack(t,undo){$("snack-t").textContent=t;snackFn=undo||null;$("snack-b").hidden=!undo;$("snack").hidden=false;clearTimeout(snackT);snackT=setTimeout(()=>{$("snack").hidden=true;snackFn=null;netNote()},5000)}
$("snack-b").onclick=async()=>{const f=snackFn;snackFn=null;$("snack").hidden=true;clearTimeout(snackT);if(f){try{await f()}catch(e){toast("تعذّر التراجع")}}};
const toast=t=>snack(t);
function netNote(){if(!navigator.onLine){$("snack-t").textContent="بدون إنترنت: تشوفون آخر نسخة، والتعديلات تتزامن لما يرجع النت";$("snack-b").hidden=true;$("snack").hidden=false}else if(!snackFn)$("snack").hidden=true}
addEventListener("online",netNote);addEventListener("offline",netNote);

/* ===== الإعدادات ===== */
function renderSettings(){const t=localStorage.getItem("theme")||"auto";$("s-theme").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.t===t));
  if(document.activeElement!==$("f-date"))$("f-date").value=S.trip.date||"";
  $("s-prep").textContent=`${num(prepList().filter(x=>x.done).length)}/${num(prepList().length)}`}
function applyTheme(){const t=localStorage.getItem("theme")||"auto";if(t==="auto")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t}
applyTheme();
$("s-theme").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;localStorage.setItem("theme",b.dataset.t);applyTheme();renderSettings()});
$("s-out").addEventListener("click",()=>signOut(auth));

/* ===== عنوان صغير يظهر فوق لما يختفي العنوان الكبير ===== */
const navT=$("nav-t"),navB=$("navbar");
const titleIO=new IntersectionObserver(es=>{for(const e of es)if(!e.target.closest("section").hidden)navB.classList.toggle("on",!e.isIntersecting)},{rootMargin:"-50px 0px 0px 0px"});
document.querySelectorAll(".head h1").forEach(h=>titleIO.observe(h));
function syncNav(){const h=document.querySelector(`#v-${S.view} .head h1`);navT.textContent=h?h.textContent:"";if(!h)navB.classList.remove("on")}

S.view=fromHash();render();

/* ===== الدخول والبيانات ===== */
const gate=(text,btn,msg="")=>{$("gate").hidden=!text;$("g-text").textContent=text||"";$("g-in").hidden=!btn;$("g-msg").textContent=msg};
$("g-in").onclick=async()=>{gate("رحلاتنا الخاصة",true,"");try{await signInWithPopup(auth,new GoogleAuthProvider())}
  catch(e){if(/popup-blocked|operation-not-supported|popup-closed/.test(e.code||""))return signInWithRedirect(auth,new GoogleAuthProvider());gate("رحلاتنا الخاصة",true,"تعذّر الدخول، حاولي مرة أخرى")}};
getRedirectResult(auth).catch(()=>{});

let unsubs=[];
async function checkAccess(){
  // نتأكد من الصلاحية قبل الاشتراك؛ بدون نت نكمل من الذاكرة المحلية
  try{await getDocFromServer(doc(db,"trips",TRIP))}
  catch(e){if(e?.code==="permission-denied")throw e}
}
function denied(){unsubs.forEach(u=>u());unsubs=[];S.canWrite=false;
  gate("هذا الحساب ما عنده صلاحية على رحلاتنا",false,(auth.currentUser?.email||""));
  const b=document.createElement("button");b.textContent="الدخول بحساب ثاني";b.onclick=()=>signOut(auth);$("g-msg").append(document.createElement("br"),b)}

let got={trip:false,places:false},wxOnce=false;
const ready=()=>{if(got.trip&&got.places&&!S.ready){S.ready=true}if(S.ready&&!wxOnce&&S.trip.date){wxOnce=true;loadWeather()}};
onAuthStateChanged(auth,async u=>{
  unsubs.forEach(f=>f());unsubs=[];S.ready=false;got={trip:false,places:false};
  if(!u){S.canWrite=false;gate("رحلاتنا الخاصة",true);return}
  gate("");render();
  $("s-email").textContent=u.email||"";
  try{await checkAccess()}catch(e){return denied()}
  S.canWrite=true;
  unsubs.push(onSnapshot(doc(db,"trips",TRIP),s=>{S.trip=s.exists()?{...s.data()}:{};got.trip=true;ready();render()},e=>e.code==="permission-denied"&&denied()));
  unsubs.push(onSnapshot(collection(db,"trips",TRIP,"places"),snap=>{if(drag)return;S.places=snap.docs.map(d=>({id:d.id,...d.data()}));got.places=true;ready();render()},e=>e.code==="permission-denied"&&denied()));
  netNote();
});

if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
// منع التكبير بالقرص في iOS
for(const ev of["gesturestart","gesturechange","gestureend"])document.addEventListener(ev,e=>e.preventDefault(),{passive:false});
