import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,collection,onSnapshot,getDoc,getDocFromServer,setDoc,deleteDoc,writeBatch,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";

// رحلة واحدة مشتركة بين عبدالله وزوجته: trips/main (+ places، photos). الصلاحية في قواعد Firestore بالإيميل
const TRIP="main";
const app=initializeApp(firebaseConfig);
const auth=getAuth(app);
const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
const CITIES=[{id:"madinah",name:"المدينة المنورة"},{id:"istanbul",name:"إسطنبول"}];
const MAXDAY=10;
const $=i=>document.getElementById(i);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cname=id=>CITIES.find(c=>c.id===id)?.name||"";
const S={view:"home",city:"madinah",pri:"all",day:1,places:[],trip:{},ready:false,canWrite:false,edit:null,photos:[]};

function localDate(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function daysLeft(iso){if(!iso)return null;const [y,m,d]=iso.split("-").map(Number);const t=new Date(y,m-1,d);const n=new Date();const today=new Date(n.getFullYear(),n.getMonth(),n.getDate());return Math.round((t-today)/864e5)}

function renderHome(){
  $("h-today").textContent=new Date().toLocaleDateString("ar-SA-u-ca-gregory-nu-latn",{weekday:"long",day:"numeric",month:"long"});
  const dl=daysLeft(S.trip.date);
  if(document.activeElement!==$("f-date"))$("f-date").value=S.trip.date||"";
  if(dl===null){$("h-days").textContent="—";$("h-label").textContent="حدد تاريخ السفر"}
  else if(dl>1){$("h-days").textContent=dl.toLocaleString("en-US");$("h-label").textContent="يوم على الرحلة"}
  else if(dl===1){$("h-days").textContent="بكرة";$("h-label").textContent="جهّزوا الشنط"}
  else if(dl===0){$("h-days").textContent="اليوم";$("h-label").textContent="رحلة سعيدة"}
  else{$("h-days").textContent="✓";$("h-label").textContent="الرحلة بدأت أو انتهت"}
  $("h-range").textContent=S.trip.date?`${dayDate(1,{day:"numeric"})}–${dayDate(tripDays().length,{day:"numeric",month:"long"})}`:"";
  renderCal();
  for(const c of CITIES){const ps=S.places.filter(p=>p.city===c.id);const m=ps.filter(p=>p.pri==="must").length;
    $("c-"+c.id).textContent=ps.length?`${ps.length.toLocaleString("en-US")} أماكن · ${m.toLocaleString("en-US")} ما نفوّته`:"لا أماكن بعد"}
}

function segCity(el,key){el.innerHTML=CITIES.map(c=>`<button data-c="${c.id}" aria-pressed="${S.city===c.id}">${c.name}</button>`).join("");
  el.onclick=e=>{const b=e.target.closest("button");if(!b)return;S.city=b.dataset.c;render()}}

const PH=new Map();
function loadPhoto(id){if(!PH.has(id))PH.set(id,getDoc(doc(db,"trips",TRIP,"photos",id)).then(s=>s.exists()?s.data().data:"").catch(()=>{PH.delete(id);return ""}));return PH.get(id)}
function fillPhotos(root){root.querySelectorAll("img[data-ph]").forEach(im=>{const id=im.dataset.ph;loadPhoto(id).then(u=>{if(u&&/^data:image\//.test(u)&&im.dataset.ph===id)im.src=u})})}

function renderPlan(){
  segCity($("p-city"));
  const P=[["all","الكل"],["must","ما نفوّته"],["maybe","إذا تيسّر"]];
  $("p-pri").innerHTML=P.map(([k,v])=>`<button data-k="${k}" aria-pressed="${S.pri===k}">${v}</button>`).join("");
  $("p-pri").onclick=e=>{const b=e.target.closest("button");if(!b)return;S.pri=b.dataset.k;render()};
  let ps=S.places.filter(p=>p.city===S.city&&(S.pri==="all"||p.pri===S.pri));
  ps.sort((a,b)=>(a.day||99)-(b.day||99)||ord(a,b)||(a.pri===b.pri?0:a.pri==="must"?-1:1));
  $("p-empty").hidden=ps.length>0;
  $("p-grid").innerHTML=ps.map(p=>{
    const cov=p.photos?.length?`<img class="cover" alt="" data-ph="${esc(p.photos[0])}">`:`<div class="cover">${esc((p.name||"؟").trim().charAt(0))}</div>`;
    const tags=[`<span class="tag ${p.pri==="must"?"must":""}">${p.pri==="must"?"ما نفوّته":"إذا تيسّر"}</span>`];
    if(p.day)tags.push(`<span class="tag">يوم ${Number(p.day).toLocaleString("en-US")}</span>`);
    if(p.links?.length)tags.push(`<span class="tag">${p.links.length.toLocaleString("en-US")} رابط</span>`);
    return `<button class="card" data-id="${esc(p.id)}">${cov}<div class="b"><h3>${esc(p.name)}</h3><div class="tags">${tags.join("")}</div></div></button>`}).join("");
  fillPhotos($("p-grid"));
}

function tripDays(){return Array.isArray(S.trip.days)&&S.trip.days.length?S.trip.days:Array.from({length:MAXDAY},()=>({}))}
function dayDate(n,opt){if(!S.trip.date)return "";const [y,m,d]=S.trip.date.split("-").map(Number);return new Date(y,m-1,d+n-1).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn",opt)}
const ord=(a,b)=>{const ta=a.time||"99",tb=b.time||"99";return ta<tb?-1:ta>tb?1:(a.order||0)-(b.order||0)};
function renderToday(){
  const D=tripDays();if(S.day>D.length)S.day=1;
  $("t-days").innerHTML=D.map((x,i)=>{const d=i+1;const dt=dayDate(d,{day:"numeric",month:"short"});
    return `<button data-d="${d}" aria-pressed="${S.day===d}">يوم<b>${d.toLocaleString("en-US")}</b><small>${esc(dt||cname(x.city)||"")}</small></button>`}).join("");
  $("t-days").onclick=e=>{const b=e.target.closest("button");if(!b)return;S.day=+b.dataset.d;render()};
  const x=D[S.day-1]||{};
  const ps=S.places.filter(p=>p.day===S.day).sort(ord);
  const un=S.places.filter(p=>!p.day&&p.pri==="must").length;
  const head=`<div class="dayh ${esc(x.city||"x")}"><small>${esc(dayDate(S.day,{weekday:"long",day:"numeric",month:"long"}))}${x.city?" · "+esc(cname(x.city)):""}</small><h2>${esc(x.title||"اليوم "+S.day.toLocaleString("en-US"))}</h2>${x.move?`<p>التنقل: ${esc(x.move)}</p>`:""}${x.note?`<p>${esc(x.note)}</p>`:""}</div>`;
  const row=p=>{const l=(p.links||[]).find(u=>/^https:\/\//i.test(u));
    return `<div class="row ${p.pri}"><span class="t">${esc(p.time||"—")}</span><button style="text-align:start;padding:0;min-height:0" data-id="${esc(p.id)}"><h3>${esc(p.name)}</h3>${p.note?`<p>${esc(p.note)}</p>`:""}</button>${l?`<a href="${esc(l)}" target="_blank" rel="noopener">افتح</a>`:"<span></span>"}</div>`};
  $("t-body").innerHTML=head+(ps.length?`<div class="list" style="margin-top:12px">${ps.map(row).join("")}</div>`:`<div class="empty">لا شيء في هذا اليوم بعد.<br>افتحي أي مكان من التخطيط واختاري له يوماً.</div>`)
    +(un?`<p class="sub2">${un.toLocaleString("en-US")} من «ما نفوّته» لم تُحدَّد لها أيام بعد.</p>`:"");
}

function render(){
  for(const v of["home","plan","today","settings"])$("v-"+v).hidden=S.view!==v;
  document.querySelectorAll(".tabs button").forEach(b=>{if(b.dataset.go===S.view)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
  $("fab").hidden=S.view!=="plan"||!S.canWrite;
  if(S.view==="home")renderHome();else if(S.view==="plan")renderPlan();else if(S.view==="today")renderToday();else renderSettings();
}

function go(v){S.view=v;if(location.hash!=="#"+v)history.replaceState(null,"","#"+v);$("scroller").scrollTo(0,0);render()}
const fromHash=()=>{const h=location.hash.slice(1);return["home","plan","today","settings"].includes(h)?h:"home"};
addEventListener("hashchange",()=>{S.view=fromHash();render()});

document.addEventListener("click",e=>{
  const g=e.target.closest("[data-go]");if(g){if(g.dataset.city)S.city=g.dataset.city;go(g.dataset.go);return}
  if(e.target.closest("[data-add]")){openEd(null);return}
  const c=e.target.closest("[data-id]");if(c&&!e.target.closest("a")){openEd(c.dataset.id)}
});

function dayOpts(){$("f-day").innerHTML=`<option value="0">بدون</option>`+tripDays().map((x,i)=>{const dt=dayDate(i+1,{day:"numeric",month:"short"});return `<option value="${i+1}">يوم ${(i+1).toLocaleString("en-US")}${dt?" · "+dt:""}${x.city?" · "+cname(x.city):""}</option>`}).join("")}

function linkView(){const ls=$("f-links").value.split(/\s+/).filter(u=>/^https:\/\//i.test(u));
  $("f-linkview").innerHTML=ls.map(u=>{let h=u;try{h=new URL(u).hostname.replace(/^www\./,"")}catch(e){}return `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(h)} ↗</a>`}).join("")}
$("f-links").addEventListener("input",linkView);

function renderPhotos(){
  $("f-photos").innerHTML=S.photos.map((id,i)=>`<div class="ph"><img alt="" data-ph="${esc(id)}"><button type="button" data-rm="${i}" aria-label="إزالة الصورة">×</button></div>`).join("")
   +`<label class="addph" for="f-file">+ صورة</label>`;
  fillPhotos($("f-photos"));
}
$("f-photos").addEventListener("click",e=>{const b=e.target.closest("[data-rm]");if(!b)return;S.photos.splice(+b.dataset.rm,1);renderPhotos()});

function openEd(id){
  if(!S.canWrite){return}
  const p=id?S.places.find(x=>x.id===id):null;
  S.edit=p?p.id:null;S.photos=p?[...(p.photos||[])]:[];
  $("ed-title").textContent=p?"تعديل المكان":"مكان جديد";
  $("f-name").value=p?.name||"";$("f-city").value=p?.city||S.city;$("f-pri").value=p?.pri||"must";
  dayOpts();$("f-links").value=(p?.links||[]).join("\n");$("f-note").value=p?.note||"";
  $("f-day").value=String(p?.day||0);$("f-time").value=p?.time||"";
  $("ed-del").hidden=!p;$("ed-err").textContent="";$("ph-msg").textContent="";
  linkView();renderPhotos();$("sheet").hidden=false;$("scroller").style.overflow="hidden";
  if(!p)setTimeout(()=>$("f-name").focus(),50);
}
function closeEd(){$("sheet").hidden=true;$("scroller").style.overflow="";S.edit=null}
$("ed-close").onclick=closeEd;
$("sheet").addEventListener("click",e=>{if(e.target===$("sheet"))closeEd()});
addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("sheet").hidden)closeEd()});
$("f-name").addEventListener("input",()=>$("ed-err").textContent="");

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
  $("ph-msg").textContent="جاري رفع الصور…";
  let ok=0;
  for(const f of files){try{const d=await shrink(f);const ref=doc(collection(db,"trips",TRIP,"photos"));await setDoc(ref,{data:d,by:auth.currentUser.uid,created:serverTimestamp()});PH.set(ref.id,Promise.resolve(d));S.photos.push(ref.id);ok++;renderPhotos()}
    catch(err){$("ph-msg").textContent=err?.message||"تعذّر رفع صورة. جربي صورة أخرى."}}
  if(ok===files.length)$("ph-msg").textContent="";
});

$("ed").addEventListener("submit",async e=>{
  e.preventDefault();
  const name=$("f-name").value.trim();if(!name){$("ed-err").textContent="اكتبي اسم المكان أولاً";$("f-name").focus();return}
  if(!S.canWrite){$("ed-err").textContent="الحفظ غير متاح الآن";return}
  const old=S.edit?S.places.find(x=>x.id===S.edit):null;
  const data={name,city:$("f-city").value,pri:$("f-pri").value,links:$("f-links").value.split(/\s+/).map(s=>s.trim()).filter(Boolean),
    note:$("f-note").value.trim(),day:+$("f-day").value,time:$("f-time").value,photos:S.photos,order:old?.order||Date.now(),created:old?.created||Date.now()};
  $("ed-save").textContent="جاري الحفظ…";
  // بدون نت: الكتابة تنحفظ في الجهاز وتتزامن لحالها لما يرجع النت، فما ننتظر تأكيد السيرفر
  try{const ref=S.edit?doc(db,"trips",TRIP,"places",S.edit):doc(collection(db,"trips",TRIP,"places"));const p=setDoc(ref,data);S.city=data.city;closeEd();await p}
  catch(err){toast(err?.code==="permission-denied"?"ليس لديك صلاحية التعديل":"تعذّر الحفظ، حاولي مرة أخرى")}
  finally{$("ed-save").textContent="حفظ"}
});

let delArm=false;
$("ed-del").onclick=async()=>{
  if(!delArm){delArm=true;$("ed-del").textContent="تأكيد الحذف";setTimeout(()=>{delArm=false;$("ed-del").textContent="حذف"},3000);return}
  delArm=false;$("ed-del").textContent="حذف";
  const id=S.edit;closeEd();try{await deleteDoc(doc(db,"trips",TRIP,"places",id))}catch(err){toast("تعذّر الحذف")}
};

let dateT;
$("f-date").addEventListener("change",()=>{clearTimeout(dateT);const v=$("f-date").value;
  dateT=setTimeout(async()=>{if(!S.canWrite||!v||v===S.trip.date)return;try{await setDoc(doc(db,"trips",TRIP),{date:v},{merge:true})}catch(e){toast("تعذّر حفظ التاريخ")}},400)});

function toast(t){const o=$("offline");o.hidden=false;o.textContent=t;clearTimeout(toast.t);toast.t=setTimeout(netNote,5000)}
function netNote(){const o=$("offline");if(!navigator.onLine){o.hidden=false;o.textContent="بدون إنترنت: تعرض آخر نسخة، والتعديلات تتزامن لما يرجع النت"}else o.hidden=true}
addEventListener("online",netNote);addEventListener("offline",netNote);

S.view=fromHash();render();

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

onAuthStateChanged(auth,async u=>{
  unsubs.forEach(f=>f());unsubs=[];
  if(!u){S.canWrite=false;gate("رحلاتنا الخاصة",true);return}
  gate("جاري التحميل…",false);
  $("s-email").textContent=u.email||"";
  try{await checkAccess()}catch(e){return denied()}
  S.canWrite=true;
  unsubs.push(onSnapshot(doc(db,"trips",TRIP),s=>{S.trip=s.exists()?{...s.data()}:{};gate("");render()},e=>e.code==="permission-denied"&&denied()));
  unsubs.push(onSnapshot(collection(db,"trips",TRIP,"places"),snap=>{S.places=snap.docs.map(d=>({id:d.id,...d.data()}));gate("");render()},e=>e.code==="permission-denied"&&denied()));
  netNote();
});

if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});

// منع التكبير بالقرص في iOS
for(const ev of["gesturestart","gesturechange","gestureend"])document.addEventListener(ev,e=>e.preventDefault(),{passive:false});
// عنوان صغير يظهر فوق لما يختفي العنوان الكبير
const navT=$("nav-t"),navB=$("navbar"),titleIO=new IntersectionObserver(es=>{for(const e of es)if(!e.target.closest("section").hidden)navB.classList.toggle("on",!e.isIntersecting)},{rootMargin:"-50px 0px 0px 0px"});
document.querySelectorAll(".head h1").forEach(h=>titleIO.observe(h));
const syncNav=()=>{const h=document.querySelector(`#v-${S.view} .head h1`);navT.textContent=h?h.textContent:"";if(!h)navB.classList.remove("on")};
addEventListener("hashchange",syncNav);document.addEventListener("click",()=>setTimeout(syncNav),true);syncNav();

// تقويم: من الأسبوع اللي قبل الرحلة إلى الأسبوع اللي بعدها، يبدأ من الأحد
function renderCal(){const el=$("cal");if(!S.trip.date){el.hidden=true;return}el.hidden=false;
  const [y,m,d]=S.trip.date.split("-").map(Number),D=tripDays(),start=new Date(y,m-1,d),end=new Date(y,m-1,d+D.length-1);
  const a=new Date(y,m-1,d-7);a.setDate(a.getDate()-a.getDay());const b=new Date(end);b.setDate(b.getDate()+7+(6-((b.getDay()+7)%7)));
  const today=localDate(new Date()),fmt=o=>start.toLocaleDateString("ar-SA-u-ca-gregory-nu-latn",o);
  const wd=["أحد","إثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت"].map(w=>`<span>${w}</span>`).join("");
  let g="";for(const t=new Date(a);t<=b;t.setDate(t.getDate()+1)){const i=Math.round((t-start)/864e5)+1,inT=i>=1&&i<=D.length,city=inT?(D[i-1].city||""):"";
    const cls=[inT?"trip "+city:"",inT&&(i===1||t.getDay()===0||D[i-2]?.city!==city)?"s":"",inT&&(i===D.length||t.getDay()===6||D[i]?.city!==city)?"e":"",localDate(t)===today?"now":"",t.getMonth()!==start.getMonth()&&!inT?"o":""].filter(Boolean).join(" ");
    const lab=t.getDate()===1?`<small class="m1">${t.toLocaleDateString("ar-SA-u-ca-gregory-nu-latn",{month:"short"})}</small>`:"";
    g+=inT?`<button class="${cls}" data-day="${i}" aria-label="يوم ${i}">${lab}<span>${t.getDate()}</span></button>`:`<div class="${cls}">${lab}<span>${t.getDate()}</span></div>`}
  el.innerHTML=`<div class="mh">${fmt({month:"long",year:"numeric"})}<small><span><i style="background:var(--mad)"></i>المدينة</span><span><i style="background:var(--ist)"></i>إسطنبول</span></small></div><div class="wd">${wd}</div><div class="gd">${g}</div>`}
$("cal").addEventListener("click",e=>{const b=e.target.closest("[data-day]");if(!b)return;S.day=+b.dataset.day;go("today")});
// الإعدادات
function renderSettings(){const t=localStorage.getItem("theme")||"auto";$("s-theme").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.t===t));
  if(document.activeElement!==$("f-date"))$("f-date").value=S.trip.date||""}
function applyTheme(){const t=localStorage.getItem("theme")||"auto";if(t==="auto")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t}
applyTheme();
$("s-theme").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;localStorage.setItem("theme",b.dataset.t);applyTheme();renderSettings()});
$("s-out").addEventListener("click",()=>signOut(auth));
