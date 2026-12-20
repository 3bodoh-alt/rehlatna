/* إضافات «رحلاتنا» فوق ux-kit.js (الكِت نفسه ما يتعدّل)
   - مفاتيح الثيم ووضع العرض خاصة بالتطبيق (rh-*) عشان ما تتلخبط مع «مصاريفي» لو كانوا على نفس الدومين
   - الثيم الافتراضي: بنفسجي ليلي */
(function(){
var K={t:'rh-theme',m:'rh-mode',demo:'rh-demo'};
function g(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function s(k,v){try{localStorage.setItem(k,v);}catch(e){}}
var mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):{matches:false};
UX.themeGet=function(){return {t:g(K.t)||'purple',m:g(K.m)||'auto'};};
UX.themeApply=function(t,m){if(!UX.THPV[t])t='purple';if(['auto','light','dark'].indexOf(m)<0)m='auto';s(K.t,t);s(K.m,m);
  var h=document.documentElement;if(t==='mint')h.removeAttribute('data-theme');else h.setAttribute('data-theme',t);
  h.classList.toggle('dark',m==='dark'||(m==='auto'&&mq.matches));
  var c=getComputedStyle(h).getPropertyValue('--bg').trim(),tc=document.querySelector('meta[name=theme-color]');if(c&&tc)tc.setAttribute('content',c);};
UX.isDemo=function(){return g(K.demo)==='1';};
UX.setDemo=function(on){s(K.demo,on?'1':'0');location.reload();};
})();
