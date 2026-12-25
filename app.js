{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const day=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const fmt=o=>{const f=new Intl.DateTimeFormat('ar-JO-u-nu-latn-ca-gregory',o);return s=>f.format(typeof s==='string'?day(s):s)};
const fMonth=fmt({month:'long',year:'numeric'}),fDay=fmt({weekday:'long',day:'numeric',month:'long'}),fFull=fmt({weekday:'long',day:'numeric',month:'long',year:'numeric'});
const clock=t=>{if(!t)return'';const[h,m]=t.split(':');return(h%12||12)+':'+m+(h<12?' ص':' م')};
// توحيد الحروف: البحث عن "احمد" يجد "أحمد"
const norm=s=>String(s??'').toLowerCase().replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/\s+/g,' ').trim();
const plural=(n,one,two,few,many)=>n===1?one:n===2?two:n%100>2&&n%100<11?n+' '+few:n+' '+many;
const FIELDS=['plaintiff','defendant','clientSide','type','court','judge','opponentLawyer','number','status','notes'];
// name/client/opponent: قضايا النسخة الأولى فقط
const SEARCH=['plaintiff','defendant','type','court','judge','opponentLawyer','number','status','notes','name','client','opponent'];
const SIDES=[['plaintiff','المدعي'],['defendant','المدعى عليه']];
const TYPES=['نفقة زوجة','نفقة','شقاق ونزاع','مشاهدة','تعليم','حجر'];
// أول عشر محاكم بصياغة صاحب الأجندة، والباقي من دليل المحاكم الشرعية في momanilaw.com (56 محكمة، 12/2026). الحقل يقبل أي اسم.
const COURTS='عمان الشرعية / القضايا|عمان الجنوبية الشرعية|صويلح الشرعية|وادي السير الشرعية|ناعور الشرعية|عين الباشا الشرعية|سحاب الشرعية|الزرقاء الشرعية|الرصيفة الشرعية|اربد الشرعية|عمان الشرعية / التوثيقات|عمان الشرقية الشرعية|وادي السير الشرعية / التوثيقات|الموقر الشرعية|الجيزة الشرعية|السلط الشرعية|دير علا الشرعية|الشونة الجنوبية الشرعية|زي الشرعية|ماحص الشرعية|العارضة الشرعية|الأزرق الشرعية|الهاشمية الشرعية|مادبا الشرعية|ذيبان الشرعية|الرمثا الشرعية|لواء الكورة الشرعية|بني كنانة الشرعية|الشونة الشمالية الشرعية|المزار الشمالي الشرعية|الطيبة الشرعية|الوسطية الشرعية|بني عبيد الشرعية|جرش الشرعية|عجلون الشرعية|كفرنجة الشرعية|المفرق الشرعية|الخالدية الشرعية|صبحا الشرعية|الرويشد الشرعية|بلعما الشرعية|الكرك الشرعية|القصر الشرعية|المزار الجنوبي الشرعية|غور الصافي الشرعية|عي الشرعية|الطفيلة الشرعية|بصيرا الشرعية|الحسا الشرعية|معان الشرعية|الشوبك الشرعية|الحسينية الشرعية|البتراء الشرعية|الجفر الشرعية|العقبة الشرعية|القويرة الشرعية'.split('|').map(x=>'محكمة '+x);
const ACTIONS=['للتدقيق','الدور لنا','الدور للخصم','الدور للخصم (مهلة أخيرة)','استدعاء شهود','تدقيق شهادة الشهود','انتظار ورود بيّنة خطية','تأجيل للمصالحة'];
const title=c=>[c.plaintiff,c.defendant].filter(Boolean).join(' / ')||c.name||'قضية بلا اسم';
const parties=c=>c.plaintiff||c.defendant?SIDES.filter(([k])=>c[k]).map(([k,l])=>`<span class="party${c.clientSide===k?' mine':''}"><small>${l}</small> <bdi>${esc(c[k])}</bdi>${c.clientSide===k?'<span class="tag">الموكّل</span>':''}</span>`).join(''):esc(title(c));
const naaba=s=>s.naaba?'<span class="tag">إنابة</span>':'';
const ses=c=>[...(c.sessions||[])].filter(s=>s.date).sort((a,b)=>(a.date+(a.time||'99')).localeCompare(b.date+(b.time||'99')));

/* ---------- التخزين ----------
   The rest of the app uses only store.put(case) and store.del(id), and reads the `cases` array.
   With config.js filled in, cases live in Supabase behind a login. Otherwise they stay on the device. */
const KEY='court-agenda-cases';
const local={read(){try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return[]}},write(a){localStorage.setItem(KEY,JSON.stringify(a))}};
let cases=[],ready=false,store=null;
const localStore={
  async put(c){const a=local.read().filter(x=>x.id!==c.id);a.push(c);local.write(a);cases=a;render()},
  async del(id){const a=local.read().filter(x=>x.id!==id);local.write(a);cases=a;render()}};
function useLocal(){store=localStore;cases=local.read();ready=true;render()}

const CFG=window.AGENDA_CONFIG||{},online=!!(CFG.url&&CFG.key);
let sb=null,uid=null,recovering=false,loading=null;
const must=({data,error})=>{if(error)throw error;return data};
const cloudStore={
  async put(c){const me=uid,{id,...data}=c;
    must(await sb.from('cases').upsert({user_id:me,id,data,updated_at:new Date().toISOString()},{onConflict:'user_id,id'}));
    if(me===uid){loading={};cases=[...cases.filter(x=>x.id!==id),c];render()}},
  async del(id){const me=uid;must(await sb.from('cases').delete().eq('user_id',me).eq('id',id));
    if(me===uid){loading={};cases=cases.filter(x=>x.id!==id);render()}}};
async function load(){
  const me=uid,turn=loading={},all=[],size=500;
  try{
    for(let from=0;;from+=size){
      const rows=must(await sb.from('cases').select('id,data').order('id').range(from,from+size-1));
      if(me!==uid||turn!==loading)return;
      all.push(...rows);if(rows.length<size)break}
    cases=all.map(r=>({...r.data,id:r.id}));store=cloudStore;ready=true;render();
  }catch{if(me!==uid||turn!==loading)return;
    if(ready)toast('تعذّر تحديث القضايا. تأكد من الاتصال.');
    else{$('note').hidden=false;$('note').innerHTML='<span>تعذّر فتح القضايا. تأكد من الاتصال.</span><button class="link" data-retry>إعادة المحاولة</button>'}}
}

/* ---------- الدخول ---------- */
function gate(name){ // null = الأجندة مفتوحة
  document.body.classList.toggle('locked',!!name);$('gate').hidden=!name;
  for(const i of['g-wait','login','signup','passform'])$(i).hidden=i!==name;
  for(const i of['l-pass','s-pass','p-old','p-new']){$(i).value='';$(i).type='password'}
  document.querySelectorAll('[data-show]').forEach(b=>b.textContent='إظهار');
  for(const i of['l-msg','s-msg','p-msg'])$(i).hidden=true}
const say=(i,m,good)=>{$(i).textContent=m;$(i).className=good?'ok':'err';$(i).hidden=false};
const why=e=>({invalid_credentials:'البريد أو كلمة المرور غير صحيحة.',email_not_confirmed:'هذا الحساب غير مفعّل بعد.',user_banned:'هذا الحساب موقوف.',
  user_already_exists:'يوجد حساب بهذا البريد. سجّل الدخول.',email_exists:'يوجد حساب بهذا البريد. سجّل الدخول.',signup_disabled:'إنشاء الحسابات متوقف حالياً.',
  email_address_invalid:'تأكد من كتابة البريد بشكل صحيح.',validation_failed:'تأكد من كتابة البريد بشكل صحيح.',
  same_password:'اختر كلمة مرور مختلفة عن الحالية.',weak_password:'كلمة المرور ضعيفة. اختر كلمة أطول وأصعب.'})[e?.code]
  ||(e?.status===429?'محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.':'تعذّر الاتصال. حاول مرة أخرى.');
function openPass(){gate('passform');$('p-old-l').hidden=recovering;$('p-cancel').hidden=recovering}
function onAuth(event,session){
  if(event==='PASSWORD_RECOVERY')recovering=true;
  const next=session?.user?.id||null;
  if(!next){
    uid=null;recovering=false;cases=[];ready=false;store=null;loading=null;
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    hideToast();$('form').reset();$('h-form').reset();$('h-q').value='';for(const i of['f-ses','h-list','h-case','v-name','v-info','v-ses','courts','judges','lawyers','types','actions'])$(i).innerHTML='';$('q').value='';$('m-email').textContent='';$('p-user').value='';
    $('note').textContent='جارٍ فتح الأجندة…';render();
    if($('login').hidden)gate('login');return}
  const fresh=next!==uid;uid=next;$('m-email').textContent=$('p-user').value=session.user.email||'';$('me').hidden=false;
  if(recovering)openPass();else if(fresh)gate(null);
  if(fresh){cases=[];ready=false;store=null;render();load()}
}
function connect(){
  if(!online)return useLocal();
  if(window.top!==window.self){$('g-wait').textContent='افتح الأجندة في نافذة مستقلة.';return}
  const badLink=/error(_code)?=/.test(location.hash);
  sb=supabase.createClient(CFG.url,CFG.key);
  // setTimeout: لا يجوز استدعاء Supabase من داخل هذا الحدث مباشرة
  sb.auth.onAuthStateChange((e,s)=>setTimeout(()=>{onAuth(e,s);
    if(badLink&&e==='INITIAL_SESSION'&&!s){history.replaceState(null,'',location.pathname);say('l-msg','انتهت صلاحية الرابط. اطلب رابطاً جديداً.')}},0));
  // زر إنشاء الحساب يظهر فقط ما دام التسجيل مفتوحاً في Supabase
  fetch(CFG.url+'/auth/v1/settings',{headers:{apikey:CFG.key}}).then(r=>r.json()).then(s=>{$('l-new').hidden=s.disable_signup!==false}).catch(()=>{});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&uid&&ready)load()});
}
async function busy(btn,f){$(btn).disabled=true;try{await f()}finally{$(btn).disabled=false}}
$('login').onsubmit=e=>{e.preventDefault();const email=$('l-email').value.trim(),password=$('l-pass').value;
  if(!email||!password)return say('l-msg','اكتب البريد وكلمة المرور.');
  busy('l-go',async()=>{try{must(await sb.auth.signInWithPassword({email,password}))}catch(x){say('l-msg',why(x))}})};
$('l-new').onclick=()=>{$('s-email').value=$('l-email').value;gate('signup');$('s-email').focus()};
$('s-back').onclick=()=>gate('login');
$('signup').onsubmit=e=>{e.preventDefault();const email=$('s-email').value.trim(),password=$('s-pass').value;
  if(!/^\S+@\S+\.\S+$/.test(email))return say('s-msg','تأكد من كتابة البريد بشكل صحيح.');
  if(password.length<10)return say('s-msg','اختر كلمة مرور من 10 أحرف على الأقل.');
  busy('s-go',async()=>{try{const{session}=must(await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}}));
    if(!session)say('s-msg','تم استلام الطلب. افتح رسالة التفعيل في بريدك ثم سجّل الدخول.',true)}catch(x){say('s-msg',why(x))}})};
$('l-forgot').onclick=()=>{const email=$('l-email').value.trim();
  if(!email){say('l-msg','اكتب بريدك أولاً ثم اضغط هنا.');return $('l-email').focus()}
  busy('l-forgot',async()=>{try{must(await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname}));
    say('l-msg','إذا كان البريد مسجّلاً فستصلك رسالة فيها رابط لتعيين كلمة مرور جديدة.',true)}catch(x){say('l-msg',why(x))}})};
$('passform').onsubmit=e=>{e.preventDefault();const old=$('p-old').value,password=$('p-new').value;
  if(!recovering&&!old)return say('p-msg','اكتب كلمة المرور الحالية.');
  if(password.length<10)return say('p-msg','اختر كلمة مرور من 10 أحرف على الأقل.');
  busy('p-go',async()=>{try{
    if(!recovering)must(await sb.auth.signInWithPassword({email:$('p-user').value,password:old}));
    must(await sb.auth.updateUser({password}));
    recovering=false;gate(null);toast('تغيّرت كلمة المرور');
    sb.auth.signOut({scope:'others'}).catch(()=>{});
  }catch(x){say('p-msg',x?.code==='invalid_credentials'?'كلمة المرور الحالية غير صحيحة.':why(x))}})};
$('p-cancel').onclick=()=>gate(null);
$('me').onclick=()=>$('account').showModal();$('m-close').onclick=()=>$('account').close();
$('m-pass').onclick=()=>{$('account').close();openPass()};
$('m-out').onclick=()=>busy('m-out',async()=>{try{must(await sb.auth.signOut({scope:'local'}))}catch{toast('تعذّر تسجيل الخروج. تأكد من الاتصال.')}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-show],[data-retry]');if(!b)return;
  if(b.dataset.show){const i=$(b.dataset.show),on=i.type==='password';i.type=on?'text':'password';b.textContent=on?'إخفاء':'إظهار'}else load()});

/* ---------- العرض ---------- */
const wide=matchMedia('(min-width:860px)');let calOpen=false; // على الهاتف: أسبوع واحد، والشهر كامل عند الضغط على اسمه
let tab='day',sel=iso(new Date()),month=sel.slice(0,7),openId=null,editId=null;
const hearings=()=>cases.flatMap(c=>ses(c).map(s=>({c,s})));
const meta=c=>[esc(c.type),esc(c.court),c.judge&&'القاضي '+esc(c.judge)].filter(Boolean).join(' · ');
const versus=c=>c.opponentLawyer?'<p class="mut">وكيل الخصم: '+esc(c.opponentLawyer)+'</p>':'';
const sampleBtn=()=>cases.length?'':'<button data-sample>جرّب ببيانات تجريبية</button>';
function render(){
  const all=hearings(),today=iso(new Date()),samples=cases.filter(c=>c.sample).length;
  $('note').hidden=ready&&!samples&&store!==localStore;
  if(ready){$('note').innerHTML=(store===localStore?'<span>القضايا محفوظة على هذا الجهاز فقط.</span>':'')+(samples?'<span>القضايا الظاهرة تجريبية.</span><button class="link" data-clear>حذفها</button>':'')}
  $('day-view').hidden=tab!=='day';$('all-view').hidden=tab!=='all';
  for(const t of['day','all'])tab===t?$('tab-'+t).setAttribute('aria-current','page'):$('tab-'+t).removeAttribute('aria-current');
  const n={};for(const h of all)n[h.s.date]=(n[h.s.date]||0)+1;
  const first=day(month+'-01'),start=new Date(first);start.setDate(1-first.getDay());
  const full=calOpen||wide.matches;if(!full){start.setTime(day(sel).getTime());start.setDate(start.getDate()-start.getDay())}
  const len=new Date(first.getFullYear(),first.getMonth()+1,0).getDate(),cells=full?Math.ceil((first.getDay()+len)/7)*7:7;
  $('month').setAttribute('aria-expanded',full);$('go-today').hidden=sel===today&&month===today.slice(0,7);
  $('month').textContent=fMonth(first);
  let g=['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'].map(x=>'<span>'+x+'</span>').join('');
  for(let i=0;i<cells;i++){const d=new Date(start);d.setDate(start.getDate()+i);const k=iso(d);
    g+=`<button data-day="${k}" aria-pressed="${k===sel}" class="${full&&k.slice(0,7)!==month?'off ':''}${k===today?'today':''}" aria-label="${esc(fFull(d))}${n[k]?'، '+plural(n[k],'جلسة واحدة','جلستان','جلسات','جلسة'):''}">${d.getDate()}${n[k]?'<b>'+n[k]+'</b>':''}</button>`}
  const f=document.activeElement?.dataset?.day;$('grid').innerHTML=g;if(f)$('grid').querySelector(`[data-day="${f}"]`)?.focus();
  $('d-name').textContent=(sel===today?'اليوم، ':'')+fDay(sel);
  const list=all.filter(h=>h.s.date===sel).sort((a,b)=>(a.s.time||'99').localeCompare(b.s.time||'99'));
  $('d-sum').textContent=list.length?plural(list.length,'جلسة واحدة','جلستان','جلسات','جلسة'):'';
  $('d-list').innerHTML=!ready?'':list.map(({c,s})=>`<button class="item" data-open="${esc(c.id)}">${s.time?'<time>'+clock(s.time)+'</time>':''}<div><h3>${parties(c)}</h3><p class="mut">${meta(c)}</p>${versus(c)}${s.note||s.naaba?'<p class="todo">'+esc(s.note)+naaba(s)+'</p>':''}</div></button>`).join('')
    ||`<div class="empty"><h3>لا توجد جلسات في هذا اليوم</h3><p class="mut">${cases.length?'اضغط الزر أعلاه واكتب اسم أحد الأطراف.':'أدخل معلومات القضية مرة واحدة، وبعدها يكفي اسم أحد الأطراف لكل جلسة.</p><button class="main" data-new>+ قضية جديدة</button><p>'}</p> ${sampleBtn()}</div>`;
  $('d-add').hidden=!ready||!cases.length;
  renderSearch();if(openId)renderView();if($('hearing').open)renderPick();
}
function renderSearch(){
  const words=norm($('q').value).split(' ').filter(Boolean),w=$('q-in').value,st=$('q-st').value,from=$('q-from').value,to=$('q-to').value,today=iso(new Date());
  const inside=c=>norm((w==='name'?[c.plaintiff,c.defendant,c.name,c.client,c.opponent]:w?[c[w]]:[...SEARCH.map(k=>c[k]),...ses(c).flatMap(s=>[s.note,s.naaba&&'إنابة'])]).join(' '));
  const res=cases.filter(c=>{const t=inside(c);return words.every(x=>t.includes(x))&&(!st||c.status===st)&&(!(from||to)||ses(c).some(s=>(!from||s.date>=from)&&(!to||s.date<=to)))})
    .map(c=>({c,next:ses(c).find(s=>s.date>=today),last:ses(c).at(-1)}))
    .sort((a,b)=>(a.next?.date||'9999').localeCompare(b.next?.date||'9999')||title(a.c).localeCompare(title(b.c),'ar'));
  $('q-sum').textContent=ready?(res.length?plural(res.length,'قضية واحدة','قضيتان','قضايا','قضية'):'لا نتائج'):'';
  $('q-clear').hidden=!(words.length||w||st||from||to);
  $('q-list').innerHTML=res.map(({c,next,last})=>`<button class="item" data-open="${esc(c.id)}"><div><h3>${parties(c)}</h3><p class="mut">${meta(c)}</p><p>${c.status==='منتهية'?'منتهية':next?'الجلسة القادمة: '+fFull(next.date):last?'آخر جلسة: '+fFull(last.date):'لا توجد جلسات'}</p></div></button>`).join('')
    ||(ready?`<div class="empty"><h3>${cases.length?'لا توجد قضية تطابق البحث':'لم تُضف أي قضية بعد'}</h3><p class="mut">${cases.length?'جرّب كلمة أقصر أو وسّع التاريخ.':'ستظهر قضاياك هنا بعد إضافتها.'}</p>${sampleBtn()}</div>`:'');
}
function renderView(){
  const c=cases.find(x=>x.id===openId);if(!c){$('view').close();return}
  const today=iso(new Date());$('v-name').textContent=title(c);
  $('v-info').innerHTML=[...SIDES.map(([k,l])=>[l,k]),['الموكّل','client'],['الخصم','opponent'],['اسم الدعوى','type'],['المحكمة','court'],['القاضي','judge'],['وكيل الخصم','opponentLawyer'],['رقم القضية','number'],['الحالة','status'],['التفاصيل','notes']].filter(r=>c[r[1]]).map(([l,k])=>`<dt>${l}</dt><dd><bdi>${esc(c[k])}</bdi>${c.clientSide===k?'<span class="tag">الموكّل</span>':''}</dd>`).join('');
  $('v-ses').innerHTML=ses(c).map(s=>`<li class="${s.date<today?'past':''}"><b>${esc(fFull(s.date))}${s.time?'، '+clock(s.time):''}</b>${naaba(s)}${s.note?'<br>'+esc(s.note):''}</li>`).join('')||'<li class="mut">لا توجد جلسات</li>';
}
function openCase(id){openId=id;$('add-ses').reset();fillLists();renderView();if(!$('view').open)$('view').showModal();$('view').scrollTop=0}

/* ---------- إضافة جلسة لقضية موجودة: اسم أحد الأطراف يكفي ---------- */
let pickId=null;
function renderPick(){
  const words=norm($('h-q').value).split(' ').filter(Boolean),done=c=>c.status==='منتهية';
  const hits=cases.filter(c=>{const t=norm([c.plaintiff,c.defendant,c.name,c.client,c.opponent,c.number].join(' '));return words.every(x=>t.includes(x))})
    .sort((a,b)=>done(a)-done(b)||title(a).localeCompare(title(b),'ar'));
  $('h-list').innerHTML=hits.slice(0,30).map(c=>`<button class="item" data-pick="${esc(c.id)}"><div><h3>${parties(c)}</h3><p class="mut">${meta(c)}${done(c)?'<span class="tag">منتهية</span>':''}</p></div></button>`).join('')
    ||'<div class="empty"><h3>لا توجد قضية بهذا الاسم</h3><p class="mut">أضفها كقضية جديدة، ومعلوماتها تُدخل مرة واحدة فقط.</p></div>';
}
function openHearing(){pickId=null;$('h-form').reset();$('h-q').value='';$('h-pick').hidden=false;$('h-form').hidden=true;
  $('h-title').textContent='جلسة '+fFull(sel);renderPick();$('hearing').showModal();$('h-q').focus()}
function pick(id){const c=cases.find(x=>x.id===id);if(!c)return;pickId=id;fillLists();
  const last=ses(c).at(-1);
  $('h-case').innerHTML=`<h3>${parties(c)}</h3><p class="mut">${meta(c)}</p>${versus(c)}${last?'<p class="mut">آخر جلسة: '+esc(fFull(last.date))+(last.note?'، '+esc(last.note):'')+'</p>':''}`;
  $('h-date').value=sel;$('h-msg').hidden=true;$('h-pick').hidden=true;$('h-form').hidden=false;$('hearing').scrollTop=0;$('h-note').focus()}
$('d-add').onclick=openHearing;$('h-close').onclick=()=>$('hearing').close();$('h-q').addEventListener('input',renderPick);
$('h-back').onclick=()=>{$('h-pick').hidden=false;$('h-form').hidden=true;$('h-q').focus()};
$('h-new').onclick=()=>{const plaintiff=$('h-q').value.trim();$('hearing').close();openForm(null,{plaintiff,sessions:[{date:sel}]})};
$('h-list').onclick=e=>{const b=e.target.closest('[data-pick]');if(b)pick(b.dataset.pick)};
$('h-form').onsubmit=async e=>{e.preventDefault();const c=cases.find(x=>x.id===pickId),bad=m=>{$('h-msg').textContent=m;$('h-msg').hidden=false};
  if(!c)return bad('هذه القضية لم تعد موجودة.');
  const s={date:$('h-date').value,time:$('h-time').value,note:$('h-note').value.trim(),naaba:$('h-naaba').checked};
  if(!s.date)return bad('حدّد تاريخ الجلسة.');
  if(ses(c).some(x=>x.date===s.date&&(x.time||'')===s.time))return bad('هذه القضية مسجّلة في هذا اليوم. افتحها من الأجندة لتعديلها.');
  $('h-save').disabled=true;
  try{await store.put({...c,sessions:[...(c.sessions||[]),s]});$('hearing').close();sel=s.date;month=sel.slice(0,7);render();toast('أُضيفت الجلسة')}
  catch{bad('لم تُحفظ الجلسة. تأكد من الاتصال ثم حاول مرة أخرى.')}
  $('h-save').disabled=false};

/* ---------- النموذج ---------- */
function sesRow(s={}){const d=document.createElement('div');d.className='ses';
  d.innerHTML='<label>التاريخ<input type="date" data-k="date"></label><label>الساعة<input type="time" data-k="time"></label><label class="w">الإجراء المطلوب<input data-k="note" list="actions" autocomplete="off"></label><label class="w chk"><input type="checkbox" data-k="naaba">فيها إنابة</label><button type="button">حذف الجلسة</button>';
  d.querySelectorAll('[data-k]').forEach(i=>i.type==='checkbox'?i.checked=!!s[i.dataset.k]:i.value=s[i.dataset.k]||'');d.querySelector('button').onclick=()=>d.remove();$('f-ses').append(d)}
function readForm(){const o={};for(const k of FIELDS)o[k]=$('f-'+k).value.trim();
  o.sessions=[...$('f-ses').children].map(r=>Object.fromEntries([...r.querySelectorAll('[data-k]')].map(i=>[i.dataset.k,i.type==='checkbox'?i.checked:i.value.trim()])));return o}
function fillLists(){const used=k=>cases.map(x=>x[k]);
  for(const[l,v]of[['courts',[...used('court'),...COURTS]],['judges',used('judge')],['lawyers',used('opponentLawyer')],['types',[...used('type'),...TYPES]],['actions',[...ACTIONS,...cases.flatMap(c=>ses(c).map(s=>s.note))]]])
    $(l).innerHTML=[...new Set(v.filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join('')}
function openForm(id,draft){
  editId=id||null;const c=draft||cases.find(x=>x.id===id)||{status:'جارية',sessions:[{date:sel}]};
  $('e-title').textContent=id?'تعديل القضية':'قضية جديدة';$('f-err').hidden=true;
  for(const k of FIELDS)$('f-'+k).value=c[k]||(k==='status'?'جارية':'');
  $('f-more').open=!!(id&&['number','notes'].some(k=>c[k]));$('f-ses').innerHTML='';(draft?c.sessions:ses(c)).forEach(sesRow);
  fillLists();
  $('edit').showModal();$('edit').scrollTop=0}
const fail=m=>{$('f-err').textContent=m;$('f-err').hidden=false;$('f-err').scrollIntoView({block:'center'})};
$('form').onsubmit=async e=>{e.preventDefault();
  if(!store)return fail('الأجندة ما زالت تُفتح. حاول بعد لحظات.');
  const o=readForm(),old=cases.find(x=>x.id===editId);
  if(!o.plaintiff&&!o.defendant&&!old?.name){fail('اكتب اسم المدعي أو المدعى عليه.');$('f-plaintiff').focus();return}
  if(o.clientSide&&!o[o.clientSide])return fail('اكتب اسم الموكّل، أو غيّر اختيار الموكّل.');
  if(o.sessions.some(s=>!s.date&&(s.time||s.note||s.naaba)))return fail('توجد جلسة بلا تاريخ. حدّد تاريخها أو احذفها.');
  o.sessions=o.sessions.filter(s=>s.date);
  $('f-save').disabled=true;
  try{await store.put({...(old||{id:newId(),created:Date.now()}),...o});$('edit').close();
    if(!old&&o.sessions[0]&&tab==='day'){sel=o.sessions[0].date;month=sel.slice(0,7);render()}toast('حُفظت القضية')}
  catch{fail('لم تُحفظ القضية. تأكد من الاتصال ثم حاول مرة أخرى.')}
  $('f-save').disabled=false};
const newId=()=>'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
$('add-ses').onsubmit=async e=>{e.preventDefault();const c=cases.find(x=>x.id===openId);if(!c)return;
  const s={date:$('a-date').value,time:$('a-time').value,note:$('a-note').value.trim(),naaba:$('a-naaba').checked};
  try{await store.put({...c,sessions:[...(c.sessions||[]),s]});$('add-ses').reset();toast('أُضيفت الجلسة')}catch{toast('لم تُحفظ الجلسة. حاول مرة أخرى.')}};
let undo=null,tt;
function toast(m,u){clearTimeout(tt);undo=u||null;$('t-msg').textContent=m;$('t-undo').hidden=!u;const t=$('toast');
  if(t.showPopover){if(t.matches(':popover-open'))t.hidePopover();t.showPopover()}else t.classList.add('on');
  tt=setTimeout(hideToast,u?8000:3000)}
function hideToast(){const t=$('toast');if(t.hidePopover){if(t.matches(':popover-open'))t.hidePopover()}else t.classList.remove('on')}
$('t-undo').onclick=async()=>{const u=undo;hideToast();try{await u?.()}catch{toast('تعذّر التراجع. حاول مرة أخرى.',u)}};
$('v-del').onclick=async()=>{const c=cases.find(x=>x.id===openId);if(!c)return;
  try{await store.del(c.id);$('view').close();toast('حُذفت القضية',()=>store.put(c))}catch{toast('لم تُحذف القضية. حاول مرة أخرى.')}};

/* ---------- بيانات تجريبية (تُضاف عند الطلب فقط) ---------- */
async function addSamples(){const at=n=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)};
  const mk=(plaintiff,defendant,clientSide,type,court,judge,opponentLawyer,...s)=>({id:newId(),created:Date.now(),sample:true,status:'جارية',plaintiff,defendant,clientSide,type,court,judge,opponentLawyer,number:'',notes:'',sessions:s.map(([d,time,note,naaba=false])=>({date:at(d),time,note,naaba}))});
  const a=[mk('مدعية تجريبية','مدعى عليه تجريبي','plaintiff','نفقة زوجة','محكمة شرعية (مثال)','أحمد (مثال)','محامٍ تجريبي',[-14,'','الدور للخصم'],[0,'09:30','للتدقيق',true]),
    mk('طرف أول (مثال)','طرف ثانٍ (مثال)','defendant','مشاهدة','محكمة شرعية (مثال)','ليلى (مثال)','محامية تجريبية',[0,'','الدور لنا'],[12,'10:00','تدقيق شهادة الشهود']),
    mk('مدعٍ تجريبي','مدعى عليها تجريبية','plaintiff','حجر','محكمة شرعية (مثال)','أحمد (مثال)','',[3,'','انتظار ورود بيّنة خطية'])];
  try{for(const c of a)await store.put(c)}catch{toast('لم تُضف البيانات التجريبية. حاول مرة أخرى.')}}

/* ---------- الأزرار ---------- */
const go=t=>{tab=t;render();scrollTo(0,0)};
const move=n=>{const d=day(month+'-01');d.setMonth(d.getMonth()+n);month=iso(d).slice(0,7);render()};
$('tab-day').onclick=()=>go('day');$('tab-all').onclick=()=>go('all');$('new').onclick=()=>openForm();
const step=n=>{if(calOpen||wide.matches)return move(n);const d=day(sel);d.setDate(d.getDate()+7*n);sel=iso(d);month=sel.slice(0,7);render()};
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('month').onclick=()=>{calOpen=!calOpen;month=sel.slice(0,7);render()};wide.addEventListener('change',render);
$('go-today').onclick=()=>{sel=iso(new Date());month=sel.slice(0,7);render()};
$('v-close').onclick=()=>$('view').close();$('view').onclose=()=>openId=null;
$('v-edit').onclick=()=>{const i=openId;$('view').close();openForm(i)};
$('e-close').onclick=()=>$('edit').close();$('f-add').onclick=()=>sesRow();
for(const i of['q','q-in','q-st','q-from','q-to'])$(i).addEventListener('input',renderSearch);
$('q-clear').onclick=()=>{for(const i of['q','q-in','q-st','q-from','q-to'])$(i).value='';renderSearch();$('q').focus()};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-day],[data-open],[data-new],[data-sample],[data-clear]');if(!b)return;const d=b.dataset;
  if(d.day){calOpen=false;sel=d.day;month=sel.slice(0,7);render()}else if(d.open)openCase(d.open);else if('new'in d)openForm();
  else{b.disabled=true;if('sample'in d)await addSamples();else try{for(const c of cases.filter(c=>c.sample))await store.del(c.id)}catch{toast('لم يكتمل الحذف. حاول مرة أخرى.')}render()}});
if(online)gate('g-wait');
render();connect();
}
