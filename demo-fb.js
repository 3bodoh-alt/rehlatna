// «وضع العرض»: نسخة وهمية من دوال Firebase اللي يستخدمها التطبيق. كل شي في الذاكرة، وما ينحفظ شي
const U={uid:"demo",email:"وضع العرض"};
export const initializeApp=()=>({});
export const getAuth=()=>({currentUser:U});
export class GoogleAuthProvider{}
export const signInWithPopup=async()=>{},signInWithRedirect=async()=>{},getRedirectResult=async()=>null;
export const signOut=async()=>{localStorage.setItem("rh-demo","0");location.reload()};
export const onAuthStateChanged=(a,cb)=>{setTimeout(()=>cb(U),0);return()=>{}};

const iso=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const store=new Map();
store.set("trips/main",{name:"رحلة تجريبية",from:"الدمام",date:iso(20),
  stops:[{id:"madinah",name:"المدينة المنورة",nights:2,c:0,lat:24.4672,lon:39.6111,en:"Medina"},{id:"istanbul",name:"إسطنبول",nights:4,c:1,lat:41.0082,lon:28.9784,en:"Istanbul"}],
  days:[{city:"madinah",title:"الوصول للمدينة",move:"سيارة من المطار"},{city:"madinah",title:"يوم الحرم"},{city:"istanbul",title:"من طيبة إلى البوسفور",move:"طيران الظهر"},{city:"istanbul",title:"السلطان أحمد"},{city:"istanbul",title:"البوسفور وأوسكودار"},{city:"istanbul",title:"نيشانتاشي"},{city:"istanbul",title:"العودة",move:"المطار 4 العصر"}],
  prep:[{id:"p0",t:"جوازات السفر صالحة 6 أشهر",d:30,done:true},{id:"p1",t:"تأكيد حجز الطيران",d:21,done:true},{id:"p2",t:"تأكيد حجوزات الفنادق",d:21,done:false},{id:"p3",t:"تأمين السفر",d:14,done:false},{id:"p4",t:"شريحة eSIM لتركيا",d:7,done:false},{id:"p5",t:"تنزيل الخرائط بدون نت",d:3,done:false}]});
store.set("trips/old1",{name:"العلا",from:"الدمام",date:"2025-02-10",stops:[{id:"c1",name:"العلا",nights:3,c:2}]});
[["الوصول والفندق","madinah","stay",1,"must"],["المسجد النبوي","madinah","sight",2,"must"],["قباء","madinah","sight",2,"must"],["تمور العجوة","madinah","shop",0,"maybe"],
 ["آيا صوفيا","istanbul","sight",4,"must"],["الجامع الأزرق","istanbul","sight",4,"must"],["كنافة حافظ مصطفى","istanbul","cafe",4,"maybe"],["رحلة البوسفور","istanbul","park",5,"must"],
 ["أوسكودار","istanbul","sight",5,"maybe"],["مطعم سلطان أحمد كفتة","istanbul","food",4,"must"],["نيشانتاشي","istanbul","shop",6,"must"],["برج غلطة","istanbul","sight",0,"must"],["قصر دولما بهجة","istanbul","sight",0,"maybe"]]
 .forEach(([name,city,type,day,pri],i)=>store.set("trips/main/places/d"+i,{name,city,type,day,pri,order:(i+1)*1000,time:"",note:i%4?"":"ملاحظة قصيرة",links:[],photos:[],tr:type==="food"?"Sultanahmet Köftecisi":"",done:false,created:i}));

let n=0;const subs=new Set();
export const initializeFirestore=()=>({}),persistentLocalCache=()=>({}),persistentMultipleTabManager=()=>({}),serverTimestamp=()=>Date.now();
export const doc=(db,...p)=>{const c=db&&db.col?db:p[0]&&p[0].col?p[0]:null;if(c){const id="n"+Date.now().toString(36)+(++n);return{path:c.path+"/"+id,id}}const path=p.join("/");return{path,id:p[p.length-1]}};
export const collection=(db,...p)=>({col:true,path:p.join("/")});
const snapDoc=path=>({id:path.split("/").pop(),exists:()=>store.has(path),data:()=>store.get(path)&&structuredClone(store.get(path))});
const snapCol=path=>{const d=path.split("/").length+1;return{docs:[...store.keys()].filter(k=>k.startsWith(path+"/")&&k.split("/").length===d).map(snapDoc)}};
const fire=()=>setTimeout(()=>subs.forEach(f=>f()),0);
export const onSnapshot=(ref,cb)=>{const f=()=>cb(ref.col?snapCol(ref.path):snapDoc(ref.path));subs.add(f);setTimeout(f,0);return()=>subs.delete(f)};
export const getDoc=async r=>snapDoc(r.path),getDocFromServer=async r=>snapDoc(r.path);
const put=(r,d,o)=>store.set(r.path,structuredClone(o&&o.merge?{...(store.get(r.path)||{}),...d}:d));
export const setDoc=async(r,d,o)=>{put(r,d,o);fire()};
export const deleteDoc=async r=>{store.delete(r.path);fire()};
export const writeBatch=()=>{const ops=[];return{set:(r,d,o)=>ops.push(()=>put(r,d,o)),delete:r=>ops.push(()=>store.delete(r.path)),commit:async()=>{ops.forEach(f=>f());fire()}}};
