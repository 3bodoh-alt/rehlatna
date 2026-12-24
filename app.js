import {DEMO,initializeApp,getAuth,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,onAuthStateChanged,signOut,initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,collection,onSnapshot,getDoc,getDocFromServer,setDoc,deleteDoc,writeBatch,serverTimestamp} from "./db.js";
import {firebaseConfig} from "./firebase-config.js";

// رحلة واحدة مشتركة بين عبدالله وزوجته: trips/main (+ places، photos). الصلاحية في قواعد Firestore بالإيميل
// وضع العرض يحفظ الرحلة المختارة بمفتاح ثاني عشان ما يغيّر اختياركم الحقيقي
const TK=DEMO?"rh-demo-trip":"trip";
let TRIP=localStorage.getItem(TK)||"main";
const app=initializeApp(firebaseConfig);
const auth=getAuth(app);
const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
// ألوان المحطات: لون النص والخلفية للفاتح والداكن، وتدرّج الجزء العلوي وقت الرحلة
const PAL=[
 {c:"light-dark(#0b7a63,#5fd4b5)",b:"light-dark(#e3f4ee,#10302a)",nl:"#0a5f4e,#1b977a",nd:"#06372d,#0e5f4d"},
 {c:"light-dark(#4b3bb5,#b0a6ff)",b:"light-dark(#ecebfb,#221e45)",nl:"#173f73,#2c76ad",nd:"#0c2443,#1a4a75"},
 {c:"light-dark(#b4500f,#ffa463)",b:"light-dark(#fdeee2,#3a2310)",nl:"#8a3d0c,#d0762f",nd:"#3d1d08,#6b3a17"},
 {c:"light-dark(#0b62a4,#6cb8ff)",b:"light-dark(#e3effa,#0f2538)",nl:"#0d4f86,#2f86c8",nd:"#08243d,#164a72"},
 {c:"light-dark(#b0306a,#ff8fc0)",b:"light-dark(#fbe6ef,#3a1426)",nl:"#7d1f4b,#c24a84",nd:"#3a0f24,#6a2347"},
 {c:"light-dark(#7a5a2b,#d9b47a)",b:"light-dark(#f4ecdf,#2e2415)",nl:"#5e4520,#a07a3e",nd:"#2a1f0f,#4d3a1d"}];
const KNOWN={madinah:{name:"المدينة المنورة",en:"Medina",lat:24.4672,lon:39.6111,c:0},istanbul:{name:"إسطنبول",en:"Istanbul",lat:41.0082,lon:28.9784,c:1}};
// المحطات: من الرحلة، أو تُستنتج من أيام الرحلة القديمة اللي ما لها محطات
function stops(){const T=S.trip;if(Array.isArray(T.stops)&&T.stops.length)return T.stops;
  const D=Array.isArray(T.days)?T.days:[],out=[];D.forEach(d=>{const c=d.city||"";if(!c)return;const l=out[out.length-1];if(l&&l.id===c)l.nights++;else out.push({id:c,nights:1,...(KNOWN[c]||{name:c,c:out.length})})});
  if(out.length)out[out.length-1].nights=Math.max(1,out[out.length-1].nights-1);return out}
const stopOf=id=>stops().find(c=>c.id===id);
const pal=id=>{const c=stopOf(id);return PAL[(c?.c??0)%PAL.length]};
const cv=id=>id&&stopOf(id)?`--c:${pal(id).c};--cb:${pal(id).b}`:"";
const tripName=()=>S.trip.name||stops().map(c=>c.name).join(" و")||"رحلتنا";
const ORD=["الأول","الثاني","الثالث","الرابع","الخامس","السادس","السابع","الثامن"];
const MAXDAY=10;
const VIEWS=["home","plan","today","settings","memories"];
const $=i=>document.getElementById(i);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// بدون نت: الكتابة تنحفظ في الجهاز فورًا لكن وعدها ما يخلص إلا لما يرجع النت. فما ننتظرها أبدًا، ونمسك الخطأ لو رفضها السيرفر
const saved=(p,msg="تعذّر الحفظ")=>{p.catch(()=>toast(msg))};
const cname=id=>stopOf(id)?.name||"";
const num=n=>Number(n).toLocaleString("en-US");
const AR="ar-SA-u-ca-gregory-nu-latn";
const S={view:"home",city:"",trips:[],pri:"all",day:1,places:[],trip:{},ready:false,canWrite:false,edit:null,photos:[],type:"sight"};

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
const svg=(k,cls="")=>`<svg viewBox="0 0 24 24" aria-hidden="true" class="f${cls?" "+cls:""}"><path d="${IC[k]}"/></svg>`;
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
function tripDays(){if(Array.isArray(S.trip.days)&&S.trip.days.length)return S.trip.days;const st=Array.isArray(S.trip.stops)?S.trip.stops:[];return st.length?buildDays(st):Array.from({length:MAXDAY},()=>({}))}
function dayObj(n){if(!S.trip.date)return null;const [y,m,d]=S.trip.date.split("-").map(Number);return new Date(y,m-1,d+n-1)}
function dayDate(n,opt){const t=dayObj(n);return t?t.toLocaleDateString(AR,opt):""}
// رقم يوم الرحلة لليوم الحالي (0 = قبل الرحلة، أكبر من عدد الأيام = بعدها)
function tripIndex(){const dl=daysLeft(S.trip.date);return dl===null?null:1-dl}
function phase(){const i=tripIndex(),D=tripDays();if(i===null||i<1||!S.trip.date)return "before";if(i>D.length)return "after";return "trip"}
const ord=(a,b)=>(a.order||0)-(b.order||0)||String(a.time||"").localeCompare(String(b.time||""));
// يوم برقم أكبر من أيام الرحلة = بدون يوم، عشان المكان ما يختفي
const dayOf=p=>p.day>=1&&p.day<=tripDays().length?p.day:0;
const dayItems=d=>S.places.filter(p=>p.day===d).sort(ord);
const hhmm=t=>{if(!t)return "";const [h,m]=t.split(":").map(Number);const pm=h>=12;return `${((h+11)%12)+1}:${String(m).padStart(2,"0")}${pm?"م":"ص"}`};

/* ===== الخرائط والسوّاق ===== */
function mapsUrl(p){
  const l=(p.links||[]).find(u=>/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google|maps\.apple\.com)/i.test(u));
  if(l)return l;
  const c=stopOf(p.city);
  return "https://maps.apple.com/?q="+encodeURIComponent(`${p.tr||p.name} ${c?.en||c?.name||""}`.trim())}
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
  for(const c of stops()){if(c.lat==null)continue;const key=`wx-${c.lat},${c.lon}`;let v=null;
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
  const nowCity=ph==="trip"?D[tripIndex()-1]?.city:null,from=stops().length>3?"":(S.trip.from??"الدمام");
  setHead(tripName(),[from,...stops().map(c=>c.name),from].filter(Boolean).join(" — "));
  const card=$("h-card");card.className="hero";
  if(!S.ready){card.innerHTML=`<div class="cd"><b class="sk">00</b><div class="tx"><strong class="sk">——————————</strong><small class="sk" style="margin-top:4px">—————</small></div></div>`;}
  else if(ph==="trip"){card.innerHTML=nowNext()}
  else if(ph==="after"){card.innerHTML=`<button class="cd press" data-go="memories"><b>${svg("photo")}</b><div class="tx"><strong>ذكرياتنا</strong><small>صور الرحلة يوم بيوم</small></div><span class="chev">‹</span></button>`;
    card.querySelector("svg").style.cssText="width:38px;height:38px"}
  else{const dl=daysLeft(S.trip.date),P=prepList(),done=P.filter(x=>x.done).length;
    const [big,lab]=dl===null?["—","حدد تاريخ السفر"]:dl===1?["بكرة","جهّزوا الشنط"]:dl===0?["اليوم","رحلة سعيدة"]:[num(dl),daysW(dl)+" على الرحلة"];
    const range=S.trip.date?`${dayDate(1,{day:"numeric"})}–${dayDate(D.length,{day:"numeric",month:"long"})}`:"";
    card.innerHTML=`<button class="cd press" data-open="prep"><b>${big}</b><div class="tx"><strong>${lab}</strong><small>${range}${range?" · ":""}<span class="prog">التجهيز ${num(done)}/${num(P.length)} <i><b style="width:${P.length?done/P.length*100:0}%"></b></i></span></small></div><span class="chev">‹</span></button>`}
  renderCal();
  const ST=stops();
  $("chapters").innerHTML=!S.ready?`<div class="tile sk" style="min-height:76px"></div><div class="tile sk" style="min-height:76px"></div>`:ST.length?ST.map((c,i)=>{const ps=S.places.filter(p=>p.city===c.id),m=ps.filter(p=>p.pri==="must").length;
    return `<button type="button" class="tile${c.id===nowCity?" cur":""}" data-go="plan" data-city="${esc(c.id)}"><div class="tn"><span>${esc(c.name)}</span></div><div class="tk">الفصل ${ORD[i]||num(i+1)} · ${nightsTxt(c.nights)}</div><div class="tv">${num(ps.length)}<small>${ps.length?`أماكن · ${num(m)} ما نفوّته`:"أماكن"}</small></div><i class="tstrip" style="background:${pal(c.id).c}"></i></button>`}).join("")
    :`<button type="button" class="tile add" data-open="tripsheet">＋ أضيفوا محطات الرحلة</button>`;
  renderHomePrep();
}
// الماك: قائمة التجهيز القريبة جنب التقويم
function renderHomePrep(){const el=$("h-prep");if(!el||innerWidth<1000)return;
  const L=prepList(),todo=L.filter(x=>!x.done).sort((a,b)=>(b.d??-1)-(a.d??-1)),done=L.length-todo.length;
  el.innerHTML=`<div class="ch2"><h2>التجهيز</h2><button class="sbtn" type="button" data-open="prep">القائمة كاملة</button></div><div class="m" style="margin-bottom:6px">${num(done)} من ${num(L.length)} خلصت</div>`
    +(todo.length?`<div class="hp">${todo.slice(0,8).map(x=>`<div class="row"><button class="cbx" type="button" data-hp="${esc(x.id)}" aria-label="${esc(x.t)}">${CHK}</button><span>${esc(x.t)}</span><span class="m">${prepWhen(x)}</span></div>`).join("")}</div>`:`<div class="empty" style="padding:20px 0"><strong>جاهزين 🎉</strong></div>`)}
$("h-prep").addEventListener("click",e=>{const b=e.target.closest("[data-hp]");if(!b||!S.canWrite)return;const id=b.dataset.hp,old=prepList();b.classList.add("on");navigator.vibrate?.(6);
  setTimeout(()=>{savePrep(old.map(x=>x.id===id?{...x,done:true}:x));UX.undo("تم ✓ «"+(old.find(x=>x.id===id)?.t||"")+"»",()=>savePrep(old))},300)});
function nowNext(){
  const i=tripIndex(),ps=dayItems(i),k=ps.findIndex(p=>!p.done),cur=ps[k],nxt=k>=0?ps.slice(k+1).find(p=>!p.done):null;
  if(!ps.length)return `<div class="cd nn"><span class="lb">اليوم ${num(i)}</span><h3>يوم حر، ما فيه خطة</h3><div class="nx">استمتعوا 🙂</div></div>`;
  if(!cur)return `<div class="cd nn"><span class="lb">اليوم ${num(i)}</span><h3>خلّصتوا خطة اليوم</h3><div class="nx">${dayItems(i+1)[0]?"بكرة: "+esc(dayItems(i+1)[0].name):"يومكم سعيد"}</div></div>`;
  return `<div class="cd nn"><span class="lb">الحين${cur.time?" · "+hhmm(cur.time):""}</span><h3>${esc(cur.name)}</h3><div class="nx">${nxt?`التالي: ${esc(nxt.name)}${nxt.time?" · "+hhmm(nxt.time):""}`:"آخر فقرة اليوم"}</div>
    <div class="acts"><a class="pill p" href="${esc(mapsUrl(cur))}" target="_blank" rel="noopener">${svg("map")}خذني</a>${cur.tr?`<button class="pill" data-drv="${esc(cur.id)}">${svg("car")}للسوّاق</button>`:""}<button class="pill" data-done="${esc(cur.id)}">تم ✓</button></div></div>`}

// تقويم: من الأسبوع اللي قبل الرحلة إلى الأسبوع اللي بعدها، يبدأ من الأحد
function renderCal(){const el=$("cal");
  if(!S.ready){el.innerHTML=`<div class="mh"><span class="sk">——————</span></div><div class="sk" style="height:180px;border-radius:10px"></div>`;return}
  if(!S.trip.date){el.innerHTML=`<div class="empty" style="padding:18px">حددوا تاريخ السفر<button data-open="tripsheet">تعديل الرحلة</button></div>`;return}
  const [y,m,d]=S.trip.date.split("-").map(Number),D=tripDays(),start=new Date(y,m-1,d),end=new Date(y,m-1,d+D.length-1);
  const a=new Date(y,m-1,d-7);a.setDate(a.getDate()-a.getDay());const b=new Date(end);b.setDate(b.getDate()+7+(6-b.getDay()));
  const today=localDate(new Date()),fmt=o=>start.toLocaleDateString(AR,o);
  const wd=["أحد","إثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت"].map(w=>`<span>${w}</span>`).join("");
  let g="";for(const t=new Date(a);t<=b;t.setDate(t.getDate()+1)){const i=Math.round((t-start)/864e5)+1,inT=i>=1&&i<=D.length,city=inT?(D[i-1].city||""):"";
    const cls=[inT?"trip":"",inT&&(i===1||t.getDay()===0||D[i-2]?.city!==city)?"s":"",inT&&(i===D.length||t.getDay()===6||D[i]?.city!==city)?"e":"",localDate(t)===today?"now":"",t.getMonth()!==start.getMonth()&&!inT?"o":""].filter(Boolean).join(" ");
    const w=inT?wxFor(i):null;
    const lab=w?`<small class="wx">${wxIcon(w.c)}${w.hi}°</small>`:t.getDate()===1?`<small class="m1">${t.toLocaleDateString(AR,{month:"short"})}</small>`:"";
    g+=inT?`<button class="${cls}" style="${cv(city)}" data-day="${i}" aria-label="يوم ${i}"><span>${t.getDate()}</span>${lab}</button>`:`<div class="${cls}"><span>${t.getDate()}</span>${lab}</div>`}
  el.innerHTML=`<div class="mh">${fmt({month:"long",year:"numeric"})}<small>${stops().slice(0,3).map(c=>`<span><i style="background:${pal(c.id).c}"></i>${esc(c.name.split(" ")[0])}</span>`).join("")}</small></div><div class="wd">${wd}</div><div class="gd">${g}</div>`}
$("cal").addEventListener("click",e=>{const b=e.target.closest("[data-day]");if(!b)return;S.day=+b.dataset.day;go("today")});

/* ===== التخطيط ===== */
const PH=new Map();
function loadPhoto(id){if(!PH.has(id))PH.set(id,getDoc(doc(db,"trips",TRIP,"photos",id)).then(s=>s.exists()?s.data().data:"").catch(()=>{PH.delete(id);return ""}));return PH.get(id)}
function fillPhotos(root){root.querySelectorAll("img[data-ph]").forEach(im=>{const id=im.dataset.ph;loadPhoto(id).then(u=>{if(u&&/^data:image\//.test(u)&&im.dataset.ph===id)im.src=u})})}
const cover=p=>p.photos?.length?`<img class="cover" alt="" data-ph="${esc(p.photos[0])}">`:`<div class="cover ct" style="${cv(p.city)}">${svg(ptype(p))}</div>`;

function seg(el,items,cur,on,after=render){el.innerHTML=items.map(([k,v])=>`<button type="button" data-k="${esc(k)}" class="${cur===k?"on":""}" aria-pressed="${cur===k}">${esc(v)}</button>`).join("");
  el.onclick=e=>{const b=e.target.closest("button");if(!b)return;on(b.dataset.k);after()}}
const NOCITY="_";
function renderPlan(){
  // محطة انحذفت وباقي لها أماكن: تطلع في تبويب «بدون محطة» بدل ما تختفي
  const inCity=p=>S.city===NOCITY?!stopOf(p.city):p.city===S.city,lost=S.ready&&S.places.some(p=>!stopOf(p.city));
  if(!stopOf(S.city)&&!(S.city===NOCITY&&lost))S.city=stops()[0]?.id||(lost?NOCITY:"");
  seg($("p-city"),stops().map(c=>[c.id,c.name]).concat(lost?[[NOCITY,"بدون محطة"]]:[]),S.city,k=>S.city=k);
  seg($("p-pri"),[["all","الكل"],["must","ما نفوّته"],["maybe","إذا تيسّر"]],S.pri,k=>S.pri=k);
  if(!S.ready){setHead("التخطيط","");$("p-grid").innerHTML=Array.from({length:6},()=>`<div class="pc"><div class="cover sk" style="border-radius:0"></div><div class="b"><h3 class="sk">————————</h3><div class="tags"><span class="tg sk">————</span></div></div></div>`).join("");$("p-empty").innerHTML="";return}
  const ps=S.places.filter(p=>inCity(p)&&(S.pri==="all"||p.pri===S.pri));
  ps.sort((a,b)=>(dayOf(a)||99)-(dayOf(b)||99)||ord(a,b));
  const all=S.places.filter(inCity),cityT=S.city===NOCITY?"بدون محطة":cname(S.city);
  setHead("التخطيط",S.city?`${cityT} · ${num(all.length)} أماكن · ${num(all.filter(p=>p.pri==="must").length)} ما نفوّته`:"");
  const cn=cityT,pn=S.pri==="must"?" من «ما نفوّته»":S.pri==="maybe"?" من «إذا تيسّر»":"";
  $("p-empty").innerHTML=ps.length?"":`<div class="empty"><span class="ic">${svg("map")}</span><strong>${esc(cn)} ما فيها أماكن${pn} بعد</strong>أضيفي أول مكان، وارفقي صورته ورابطه.<button data-add>أضيفي مكان في ${esc(cn)}</button></div>`;
  $("p-grid").innerHTML=ps.map(p=>{
    const tags=[`<span class="tg ${p.pri==="must"?"must":""}">${p.pri==="must"?"ما نفوّته":"إذا تيسّر"}</span>`];
    if(dayOf(p))tags.push(`<span class="tg">يوم ${num(p.day)}</span>`);
    if(p.photos?.length>1)tags.push(`<span class="tg">${svg("photo")}${num(p.photos.length)}</span>`);
    return `<button type="button" class="pc press" data-id="${esc(p.id)}">${cover(p)}<div class="b"><h3>${esc(p.name)}</h3><div class="tags">${tags.join("")}</div></div></button>`}).join("");
  fillPhotos($("p-grid"));
}

/* ===== اليوم: خط زمني ===== */
function renderToday(){
  const D=tripDays();if(S.day>D.length||S.day<1)S.day=1;
  $("t-days").innerHTML=D.map((x,i)=>{const d=i+1;const dt=dayDate(d,{day:"numeric",month:"short"});
    return `<button type="button" data-d="${d}" class="${S.day===d?"on":""}" aria-pressed="${S.day===d}"><span class="dl">يوم</span><b>${num(d)}</b><small>${esc(dt||cname(x.city)||"")}${dt&&x.city?`<span class="cy"> · ${esc(cname(x.city))}</span>`:""}</small></button>`}).join("");
  const sel=$("t-days").querySelector(".on");if(sel){const r=$("t-days");if(r.scrollWidth>r.clientWidth)r.scrollLeft+=sel.getBoundingClientRect().left-r.getBoundingClientRect().left-(r.clientWidth-sel.offsetWidth)/2}
  setHead("اليوم",S.trip.date?dayDate(S.day,{weekday:"long",day:"numeric",month:"long"}):"");
  if(!S.ready){$("t-body").innerHTML=`<div class="dayh x sk" style="height:96px"></div><div class="tl">${Array.from({length:4},()=>`<div class="sk" style="height:56px;border-radius:12px;margin-inline-start:82px"></div>`).join("")}</div>`;return}
  const x=D[S.day-1]||{},ps=dayItems(S.day),isToday=tripIndex()===S.day,k=isToday?ps.findIndex(p=>!p.done):-1,w=wxFor(S.day);
  const un=S.places.filter(p=>!dayOf(p)&&p.pri==="must").length;
  const head=`<div class="dayh ${x.city&&stopOf(x.city)?"ct":"x"}" style="${cv(x.city)}"><button type="button" class="sbtn dedit" data-open="daysheet">تعديل</button><small><span>${esc(dayDate(S.day,{weekday:"long",day:"numeric",month:"long"}))}${x.city?" · "+esc(cname(x.city)):""}</span>${w?`<span>${wxIcon(w.c)} ${w.hi}° / ${w.lo}°</span>`:""}</small><h2>${esc(x.title||"اليوم "+num(S.day))}</h2>${x.move?`<p>التنقل: ${esc(x.move)}</p>`:""}${x.note?`<p>${esc(x.note)}</p>`:""}</div>`;
  const row=(p,i)=>`<div class="ti ${p.pri}${p.done?" done":""}${i===k?" cur":""}" data-pid="${esc(p.id)}">
    <span class="tt">${esc(hhmm(p.time))}</span>
    <button class="dot" data-done="${esc(p.id)}" aria-label="${p.done?"إلغاء تم":"تم"}"><i>${p.done?"✓":""}</i></button>
    <div class="tc"><button class="n" data-id="${esc(p.id)}"><h3>${svg(ptype(p))}${esc(p.name)}</h3>${p.note?`<p>${esc(p.note)}</p>`:""}</button>
      <div class="acts"><a class="pill" href="${esc(mapsUrl(p))}" target="_blank" rel="noopener">${svg("map")}خذني</a>${p.tr?`<button class="pill" data-drv="${esc(p.id)}">${svg("car")}للسوّاق</button>`:""}</div></div>
    <span class="hd" aria-label="اسحب لتغيير الترتيب">${svg("grip")}</span></div>`;
  $("t-body").innerHTML=head+(ps.length?`<div class="tl${ps.some(p=>p.time)?"":" nt"}" id="tl">${ps.map(row).join("")}</div>`:
    `<div class="empty"><span class="ic">${svg("cal")}</span><strong>يوم ${num(S.day)} فاضي</strong>اختاري أماكن من ${esc(cname(x.city)||"التخطيط")} وحطيها في هذا اليوم.<button data-go="plan" data-city="${esc(x.city||S.city)}">افتحي التخطيط</button></div>`)
    +(un?`<p class="sub2">${num(un)} من «ما نفوّته» ما لها يوم بعد.</p>`:"");
  // الماك: أماكن مدينة اليوم اللي ما لها يوم، ضغطة تفتحها
  const fc=x.city||S.city,fr=S.places.filter(p=>!dayOf(p)&&p.city===fc).sort((a,b)=>(a.pri==="must"?0:1)-(b.pri==="must"?0:1)||ord(a,b));
  $("t-fs").textContent=fc?`${cname(fc)} · ${num(fr.length)}`:"";
  $("t-free").innerHTML=fr.length?`<div class="free">${fr.map(p=>`<div class="row" data-id="${esc(p.id)}" role="button" tabindex="0">${svg(ptype(p))}<span>${esc(p.name)}</span>${p.pri==="must"?`<span class="tg must">ما نفوّته</span>`:""}</div>`).join("")}</div>`:`<div class="m" style="padding:12px 0">كل أماكنها لها أيام ✓</div>`;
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
const endDrag=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;
  document.querySelectorAll("#t-days button.drop").forEach(b=>b.classList.remove("drop"));
  const ids=d.rows.map(r=>r.dataset.pid),mv=ids[d.idx];
  if(e.type==="pointercancel"){render();return}
  if(d.dropDay){const p=S.places.find(x=>x.id===mv);if(!p){render();return}const prev={day:p.day,order:p.order};p.day=d.dropDay;p.order=Date.now();render();
    const ref=doc(db,"trips",TRIP,"places",mv);saved(setDoc(ref,{day:p.day,order:p.order},{merge:true}),"تعذّر النقل");
    UX.undo(`انتقل «${p.name}» ليوم ${num(d.dropDay)}`,()=>saved(setDoc(ref,prev,{merge:true}),"تعذّر التراجع"));return}
  if(d.to===d.idx){render();return}
  ids.splice(d.to,0,ids.splice(d.idx,1)[0]);
  const has=id=>S.places.find(x=>x.id===id),keep=ids.filter(has); // مكان انحذف من الجهاز الثاني وقت السحب
  const prevOrd=keep.map(id=>[id,has(id).order]);
  const b=writeBatch(db);keep.forEach((id,i)=>{const p=has(id);p.order=(i+1)*1000;b.set(doc(db,"trips",TRIP,"places",id),{order:p.order},{merge:true})});
  render();saved(b.commit(),"تعذّر حفظ الترتيب");UX.undo("انحفظ الترتيب ✓",()=>{const u=writeBatch(db);prevOrd.forEach(([id,o])=>{const p=S.places.find(x=>x.id===id);if(p)p.order=o;u.set(doc(db,"trips",TRIP,"places",id),{order:o},{merge:true})});render();saved(u.commit(),"تعذّر التراجع")})};
$("t-body").addEventListener("pointerup",endDrag);$("t-body").addEventListener("pointercancel",endDrag);

/* ===== الذكريات ===== */
function renderMemories(){
  if(!S.ready){$("m-body").innerHTML=`<div class="mgrid">${Array.from({length:9},()=>`<div class="sk" style="aspect-ratio:1;border-radius:0"></div>`).join("")}</div>`;return}
  const D=tripDays(),groups=D.map((x,i)=>({x,n:i+1,ps:dayItems(i+1)})).concat([{x:{title:"بدون يوم"},n:0,ps:S.places.filter(p=>!dayOf(p))}]);
  const html=groups.map(g=>{const ph=g.ps.flatMap(p=>(p.photos||[]).map(id=>({id,name:p.name})));if(!ph.length)return "";
    return `<div class="mday"><h2>${g.n?`يوم ${num(g.n)} · `:""}${esc(g.x.title||cname(g.x.city))}</h2><small>${g.n?esc(dayDate(g.n,{weekday:"long",day:"numeric",month:"long"})):""}</small>
      <div class="mgrid">${ph.map(f=>`<button data-pic="${esc(f.id)}" data-cap="${esc(f.name)}" aria-label="${esc(f.name)}"><img alt="" data-ph="${esc(f.id)}"></button>`).join("")}</div></div>`}).join("");
  $("m-body").innerHTML=html||`<div class="empty"><span class="ic">${svg("photo")}</span><strong>ما فيه صور بعد</strong>الصور اللي تضيفونها للأماكن تتجمّع هنا يوم بيوم.</div>`;
  fillPhotos($("m-body"))}
$("m-body").addEventListener("click",async e=>{const b=e.target.closest("[data-pic]");if(!b)return;const u=await loadPhoto(b.dataset.pic);if(u)showPic(u,b.dataset.cap)});

/* ===== قائمة التجهيز (محفوظة في مستند الرحلة) ===== */
const PREP0=[["جوازات السفر صالحة 6 أشهر على الأقل",30],["تأكيد حجز الطيران",21],["تأكيد حجوزات الفنادق",21],["تأمين السفر",14],["شريحة أو eSIM لتركيا",7],["ليرة تركية وبطاقة بدون رسوم تحويل",7],["تنزيل الخرائط بدون نت",3],["ملابس شتوية وطبقات وشال",3],["شنطة الأدوية والشواحن",2],["نسخة من الجوازات والحجوزات في الجوال",1]];
const prepList=()=>Array.isArray(S.trip.prep)?S.trip.prep:PREP0.map(([t,d],i)=>({id:"p"+i,t,d,done:false}));
function savePrep(list){S.trip.prep=list;render();renderPrep();saved(setDoc(doc(db,"trips",TRIP),{prep:list},{merge:true}))}
let prepOpenDone=false;
const CHK=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
function prepWhen(x){return x.d==null?"":x.d===1?"قبل السفر بيوم":x.d===2?"قبل السفر بيومين":`قبل السفر بـ ${num(x.d)} ${daysW(x.d)}`}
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
  if(SET)SET.draw()}
$("prep-list").addEventListener("click",e=>{
  const t=e.target.closest("[data-tg]"),r=e.target.closest("[data-rmp]");
  if(e.target.closest("#prep-dt")){prepOpenDone=!prepOpenDone;renderPrep();return}
  if(t){const id=t.dataset.tg,row=t.closest(".row2");row.classList.toggle("on");navigator.vibrate?.(6);
    setTimeout(()=>{const old=prepList(),x=old.find(y=>y.id===id);savePrep(old.map(y=>y.id===id?{...y,done:!y.done}:y));if(x)UX.undo((x.done?"رجع «":"تم ✓ «")+x.t+"»",()=>savePrep(old))},380);return}
  if(r){const old=prepList(),x=old.find(y=>y.id===r.dataset.rmp);savePrep(old.filter(y=>y.id!==r.dataset.rmp));UX.undo(`انحذف «${x?.t||"البند"}»`,()=>savePrep(old))}});
$("prep-list").addEventListener("submit",e=>{e.preventDefault();const i=$("prep-in"),t=i.value.trim();if(!t)return;
  const old=prepList();savePrep([...old,{id:"u"+Date.now(),t,d:null,done:false}]);UX.undo(`انضاف «${t}»`,()=>savePrep(old));setTimeout(()=>$("prep-in")?.focus(),50)});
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

/* ===== التنقل (الصفحات من الكِت: UX.setPage) ===== */
const PAGES=["home","plan","today","memories"];
function setHead(t,sub){$("pg-t").textContent=t;$("pg-s").textContent=sub||"";document.title=t==="رحلاتنا"||!t?"رحلاتنا":t+" · رحلاتنا"}
function render(){
  $("fab").hidden=!S.canWrite;$("addBtn").hidden=!S.canWrite;
  const ph=phase(),R=document.documentElement;R.dataset.phase=ph;
  if(ph==="trip"){const P=pal(tripDays()[tripIndex()-1]?.city);R.style.setProperty("--nl",`linear-gradient(160deg,${P.nl.replace(","," 0%,")} 100%)`);R.style.setProperty("--nd",`linear-gradient(160deg,${P.nd.replace(","," 0%,")} 100%)`)}
  else{R.style.removeProperty("--nl");R.style.removeProperty("--nd")}
  ({home:renderHome,plan:renderPlan,today:renderToday,memories:renderMemories})[S.view]();
  if(SET)SET.draw();
  UX.fitLater();
}
function go(v){if(v==="settings"){openSettings();return}if(!PAGES.includes(v))v="home";if(UX.PAGE===v&&S.view===v){scrollTo(0,0);render();return}UX.setPage(v)}
UX.onPage=pg=>{S.view=pg;if(location.hash!=="#"+pg)history.replaceState(null,"","#"+pg);render()};
const fromHash=()=>{const h=location.hash.slice(1);return VIEWS.includes(h)?h:"home"};
addEventListener("hashchange",()=>go(fromHash()));

document.addEventListener("click",e=>{
  if(e.target.closest("#over"))return;
  const dn=e.target.closest("[data-done]");if(dn){toggleDone(dn.dataset.done);return}
  const dv=e.target.closest("[data-drv]");if(dv){const p=S.places.find(x=>x.id===dv.dataset.drv);if(p)showDriver(p);return}
  const op=e.target.closest("[data-open]");if(op){openSheet(op.dataset.open);return}
  const g=e.target.closest("[data-go]");if(g){if(g.dataset.city)S.city=g.dataset.city;closeAll();go(g.dataset.go);return}
  if(e.target.closest("[data-add]")){openEd(null);return}
  const c=e.target.closest("[data-id]");if(c&&!e.target.closest("a")){openEd(c.dataset.id)}
});
function toggleDone(id){const p=S.places.find(x=>x.id===id);if(!p||!S.canWrite)return;p.done=!p.done;navigator.vibrate?.(8);render();
  const ref=doc(db,"trips",TRIP,"places",id),was=!p.done;
  saved(setDoc(ref,{done:p.done},{merge:true}));UX.undo(p.done?`تم ✓ «${p.name}»`:`رجع «${p.name}» للخطة`,()=>{p.done=was;render();saved(setDoc(ref,{done:was},{merge:true}))})}

/* ===== الأوراق: UX.sheet من الكِت (من تحت بالجوال وتنسحب لتحت، نافذة بالنص بالماك، Esc يقفل) ===== */
const OPEN={};
function openSheet(id){if(OPEN[id])return;const el=document.querySelector(`[data-sh="${id}"]`);if(!el)return;
  if(id==="prep")renderPrep();if(id==="tripsheet")openTrip(false);if(id==="tripsl")renderTrips();if(id==="daysheet")openDay();
  OPEN[id]=UX.sheet(el.querySelector(".shtl")?.textContent||"",el,()=>{$("store").append(el);delete OPEN[id];if(id==="sheet")S.edit=null})}
function closeSheet(id){if(OPEN[id])OPEN[id]()}
function closeAll(){Object.keys(OPEN).forEach(closeSheet);if(SET)SET.close()}

/* ===== ورقة المكان ===== */
// المدينة شبكة 3، والأهمية تبويب مقسّم، والنوع شبكة 4 بأيقونة فوق الاسم
function renderCity(){const L=stops().map(c=>[c.id,c.name]);if(S.fc&&!stopOf(S.fc))L.push([S.fc,"بدون محطة"]);
  $("f-city").innerHTML=L.map(([k,v])=>`<button type="button" class="chip${S.fc===k?" on":""}" data-c="${esc(k)}">${esc(v)}</button>`).join("")}
$("f-city").addEventListener("click",e=>{const b=e.target.closest("[data-c]");if(!b)return;S.fc=b.dataset.c;renderCity()});
function renderPri(){seg($("f-pri"),[["must","ما نفوّته"],["maybe","إذا تيسّر"]],S.fp,k=>S.fp=k,renderPri)}
function moreSum(){const n=$("f-links").value.split(/\s+/).filter(Boolean).length,parts=[];if($("f-tr").value.trim())parts.push("للسوّاق");if(n)parts.push(n===1?"رابط":n===2?"رابطين":`${num(n)} روابط`);if($("f-note").value.trim())parts.push("ملاحظة");$("f-more-s").textContent=parts.join(" · ")}
function setMore(open){$("f-moreb").hidden=!open;$("f-more").setAttribute("aria-expanded",open);moreSum()}
$("f-more").onclick=()=>setMore($("f-moreb").hidden);
function dayOpts(){$("f-day").innerHTML=`<option value="0">بدون يوم</option>`+tripDays().map((x,i)=>{const dt=dayDate(i+1,{day:"numeric",month:"short"});return `<option value="${i+1}">يوم ${num(i+1)}${dt?" · "+dt:""}${x.city?" · "+cname(x.city):""}</option>`}).join("")}
function renderTypes(){$("f-type").innerHTML=TYPES.map(([k,v])=>`<button type="button" class="chip${S.type===k?" on":""}" data-t="${k}" aria-pressed="${S.type===k}">${svg(k)}<span>${v}</span></button>`).join("")}
$("f-type").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;S.type=b.dataset.t;renderTypes()});
function renderPhotos(){
  $("f-photos").innerHTML=S.photos.map((id,i)=>`<div class="phx"><img alt="" data-ph="${esc(id)}"><button type="button" data-rm="${i}" aria-label="إزالة الصورة">×</button></div>`).join("")
   +`<label class="addph" for="f-file">＋ صورة</label>`;
  fillPhotos($("f-photos"))}
$("f-photos").addEventListener("click",e=>{const b=e.target.closest("[data-rm]");if(!b)return;S.photos.splice(+b.dataset.rm,1);renderPhotos()});

// لصق رابط خرائط: نطلّع الاسم منه إذا الرابط فيه الاسم
function nameFromUrl(u){try{const x=new URL(u);
  const m=x.pathname.match(/\/maps\/place\/([^/]+)/);if(m)return decodeURIComponent(m[1].replace(/\+/g," "));
  if(/maps\.apple\.com/.test(x.hostname))return x.searchParams.get("q")||x.searchParams.get("name")||"";
  const q=x.searchParams.get("q")||x.searchParams.get("query");if(q&&!/^-?\d/.test(q))return q}catch(e){}return ""}
function takeLink(u){const ls=$("f-links").value.split(/\s+/).filter(Boolean);if(!ls.includes(u))ls.push(u);$("f-links").value=ls.join("\n");
  const n=nameFromUrl(u);if(n){if(!$("f-name").value.trim()||/^https?:/.test($("f-name").value))$("f-name").value=n;if(!$("f-tr").value.trim())$("f-tr").value=n;$("ed-err").textContent="";$("ph-msg").textContent="أخذنا الاسم من الرابط ✓";moreSum()}
  else{if(/^https?:/.test($("f-name").value))$("f-name").value="";$("ph-msg").textContent="انحفظ الرابط. هذا النوع ما فيه الاسم، اكتبيه فوق";$("f-name").focus()}}
$("f-name").addEventListener("input",()=>{$("ed-err").textContent="";const v=$("f-name").value.trim();if(/^https?:\/\/\S+$/.test(v))takeLink(v)});
$("f-links").addEventListener("paste",()=>setTimeout(()=>{const u=$("f-links").value.split(/\s+/).filter(x=>/^https?:/.test(x)).pop();if(u&&!$("f-name").value.trim())takeLink(u)}));

// mk.day: من صفحة «اليوم» المكان الجديد ينحط في اليوم المفتوح ومدينته
function openEd(id,mk={}){
  if(!S.canWrite)return;
  const p=id?S.places.find(x=>x.id===id):null,dd=!p&&mk.day?mk.day:0;
  S.edit=p?p.id:null;S.photos=p?[...(p.photos||[])]:[];S.type=p?ptype(p):"sight";
  $("ed-title").textContent=p?"تعديل المكان":"مكان جديد";
  $("f-name").value=p?.name||"";$("f-tr").value=p?.tr||"";
  S.fc=p?.city||(dd&&tripDays()[dd-1]?.city)||(stopOf(S.city)?S.city:stops()[0]?.id)||"";S.fp=p?.pri||"must";renderCity();renderPri();
  dayOpts();$("f-links").value=(p?.links||[]).join("\n");$("f-note").value=p?.note||"";
  $("f-day").value=String(p?.day||dd||0);$("f-time").value=p?.time||"";
  $("ed-del").hidden=!p;$("ed-err").textContent="";$("ph-msg").textContent="";
  renderTypes();renderPhotos();setMore(!!(p&&(p.tr||p.note||p.links?.length)));openSheet("sheet");
  if(!p&&innerWidth>=760)setTimeout(()=>$("f-name").focus(),60);
}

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
  for(const f of files){try{const d=await shrink(f);const ref=doc(collection(db,"trips",TRIP,"photos"));PH.set(ref.id,Promise.resolve(d));S.photos.push(ref.id);ok++;renderPhotos();
      saved(setDoc(ref,{data:d,by:auth.currentUser.uid,created:serverTimestamp()}),"تعذّر رفع صورة")}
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
  if(!S.fc){$("ed-err").textContent="اختاري المدينة أولًا";return}
  const old=S.edit?S.places.find(x=>x.id===S.edit):null,day=+$("f-day").value,time=$("f-time").value;
  const reorder=!old||old.day!==day||(old.time||"")!==time;
  const data={name,type:S.type,tr:$("f-tr").value.trim(),city:S.fc,pri:S.fp,links:$("f-links").value.split(/\s+/).map(s=>s.trim()).filter(Boolean),
    note:$("f-note").value.trim(),day,time,photos:S.photos,done:old?.done||false,
    order:reorder?orderFor(day,time,old?.id,old?.order):old.order,created:old?.created||Date.now()};
  // بدون نت: الكتابة تنحفظ في الجهاز وتتزامن لحالها لما يرجع النت، فما ننتظر تأكيد السيرفر
  try{const ref=S.edit?doc(db,"trips",TRIP,"places",S.edit):doc(collection(db,"trips",TRIP,"places"));const p=setDoc(ref,data);S.city=data.city;closeSheet("sheet");navigator.vibrate?.(10);
    let prev=null;if(old){const {id:_,...o}=old;prev=o}
    UX.undo(old?`انحفظ «${name}» ✓`:`انضاف «${name}» ✓`,()=>prev?setDoc(ref,prev):deleteDoc(ref));await p}
  catch(err){toast(err?.code==="permission-denied"?"ليس لديك صلاحية التعديل":"تعذّر الحفظ، حاولي مرة أخرى")}
});
// الحذف مباشر مع «تراجع» 5 ثواني
$("ed-del").onclick=()=>{
  const id=S.edit,p=S.places.find(x=>x.id===id);if(!p)return;const {id:_,...data}=p;closeSheet("sheet");
  const ref=doc(db,"trips",TRIP,"places",id);saved(deleteDoc(ref),"تعذّر الحذف");UX.undo(`انحذف «${p.name}»`,()=>saved(setDoc(ref,data),"تعذّر التراجع"))};


/* ===== رسائل قصيرة: «تراجع» والرسائل من الكِت ===== */
const toast=t=>UX.toast(t);

/* ===== الإعدادات: ورقة بقوائم مجمّعة مثل إعدادات الآيفون ===== */
const SIC={edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',trips:'<path d="M3 7h18v13H3z"/><path d="M8 7V4h8v3"/>',prep:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  demo:'<path d="M8 5.5v13l10.5-6.5z"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'};
const sgi=(k,bg)=>`<span class="sgi" style="background:${bg}"><svg viewBox="0 0 24 24">${SIC[k]}</svg></span>`;
let SET=null;
function openSettings(){if(SET)return;const c=document.createElement("div");
  c.innerHTML=`<div class="sgh">الرحلة</div><div class="sgl">
    <button type="button" class="si" data-open="tripsheet">${sgi("edit","var(--acc)")}<span class="sgt">تعديل الرحلة</span><span class="v" id="s-trip"></span><span class="sgc">‹</span></button>
    <button type="button" class="si" data-open="tripsl">${sgi("trips","var(--i-orange)")}<span class="sgt">رحلاتنا</span><span class="v" id="s-trips"></span><span class="sgc">‹</span></button>
    <button type="button" class="si" data-open="prep">${sgi("prep","var(--ok)")}<span class="sgt">قائمة التجهيز</span><span class="v" id="s-prep"></span><span class="sgc">‹</span></button></div>
    <div class="sgh">المظهر</div><div class="sgl"><div class="frm" id="s-theme"></div></div>
    <div class="sgh">التجربة</div><div class="sgl"><label class="si">${sgi("demo","var(--demo)")}<span class="ck">وضع العرض (بيانات وهمية)<input type="checkbox" id="s-demo"${UX.isDemo()?" checked":""}></span></label></div>
    <div class="m" style="padding:6px 16px 0">جرّبوا أي شي على رحلة وهمية، ورحلتكم ما تتغيّر.</div>
    <div class="sgh">الحساب</div><div class="sgl"><div class="si">${sgi("mail","var(--i-gray)")}<span class="sgt">الإيميل</span><span class="v" dir="ltr">${esc(S.email||"")}</span></div>
    <button type="button" class="si red" id="s-out">تسجيل الخروج</button></div>`;
  UX.themePicker(c.querySelector("#s-theme"));
  c.querySelector("#s-demo").onchange=e=>UX.setDemo(e.target.checked);
  c.querySelector("#s-out").onclick=()=>signOut(auth);
  const close=UX.sheet("الإعدادات",c,()=>{SET=null;if(location.hash==="#settings")history.replaceState(null,"","#"+S.view)});
  c.closest(".shc")?.classList.add("full");
  SET={close,draw(){c.querySelector("#s-trip").textContent=tripName();c.querySelector("#s-trips").textContent=S.trips.length?num(S.trips.length):"";
    const P=prepList();c.querySelector("#s-prep").textContent=`${num(P.filter(x=>x.done).length)}/${num(P.length)}`}};SET.draw()}

/* ===== الرحلات: تعديل، رحلة جديدة، التنقل بينها ===== */
const nightsTxt=n=>n===1?"ليلة":n===2?"ليلتين":n<=10?`${num(n)} ليالي`:`${num(n)} ليلة`;
const daysW=n=>n>=2&&n<=10?"أيام":"يوم";
// الأيام تنبني من المحطات: كل ليلة يوم، وآخر يوم للعودة.
// لو زادت ليلة أو انحذفت محطة: كل يوم قديم يمشي مع مدينته (الأول مع الأول، ويوم العودة مع يوم العودة) ومعه عنوانه وأماكنه
// map: رقم اليوم القديم -> رقمه الجديد، و0 يعني اليوم راح
function moveDays(st,old=[]){const out=[],map={},used=new Set();st.forEach(c=>{for(let i=0;i<c.nights;i++)out.push(c.id)});if(st.length)out.push(st[st.length-1].id);
  const days=out.map(city=>({city})),put=(o,n)=>{map[o+1]=n+1;used.add(n);days[n]={...old[o],city:days[n].city}};
  const L=old.length-1,N=out.length-1;if(L>=0&&old[L].city&&old[L].city===out[N])put(L,N);
  old.forEach((o,i)=>{if(map[i+1])return;const n=o.city?out.findIndex((c,j)=>c===o.city&&!used.has(j)):i<=N&&!used.has(i)?i:-1;if(n>=0)put(i,n);else map[i+1]=0});
  return {days,map}}
const buildDays=st=>moveDays(st).days;
let TF=null;
function openTrip(isNew){const T=isNew?{}:S.trip;
  TF={isNew,name:isNew?"":tripName(),date:T.date||"",from:isNew?"الدمام":(T.from??"الدمام"),stops:isNew?[{id:"c"+Date.now(),name:"",nights:2,c:0}]:stops().map(c=>({...c}))};
  $("tf-title").textContent=isNew?"رحلة جديدة":"تعديل الرحلة";$("tf-name").value=TF.name;$("tf-date").value=TF.date;$("tf-from").value=TF.from;$("tf-err").textContent="";renderTF()}
function renderTF(){
  $("tf-stops").innerHTML=TF.stops.map((c,i)=>`<div class="stp" data-i="${i}"><span class="hd2" aria-label="اسحب للترتيب">${svg("grip")}</span><i class="sw2" style="background:${PAL[(c.c??i)%PAL.length].c}"></i>
    <input class="stn" data-i="${i}" value="${esc(c.name)}" placeholder="اسم المدينة" aria-label="المدينة ${i+1}" autocomplete="off">
    <span class="stepper"><button type="button" class="dsb" data-n="-1" data-i="${i}" aria-label="أقل">−</button><b>${nightsTxt(c.nights)}</b><button type="button" class="dsb" data-n="1" data-i="${i}" aria-label="أكثر">+</button></span>
    <button type="button" class="xs" data-rs="${i}" aria-label="حذف المحطة"${TF.stops.length<2?" disabled":""}>×</button></div>`).join("");
  const n=TF.stops.reduce((a,c)=>a+c.nights,0),days=n+1;let sum=`${num(days)} ${daysW(days)} · ${nightsTxt(n)}`;
  const d=$("tf-date").value;if(d){const [y,m,dd]=d.split("-").map(Number),e=new Date(y,m-1,dd+days-1);sum+=` · يرجعون ${e.toLocaleDateString(AR,{weekday:"long",day:"numeric",month:"long"})}`}
  $("tf-sum").textContent=sum}
$("tf-stops").addEventListener("input",e=>{const t=e.target.closest(".stn");if(t){TF.stops[+t.dataset.i].name=t.value;TF.stops[+t.dataset.i].lat=null}});
$("tf-stops").addEventListener("click",e=>{const b=e.target.closest("[data-n]"),r=e.target.closest("[data-rs]");
  if(b){const c=TF.stops[+b.dataset.i];c.nights=Math.min(30,Math.max(1,c.nights+ +b.dataset.n));renderTF()}
  else if(r&&TF.stops.length>1){TF.stops.splice(+r.dataset.rs,1);renderTF()}});
$("tf-add").onclick=()=>{const used=TF.stops.map(c=>c.c??0);let c=0;while(used.includes(c)&&c<PAL.length)c++;TF.stops.push({id:"c"+Date.now(),name:"",nights:2,c:c%PAL.length});renderTF();setTimeout(()=>[...document.querySelectorAll(".stn")].pop()?.focus(),30)};
$("tf-date").addEventListener("change",renderTF);
// ترتيب المحطات بالسحب
let sd=null;
$("tf-stops").addEventListener("pointerdown",e=>{const h=e.target.closest(".hd2");if(!h)return;e.preventDefault();const rows=[...$("tf-stops").children],row=h.closest(".stp"),idx=rows.indexOf(row);
  sd={row,rows,idx,to:idx,y0:e.clientY,mids:rows.map(r=>{const b=r.getBoundingClientRect();return b.top+b.height/2}),hgt:row.getBoundingClientRect().height,id:e.pointerId};row.classList.add("dragging");h.setPointerCapture(e.pointerId)});
$("tf-stops").addEventListener("pointermove",e=>{if(!sd||e.pointerId!==sd.id)return;const dy=e.clientY-sd.y0;sd.row.style.transform=`translateY(${dy}px)`;const c=sd.mids[sd.idx]+dy;let to=sd.idx;
  sd.mids.forEach((m,j)=>{if(j<sd.idx&&c<m)to=Math.min(to,j);if(j>sd.idx&&c>m)to=Math.max(to,j)});sd.to=to;
  sd.rows.forEach((r,j)=>{if(r!==sd.row)r.style.transform=j>sd.idx&&j<=to?`translateY(${-sd.hgt}px)`:j<sd.idx&&j>=to?`translateY(${sd.hgt}px)`:""})});
const sdEnd=e=>{if(!sd||e.pointerId!==sd.id)return;const d=sd;sd=null;if(d.to!==d.idx)TF.stops.splice(d.to,0,TF.stops.splice(d.idx,1)[0]);renderTF()};
$("tf-stops").addEventListener("pointerup",sdEnd);$("tf-stops").addEventListener("pointercancel",sdEnd);
// إحداثيات المدينة للطقس (نفس مصدر الطقس المجاني)
async function geo(name){const tries=[name,name.replace(/^ال/,""),name.split(" ")[0]];
  for(const q of [...new Set(tries)]){try{const ctl=new AbortController();setTimeout(()=>ctl.abort(),4000);
    const r=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=ar&format=json`,{signal:ctl.signal});const j=await r.json();
    if(j.results?.[0])return {lat:j.results[0].latitude,lon:j.results[0].longitude,en:j.results[0].name}}catch(e){}}return {}}
$("tf").addEventListener("submit",async e=>{e.preventDefault();
  const name=$("tf-name").value.trim(),date=$("tf-date").value,from=$("tf-from").value.trim(),st=TF.stops.map(c=>({...c,name:c.name.trim()}));
  if(!name){$("tf-err").textContent="اكتبوا اسم الرحلة";$("tf-name").focus();return}
  if(st.some(c=>!c.name)){$("tf-err").textContent="اكتبوا اسم كل مدينة، أو احذفوا المحطة الفاضية";return}
  if(!S.canWrite)return;$("tf-save").textContent="جاري الحفظ…";$("tf-save").disabled=true;
  for(const c of st){const k=Object.entries(KNOWN).find(([id,v])=>v.name===c.name);if(k){Object.assign(c,{lat:k[1].lat,lon:k[1].lon,en:k[1].en})}else if(c.lat==null){Object.assign(c,await geo(c.name))}
    for(const f of ["lat","lon","en"])if(c[f]==null)delete c[f]}
  const mv=moveDays(st,TF.isNew?[]:tripDays()),data={name,date,from,stops:st,days:mv.days};
  try{if(TF.isNew){const ref=doc(collection(db,"trips")),was=TRIP;saved(setDoc(ref,{...data,created:Date.now()}));closeAll();switchTrip(ref.id);go("home");
      UX.undo(`انضافت «${name}»`,()=>{switchTrip(was);go("home");saved(deleteDoc(ref),"تعذّر التراجع")})}
    else{const T=S.trip,prev={name:T.name??null,date:T.date??null,from:T.from??null,stops:T.stops??null,days:T.days??null},ref=doc(db,"trips",TRIP);
      const pl=id=>doc(db,"trips",TRIP,"places",id),moved=S.places.filter(p=>p.day&&(mv.map[p.day]??0)!==p.day).map(p=>[pl(p.id),p.day,mv.map[p.day]??0]);
      const put=(d,k)=>{const b=writeBatch(db);b.set(ref,d,{merge:true});moved.forEach(m=>b.set(m[0],{day:m[k]},{merge:true}));return b.commit()};
      saved(put(data,2));closeSheet("tripsheet");wxOnce=false;UX.undo("انحفظت الرحلة ✓",()=>{wxOnce=false;saved(put(prev,1),"تعذّر التراجع")})}}
  catch(err){$("tf-err").textContent="تعذّر الحفظ، حاولوا مرة ثانية"}
  finally{$("tf-save").textContent="حفظ";$("tf-save").disabled=false}});
function renderTrips(){const L=[...S.trips].sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  $("tl-list").innerHTML=L.map(t=>{const nm=t.name||(t.id==="main"?"المدينة المنورة وإسطنبول":"رحلة");const dt=t.date?new Date(t.date+"T00:00").toLocaleDateString(AR,{day:"numeric",month:"long",year:"numeric"}):"بدون تاريخ";
    const st=Array.isArray(t.stops)?t.stops:[],n=st.reduce((a,c)=>a+(c.nights||0),0),days=Array.isArray(t.days)&&t.days.length?t.days.length:st.length?n+1:0;
    return `<button type="button" class="tile${t.id===TRIP?" cur":""}" data-trip="${esc(t.id)}"><div class="tn"><span>${t.id===TRIP?"✓ ":""}${esc(nm)}</span></div><div class="tk">${esc(dt)}</div><div class="tv">${days?num(days):"—"}<small>${days?daysW(days):""}</small></div><i class="tstrip" style="background:${PAL[(st[0]?.c??0)%PAL.length].c}"></i></button>`}).join("")}
$("tl-list").addEventListener("click",e=>{const b=e.target.closest("[data-trip]");if(!b)return;if(b.dataset.trip!==TRIP){const was=TRIP,id=b.dataset.trip;closeAll();switchTrip(id);go("home");UX.undo("انتقلتوا لرحلة ثانية",()=>{switchTrip(was);go("home")})}else closeSheet("tripsl")});
$("tl-new").onclick=()=>{openSheet("tripsheet");openTrip(true);$("tf-title").textContent="رحلة جديدة";document.querySelectorAll(".sheet .shh").forEach(h=>{if(h.nextElementSibling===$("tf"))h.textContent="رحلة جديدة"})};
// تعديل عنوان اليوم ووسيلة التنقل
function openDay(){const x=tripDays()[S.day-1]||{};$("dy-title").textContent=`يوم ${num(S.day)}${dayDate(S.day,{day:"numeric",month:"long"})?" · "+dayDate(S.day,{weekday:"long",day:"numeric",month:"long"}):""}`;
  $("dy-t").value=x.title||"";$("dy-m").value=x.move||"";$("dy-n").value=x.note||""}
$("dy").addEventListener("submit",e=>{e.preventDefault();if(!S.canWrite)return;const D=tripDays().map(x=>({...x})),n=S.day,i=n-1;if(!D[i])return;
  D[i].title=$("dy-t").value.trim();D[i].move=$("dy-m").value.trim();D[i].note=$("dy-n").value.trim();
  const upd={days:D};if(!Array.isArray(S.trip.stops)||!S.trip.stops.length)upd.stops=stops().map(c=>({...c}));
  const prevD=S.trip.days??null,ref=doc(db,"trips",TRIP);
  S.trip.days=D;closeSheet("daysheet");render();saved(setDoc(ref,upd,{merge:true}));UX.undo(`انحفظ يوم ${num(n)} ✓`,()=>saved(setDoc(ref,{days:prevD},{merge:true}),"تعذّر التراجع"))});

/* ===== الكِت: الصفحات، الأزرار، الاختصارات، السحب ===== */
$("fab").onclick=$("addBtn").onclick=()=>openEd(null,S.view==="today"?{day:S.day}:{});
$("setBtn").onclick=()=>openSettings();
$("demoBtn").onclick=()=>UX.setDemo(!UX.isDemo());$("demoBtn").classList.toggle("demo-on",UX.isDemo());
UX.keys.KeyN=()=>openEd(null,S.view==="today"?{day:S.day}:{});
// «اليوم»: الأسهم والسحب تقلب الأيام. بالعربي اللي بعده على اليسار
function stepDay(dir){if(S.view!=="today")return;const n=S.day+dir;if(n<1||n>tripDays().length)return;S.day=n;render();
  const b=$("t-body");b.classList.remove("swl","swr");void b.offsetWidth;b.classList.add(dir>0?"swl":"swr")}
UX.keys.ArrowLeft=()=>stepDay(1);UX.keys.ArrowRight=()=>stepDay(-1);
let tsw=null;
document.addEventListener("touchstart",e=>{tsw=null;if(S.view!=="today"||e.touches.length!==1||e.target.closest(".hd,input,textarea,select,.days,.sheet,.tabs,.hdr,#over,.undo"))return;const p=e.touches[0];tsw={x:p.clientX,y:p.clientY,t:Date.now()}},{passive:true});
document.addEventListener("touchend",e=>{if(!tsw||drag)return;const s=tsw;tsw=null;const p=e.changedTouches[0],dx=p.clientX-s.x,dy=p.clientY-s.y;
  if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.6||Date.now()-s.t>700)return;stepDay(dx>0?1:-1)},{passive:true});
addEventListener("resize",()=>{if(S.view==="home")renderHomePrep()});

const first=fromHash();S.view=first==="settings"?"home":first;
UX.init({page:S.view});
if(first==="settings")openSettings();

/* ===== الدخول والبيانات ===== */
const gate=(text,btn,msg="")=>{$("gate").hidden=!text;$("g-text").textContent=text||"";$("g-in").hidden=!btn;$("g-msg").textContent=msg};
$("g-in").onclick=async()=>{if(!navigator.onLine){gate("رحلاتنا الخاصة",true,"الدخول يحتاج نت");return}gate("رحلاتنا الخاصة",true,"");try{await signInWithPopup(auth,new GoogleAuthProvider())}
  catch(e){if(/popup-blocked|operation-not-supported/.test(e.code||""))return signInWithRedirect(auth,new GoogleAuthProvider());if(/popup-closed|cancelled-popup/.test(e.code||""))return;gate("رحلاتنا الخاصة",true,"تعذّر الدخول، حاولي مرة أخرى")}};
getRedirectResult(auth).catch(()=>{});

let unsubs=[];
async function checkAccess(){
  // نتأكد من الصلاحية قبل الاشتراك؛ بدون نت نكمل من الذاكرة المحلية
  try{await getDocFromServer(doc(db,"trips","main"))}
  catch(e){if(e?.code==="permission-denied")throw e}
}
function denied(){unsubs.forEach(u=>u());unsubs=[];tripUnsubs.forEach(u=>u());tripUnsubs=[];S.canWrite=false;
  gate("هذا الحساب ما عنده صلاحية على رحلاتنا",false,(auth.currentUser?.email||""));
  const b=document.createElement("button");b.textContent="الدخول بحساب ثاني";b.onclick=()=>signOut(auth);$("g-msg").append(document.createElement("br"),b)}

let got={trip:false,places:false},wxOnce=false,tripUnsubs=[];
function subTrip(){tripUnsubs.forEach(f=>f());tripUnsubs=[];S.ready=false;got={trip:false,places:false};wxOnce=false;S.places=[];S.trip={};
  tripUnsubs.push(onSnapshot(doc(db,"trips",TRIP),s=>{if(!s.exists()&&TRIP!=="main"){switchTrip("main");return}S.trip=s.exists()?{...s.data()}:{};got.trip=true;if(!stopOf(S.city))S.city=stops()[0]?.id||"";ready();render()},e=>e.code==="permission-denied"&&denied()));
  tripUnsubs.push(onSnapshot(collection(db,"trips",TRIP,"places"),snap=>{S.places=snap.docs.map(d=>({id:d.id,...d.data()}));got.places=true;ready();if(!drag)render()},e=>e.code==="permission-denied"&&denied()))}
function switchTrip(id){TRIP=id;localStorage.setItem(TK,id);S.day=1;S.city="";PH.clear();subTrip();render()}
const ready=()=>{if(got.trip&&got.places&&!S.ready){S.ready=true}if(S.ready&&!wxOnce&&S.trip.date){wxOnce=true;loadWeather()}};
onAuthStateChanged(auth,async u=>{
  unsubs.forEach(f=>f());unsubs=[];tripUnsubs.forEach(f=>f());tripUnsubs=[];S.ready=false;got={trip:false,places:false};
  if(!u){S.canWrite=false;gate("رحلاتنا الخاصة",true);return}
  gate("");render();
  S.email=u.email||"";
  try{await checkAccess()}catch(e){return denied()}
  S.canWrite=true;
  subTrip();
  unsubs.push(onSnapshot(collection(db,"trips"),snap=>{S.trips=snap.docs.map(d=>({id:d.id,...d.data()}));if(OPEN.tripsl)renderTrips();if(SET)SET.draw()},()=>{}));
  UX.netStatus();
});

// الـ Service Worker ومنع الزوم من الكِت (UX.init)

// التطبيق يبقى مفتوح بالخلفية أيام: لو تغيّر اليوم نرسم من جديد عشان العدّاد و«الحين» والطقس يكونون لليوم الصحيح
let today0=localDate(new Date());
document.addEventListener("visibilitychange",()=>{const t=localDate(new Date());if(document.hidden||t===today0||!S.ready||drag)return;today0=t;loadWeather();render()});
