/* =====================================================================
   UX Kit (JS) — مستخرج من «مصاريفي». بدون مكتبات. يشتغل مع ux-kit.css
   كل شي تحت window.UX. شغّله بعد ما تنرسم الصفحة: UX.init({...})
   ===================================================================== */
(function(){
var UX=window.UX={};
var $=function(id){return document.getElementById(id);};
function mk(t,c,txt){var e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e;}
UX.mk=mk;UX.isPh=function(){return innerWidth<760;};
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}}

/* ---------- الثيمات ---------- */
// [خلفية، بطاقة، أساسي، ثانوي] فاتح ثم داكن — نفس ux-kit.css (للمعاينة في اختيار الثيم)
UX.THEMES=[['mint','أسود ونعناعي'],['navy','كحلي وذهبي'],['sand','رملي'],['purple','بنفسجي ليلي'],['graphite','رمادي وبرتقالي'],['apple','Apple']];
UX.THPV={mint:['#f2f5f3','#fff','#0a8050','#1f6fd1','#000','#161917','#3ddc97','#7cb8ff'],navy:['#eef1f6','#fff','#8f6714','#0b7570','#070d18','#111a2b','#e8bf62','#4fd1c5'],
  sand:['#f4eee5','#fffdf9','#a85518','#2563b8','#15110d','#221d18','#eb9a5f','#7cb8ff'],purple:['#f3f1f8','#fff','#6d4bd1','#0873a0','#0b0912','#17121f','#b9a4ff','#67d4ff'],
  graphite:['#f2f2f3','#fff','#b04205','#1f6fd1','#000','#1c1c1e','#ff8a3d','#7cb8ff'],apple:['#f2f2f7','#fff','#0068da','#1f7a35','#000','#1c1c1e','#0a84ff','#30d158']};
var mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):{matches:false};
UX.themeGet=function(){return {t:ls('theme')||'mint',m:ls('mode')||'auto'};};
UX.themeApply=function(t,m){if(!UX.THPV[t])t='mint';if(['auto','light','dark'].indexOf(m)<0)m='auto';ls('theme',t);ls('mode',m);
  var h=document.documentElement;if(t==='mint')h.removeAttribute('data-theme');else h.setAttribute('data-theme',t);
  h.classList.toggle('dark',m==='dark'||(m==='auto'&&mq.matches));
  var c=getComputedStyle(h).getPropertyValue('--bg').trim(),tc=document.querySelector('meta[name=theme-color]');if(c&&tc)tc.setAttribute('content',c);};
UX.onThemeChange=null; // ضع دالة تحفظ الاختيار في حساب المستخدم (اختياري) عشان يتطبق على كل أجهزته
UX.themeSet=function(t,m){UX.themeApply(t,m);if(UX.onThemeChange)UX.onThemeChange(t,m);};
if(mq.addEventListener)mq.addEventListener('change',function(){var g=UX.themeGet();UX.themeApply(g.t,g.m);});
// يرسم اختيار الثيم + الوضع داخل عنصر (مثلًا داخل الإعدادات)
UX.themePicker=function(box){function draw(){var g=UX.themeGet();box.replaceChildren();var grid=mk('div','thg');
  UX.THEMES.forEach(function(x){var b=mk('button','thb'+(g.t===x[0]?' on':''));b.type='button';var p=UX.THPV[x[0]],pv=mk('span','thp');
    [0,4].forEach(function(o){var hf=mk('span');hf.style.background=p[o];[[1,'70%'],[2,'88%'],[3,'45%']].forEach(function(q){var i=mk('i');i.style.background=p[o+q[0]];i.style.width=q[1];hf.append(i);});pv.append(hf);});
    b.append(pv,mk('span',null,(g.t===x[0]?'✓ ':'')+x[1]));b.onclick=function(){UX.themeSet(x[0],UX.themeGet().m);draw();};grid.append(b);});
  box.append(grid,mk('label',null,'الوضع'));var sg=mk('div','seg');
  [['auto','تلقائي'],['light','فاتح'],['dark','داكن']].forEach(function(o){var b=mk('button',g.m===o[0]?'on':null,o[1]);b.type='button';b.onclick=function(){UX.themeSet(UX.themeGet().t,o[0]);draw();};sg.append(b);});
  box.append(sg,mk('div','m','«تلقائي» يمشي مع وضع الجهاز.'));}draw();};

/* ---------- الأرقام: إنجليزية دايمًا + إخفاء المبالغ ---------- */
UX.HIDE=ls('hideAmt')==='1';
UX.money=function(n,dec){if(UX.HIDE)return '•••';return Number(n).toLocaleString('en-US',{maximumFractionDigits:dec==null?0:dec});};
// يخفي أي رقم داخل نص حر (رسائل، تنبيهات) ويترك الوقت والتاريخ
UX.hx=function(t){return UX.HIDE?String(t).replace(/(^|[^\d:\-\/.])(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{3,}(?:\.\d+)?|\d+\.\d+)(?![\d:\-\/])/g,'$1•••'):t;};
UX.onRender=null; // دالة ترسم الصفحة من جديد (بعد الإخفاء/الإظهار)
UX.toggleHide=function(){UX.HIDE=!UX.HIDE;ls('hideAmt',UX.HIDE?'1':'0');document.body.classList.toggle('hideamt',UX.HIDE);if(UX.onRender)UX.onRender();};
var AD='٠١٢٣٤٥٦٧٨٩',FD='۰۱۲۳۴۵۶۷۸۹';
UX.enDigits=function(v){return String(v).replace(/[٠-٩۰-۹]/g,function(c){var i=AD.indexOf(c);return String(i>=0?i:FD.indexOf(c));}).replace(/[٫]/g,'.').replace(/[٬،,]/g,'');};
// أي خانة inputmode=decimal|numeric: الأرقام الهندية تتحول إنجليزية وقت الكتابة (لا تستخدم type=number)
document.addEventListener('input',function(e){var i=e.target;if(i.tagName!=='INPUT'||!/decimal|numeric/.test(i.inputMode||''))return;var v=UX.enDigits(i.value);if(v!==i.value){var p=i.selectionStart;i.value=v;try{i.setSelectionRange(p,p);}catch(x){}}},true);

/* ---------- بدون زوم أبدًا (سفاري يتجاهل user-scalable=no) ---------- */
['gesturestart','gesturechange','gestureend'].forEach(function(t){document.addEventListener(t,function(e){e.preventDefault();},{passive:false});});
document.addEventListener('touchmove',function(e){if(e.touches.length>1||(e.scale&&e.scale!==1))e.preventDefault();},{passive:false});

/* ---------- التبويبات المقسّمة: الخلفية تتزحلق تحت المختار ---------- */
UX.segSync=function(bar){var on=bar.querySelector(':scope>button.on'),i=bar.querySelector(':scope>.segi');if(!bar.offsetWidth||!on)return;
  if(!i){i=mk('span','segi');bar.insertBefore(i,bar.firstChild);}var fresh=!bar.classList.contains('ready');if(fresh)i.classList.add('nt');
  var w=on.offsetWidth+'px',tr='translateX('+on.offsetLeft+'px)';if(i.style.width!==w)i.style.width=w;if(i.style.transform!==tr)i.style.transform=tr;
  if(fresh){bar.classList.add('ready');void i.offsetWidth;i.classList.remove('nt');}};
UX.segAll=function(){[].forEach.call(document.querySelectorAll('.subt,.seg'),UX.segSync);};
var segR=0;new MutationObserver(function(ms){if(segR)return;if(ms.every(function(m){return m.target.classList&&m.target.classList.contains('segi');}))return;
  segR=requestAnimationFrame(function(){segR=0;UX.segAll();});}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden']});
addEventListener('resize',function(){[].forEach.call(document.querySelectorAll('.segi'),function(i){i.classList.add('nt');});UX.segAll();requestAnimationFrame(function(){[].forEach.call(document.querySelectorAll('.segi'),function(i){i.classList.remove('nt');});});});

/* ---------- الأوراق (Sheet): UX.sheet(title, contentEl) ترجع close() ---------- */
var openSheets=[];
UX.sheet=function(title,content,onClose){var sh=mk('div','sheet'),bg=mk('div','shbg'),c=mk('div','shc'),x=mk('button','shx','✕');x.type='button';x.setAttribute('aria-label','إغلاق');
  c.append(x);if(title)c.append(mk('div','shh',title));c.append(content);sh.append(bg,c);document.body.append(sh);document.documentElement.classList.add('noscr');
  var done=false;function close(){if(done)return;done=true;sh.remove();openSheets=openSheets.filter(function(s){return s!==close;});if(!openSheets.length)document.documentElement.classList.remove('noscr');if(onClose)onClose();}
  bg.onclick=x.onclick=close;UX.sheetDrag(c,close);openSheets.push(close);return close;};
UX.sheetDrag=function(el,close){var y0=null,dy=0;
  el.addEventListener('touchstart',function(e){y0=null;if(innerWidth>=760||el.scrollTop>0||e.touches.length>1||e.target.closest('input,textarea,select,svg'))return;y0=e.touches[0].clientY;dy=0;},{passive:true});
  el.addEventListener('touchmove',function(e){if(y0==null)return;dy=e.touches[0].clientY-y0;if(dy<=0){el.classList.remove('drag');el.style.transform='';if(dy<-6)y0=null;return;}el.classList.add('drag');el.style.transform='translateY('+dy+'px)';if(e.cancelable)e.preventDefault();},{passive:false});
  el.addEventListener('touchend',function(){if(y0==null)return;y0=null;el.classList.remove('drag');if(dy>90){el.style.transform='';close();}else{el.classList.add('back');el.style.transform='';setTimeout(function(){el.classList.remove('back');},260);}dy=0;});};
UX.anySheet=function(){return openSheets.length>0;};
addEventListener('keydown',function(e){if(e.key==='Escape'&&openSheets.length)openSheets[openSheets.length-1]();});

/* ---------- «تراجع» 6 ثواني بعد أي حفظ/تعديل/حذف ---------- */
// UX.undo('انحذف «غداء»', function(){ /* يرجّع الحالة */ })
var undoT=null;function bar(){var b=$('undoBar');if(!b){b=mk('div','undo');b.id='undoBar';b.hidden=true;document.body.append(b);}return b;}
UX.undo=function(label,revert){var b=bar();clearTimeout(undoT);b.replaceChildren();var t=String(label||'تم ✓');b.append(mk('span',null,t.length>60?t.slice(0,58)+'…':t));
  var u=mk('button',null,'تراجع');u.type='button';b.append(u);b.hidden=false;u.onclick=function(){clearTimeout(undoT);b.hidden=true;try{revert();UX.toast('رجعت زي ما كانت ✓');}catch(e){UX.toast(e.message);}};
  undoT=setTimeout(function(){b.hidden=true;},6000);};
UX.toast=function(t){var b=bar();clearTimeout(undoT);b.replaceChildren(mk('span',null,t));b.hidden=false;undoT=setTimeout(function(){b.hidden=true;},1800);};

/* ---------- بطاقة وحدة في كل مرة: «1 من 12» ---------- */
// UX.pager(box, items, renderItem(item, done)) — done() بعد التأكيد/الرفض: اللي بعدها تاخذ مكانها
UX.pager=function(box,items,render,emptyText){var pos=0,dir=0;box.classList.add('pager');
  function draw(){box.replaceChildren();if(!items.length){box.append(mk('div','pdone',emptyText||'خلصت ✓'));return;}if(pos>=items.length)pos=items.length-1;
    var nav=mk('div','pnav'),prev=mk('button','dsb','→'),next=mk('button','dsb','←');prev.type=next.type='button';prev.setAttribute('aria-label','السابقة');next.setAttribute('aria-label','التالية');
    prev.disabled=pos===0;next.disabled=pos>=items.length-1;prev.onclick=function(){pos--;dir=1;draw();};next.onclick=function(){pos++;dir=0;draw();};
    nav.append(prev,mk('span','pnt',(pos+1)+' من '+items.length),next);var it=mk('div','pi'+(dir?' r':''));
    render(items[pos],it,function(){items.splice(pos,1);dir=0;draw();});box.append(nav,it);}
  draw();return {redraw:draw,set:function(a){items=a;draw();}};};

/* ---------- شبكة أسماء + «＋ اسم جديد» ---------- */
// UX.nameGrid(names, selected, onPick(name)) يرجع عنصر .chips.ngrid
UX.nameGrid=function(names,sel,onPick){var g=mk('div','chips ngrid');
  function draw(typing){g.replaceChildren();names.forEach(function(n){var b=mk('button','chip'+(n===sel?' on':''),n);b.type='button';b.onclick=function(){sel=(sel===n?null:n);onPick(sel);draw();};g.append(b);});
    if(typing){var i=mk('input','nrow');i.placeholder='اكتب الاسم واضغط Enter';i.onkeydown=function(e){if(e.key==='Enter'&&i.value.trim()){e.preventDefault();var v=i.value.trim();if(names.indexOf(v)<0)names.push(v);sel=v;onPick(v);draw();}if(e.key==='Escape')draw();};g.append(i);setTimeout(function(){i.focus();},0);}
    else{var a=mk('button','chip nadd','＋ اسم جديد');a.type='button';a.onclick=function(){draw(true);};g.append(a);}}
  draw();return g;};

/* ---------- تبويبات صغيرة داخل الصفحة (الجوال) ---------- */
// <div class="subt" data-pg="home"><button data-g="a">..</button>…</div> + أقسام بـ data-g="a"
UX.SUB={};
UX.setSub=function(pg,g){UX.SUB[pg]=g;ls('subTabs',JSON.stringify(UX.SUB));var bar=document.querySelector('.subt[data-pg="'+pg+'"]');if(!bar)return;
  [].forEach.call(bar.children,function(b){if(b.dataset.g)b.classList.toggle('on',b.dataset.g===g);});
  [].forEach.call(document.querySelectorAll('.page[data-pg="'+pg+'"] [data-g]'),function(c){if(c.parentNode!==bar)c.classList.toggle('sg-off',c.dataset.g!==g);});};
function initSubs(){try{UX.SUB=JSON.parse(ls('subTabs')||'{}')||{};}catch(e){UX.SUB={};}
  [].forEach.call(document.querySelectorAll('.subt[data-pg]'),function(bar){var pg=bar.dataset.pg;[].forEach.call(bar.children,function(b){if(b.dataset.g)b.onclick=function(){UX.setSub(pg,b.dataset.g);scrollTo(0,0);};});
    var first=bar.querySelector('button[data-g]');UX.setSub(pg,UX.SUB[pg]&&bar.querySelector('[data-g="'+UX.SUB[pg]+'"]')?UX.SUB[pg]:first&&first.dataset.g);});}

/* ---------- الصفحات + الشريط السفلي (+ نقله للهيدر ≥1000) ---------- */
UX.PAGE=null;UX.onPage=null;
UX.setPage=function(pg){UX.PAGE=pg;[].forEach.call(document.querySelectorAll('.page[data-pg]'),function(p){p.hidden=p.dataset.pg!==pg;});
  [].forEach.call(document.querySelectorAll('#tabs button[data-pg]'),function(b){b.classList.toggle('on',b.dataset.pg===pg);});
  var h1=document.querySelector('.hdr h1'),b=document.querySelector('#tabs button[data-pg="'+pg+'"]');if(h1&&b&&b.dataset.title)h1.textContent=b.dataset.title;
  scrollTo(0,0);if(UX.onPage)UX.onPage(pg);UX.fitLater();};
UX.placeTabs=function(){var t=$('tabs'),h=document.querySelector('.hdr'),hb=h&&h.querySelector('.hb');if(!t||!h)return;var top=innerWidth>=1000;
  if(top&&t.parentNode!==h){h.insertBefore(t,hb||null);}else if(!top&&t.parentNode===h){document.body.append(t);}document.body.classList.toggle('tabtop',top);};
addEventListener('resize',function(){UX.placeTabs();UX.fitLater();});

/* ---------- الماك/التابلت: الصفحة بطول الشاشة، وكل عمود يتمرر لحاله ---------- */
UX.fit=function(){var pg=document.querySelector('.page:not([hidden]) .pgrid'),on=false;
  if(pg&&innerWidth>=760){var t=$('tabs'),top=pg.getBoundingClientRect().top+scrollY,tb=t&&!t.closest('.hdr')?t.offsetHeight:0,h=Math.floor(innerHeight-top-tb-10);if(h>=300){on=true;document.documentElement.style.setProperty('--fitH',h+'px');}}
  document.body.classList.toggle('fit',on);};
var fitR=0;UX.fitLater=function(){cancelAnimationFrame(fitR);fitR=requestAnimationFrame(UX.fit);};

/* ---------- السحب بالإصبع ---------- */
// الصفحات الرئيسية بالضغط بس (عرف iOS). السحب يقلب التبويبات الصغيرة (الجوال)، وعلى .pager يقلب البطاقات
function hScroll(t){for(var e=t;e&&e!==document.body;e=e.parentElement){if(e.scrollWidth>e.clientWidth+2){var o=getComputedStyle(e).overflowX;if(o==='auto'||o==='scroll')return true;}}return false;}
var SW=null;
document.addEventListener('touchstart',function(e){SW=null;if(e.touches.length!==1)return;var t=e.target;if(!t.closest||t.closest('input,textarea,select,[contenteditable],.subt,.sheet,.noswipe')||hScroll(t))return;var p=e.touches[0];SW={x:p.clientX,y:p.clientY,t:Date.now(),el:t};},{passive:true});
document.addEventListener('touchend',function(e){if(!SW)return;var s=SW;SW=null;var p=e.changedTouches[0],dx=p.clientX-s.x,dy=p.clientY-s.y;
  if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.6||Date.now()-s.t>700)return;
  var pg=s.el.closest('.pager');if(pg){var nb=pg.querySelectorAll(':scope>.pnav .dsb');if(nb.length===2){var b=nb[dx>0?1:0];if(!b.disabled)b.click();}return;}
  if(UX.isPh())swipeSub(dx>0?1:-1);},{passive:true});
// بالعربي التبويب اللي بعده على اليسار، فالسحب لليمين يجيبه
function swipeSub(dir){var bar=document.querySelector('.page:not([hidden]) .subt[data-pg], .subt[data-pg="'+UX.PAGE+'"]');if(!bar||!bar.offsetParent)return;var pg=bar.dataset.pg;
  var L=[].filter.call(bar.children,function(b){return b.dataset.g&&b.offsetParent;}).map(function(b){return b.dataset.g;}),i=L.indexOf(UX.SUB[pg]),j=i+dir;if(i<0||j<0||j>=L.length)return;
  UX.setSub(pg,L[j]);var p=bar.closest('.page');if(p){p.classList.remove('swl','swr');void p.offsetWidth;p.classList.add(dir>0?'swl':'swr');}}

/* ---------- اختصارات الكيبورد (الماك) ---------- */
// UX.keys={KeyN:fn,...}. تلقائيًا: 1–9 = الصفحات بالترتيب، Enter = .pok داخل البطاقة الظاهرة، ←/→ = بين البطاقات
UX.keys={};
addEventListener('keydown',function(e){if(e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented)return;var t=e.target,tg=t&&t.tagName;
  if(/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(tg||'')||(t&&t.isContentEditable)||openSheets.length)return;
  if(UX.keys[e.code]){e.preventDefault();UX.keys[e.code](e);return;}
  var m=/^Digit([1-9])$/.exec(e.code);if(m){var tb=document.querySelectorAll('#tabs button[data-pg]')[m[1]-1];if(tb){e.preventDefault();UX.setPage(tb.dataset.pg);}return;}
  var pg=document.querySelector('.page:not([hidden]) .pager');if(!pg||!pg.offsetParent)return;
  if(e.key==='Enter'){var ok=pg.querySelector('.pok');if(ok){e.preventDefault();ok.click();}return;}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){var nb=pg.querySelectorAll(':scope>.pnav .dsb');if(nb.length===2){var b=nb[e.key==='ArrowLeft'?1:0];if(!b.disabled){e.preventDefault();b.click();}}}});

/* ---------- الشبكة: حالة النت + فتح سريع بدون نت ---------- */
UX.netStatus=function(){var s=$('netSt');if(!s)return;s.textContent=navigator.onLine?'':'بدون نت · محفوظ على الجهاز';s.classList.toggle('off',!navigator.onLine);};
addEventListener('online',function(){UX.netStatus();});addEventListener('offline',function(){UX.netStatus();});

/* ---------- وضع العرض (بيانات وهمية) ---------- */
UX.isDemo=function(){return ls('demo')==='1';};
UX.setDemo=function(on){ls('demo',on?'1':'0');location.reload();}; // التطبيق يقرأ UX.isDemo() وقت التشغيل ويحمّل البيانات الوهمية بدل الحقيقية

/* ---------- التشغيل ---------- */
UX.init=function(o){o=o||{};var g=UX.themeGet();UX.themeApply(g.t,g.m);document.body.classList.toggle('hideamt',UX.HIDE);document.body.classList.toggle('demo',UX.isDemo());
  [].forEach.call(document.querySelectorAll('#tabs button[data-pg]'),function(b,i){b.onclick=function(){UX.setPage(b.dataset.pg);};var sp=b.querySelector('span');if(sp&&!b.title)b.title=sp.textContent+' (اختصار '+(i+1)+')';});
  initSubs();UX.placeTabs();var first=document.querySelector('#tabs button[data-pg]');UX.setPage(o.page||(first&&first.dataset.pg));UX.netStatus();
  if(o.sw!==false&&'serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register(o.sw||'sw.js').catch(function(){});
  UX.segAll();};
})();
