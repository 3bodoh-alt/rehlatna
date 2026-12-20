// طبقة البيانات: Firebase الحقيقي، أو بيانات وهمية في الذاكرة لما يكون «وضع العرض» شغّال
const V="https://www.gstatic.com/firebasejs/10.12.2/";
export const DEMO=localStorage.getItem("rh-demo")==="1";
const M=DEMO?await import("./demo-fb.js"):Object.assign({},await import(V+"firebase-app.js"),await import(V+"firebase-auth.js"),await import(V+"firebase-firestore.js"));
export const {initializeApp,getAuth,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,onAuthStateChanged,signOut,
  initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,collection,onSnapshot,getDoc,getDocFromServer,setDoc,deleteDoc,writeBatch,serverTimestamp}=M;
