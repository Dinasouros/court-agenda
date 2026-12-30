{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const day=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const fmt=o=>{const f=new Intl.DateTimeFormat('ar-JO-u-nu-latn-ca-gregory',o);return s=>f.format(typeof s==='string'?day(s):s)};
const fMonth=fmt({month:'long',year:'numeric'}),fDay=fmt({weekday:'long',day:'numeric',month:'long'}),fWeek=fmt({weekday:'long'}),fDate=fmt({day:'numeric',month:'long'}),fFull=fmt({weekday:'long',day:'numeric',month:'long',year:'numeric'});
const clock=t=>{if(!t)return'';const[h,m]=t.split(':');return(h%12||12)+':'+m+(h<12?' ص':' م')};
// توحيد الحروف: البحث عن "احمد" يجد "أحمد"
const norm=s=>String(s??'').toLowerCase().replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/\s+/g,' ').trim();
const plural=(n,one,two,few,many)=>n===1?one:n===2?two:n%100>2&&n%100<11?n+' '+few:n+' '+many;
const FIELDS=['plaintiff','defendant','clientSide','type','court','judge','opponentLawyer','number','status','closed','expert1','expert2','arbiter1','arbiter2','notes'];
// closed: تاريخ فصل القضية. kind: 'execution' للقضية التنفيذية، وغير موجود في غيرها
const exec=c=>c.kind==='execution'?'تنفيذية':'',kindType=c=>[exec(c),c.type].filter(Boolean).join(' · '),over=c=>c.status==='منتهية';
// name/client/opponent: قضايا النسخة الأولى فقط
const SEARCH=['plaintiff','defendant','type','court','judge','panel','opponentLawyer','number','status','expert1','expert2','arbiter1','arbiter2','notes','name','client','opponent'];
const SIDES=[['plaintiff','المدعي'],['defendant','المدعى عليه']];
// أسماء إضافية تظهر حقولها عند اختيار المربع فقط
const EXTRA=['arbiter','expert'];
// أول عشر محاكم بصياغة صاحب الأجندة، والباقي من دليل المحاكم الشرعية في momanilaw.com (56 محكمة، 12/2026). الحقل يقبل أي اسم.
const COURTS='عمان الشرعية / القضايا|عمان الجنوبية الشرعية|صويلح الشرعية|وادي السير الشرعية|ناعور الشرعية|عين الباشا الشرعية|سحاب الشرعية|الزرقاء الشرعية|الرصيفة الشرعية|اربد الشرعية|عمان الشرعية / التوثيقات|عمان الشرقية الشرعية|وادي السير الشرعية / التوثيقات|الموقر الشرعية|الجيزة الشرعية|السلط الشرعية|دير علا الشرعية|الشونة الجنوبية الشرعية|زي الشرعية|ماحص الشرعية|العارضة الشرعية|الأزرق الشرعية|الهاشمية الشرعية|مادبا الشرعية|ذيبان الشرعية|الرمثا الشرعية|لواء الكورة الشرعية|بني كنانة الشرعية|الشونة الشمالية الشرعية|المزار الشمالي الشرعية|الطيبة الشرعية|الوسطية الشرعية|بني عبيد الشرعية|جرش الشرعية|عجلون الشرعية|كفرنجة الشرعية|المفرق الشرعية|الخالدية الشرعية|صبحا الشرعية|الرويشد الشرعية|بلعما الشرعية|الكرك الشرعية|القصر الشرعية|المزار الجنوبي الشرعية|غور الصافي الشرعية|عي الشرعية|الطفيلة الشرعية|بصيرا الشرعية|الحسا الشرعية|معان الشرعية|الشوبك الشرعية|الحسينية الشرعية|البتراء الشرعية|الجفر الشرعية|العقبة الشرعية|القويرة الشرعية'.split('|').map(x=>'محكمة '+x);
const ACTIONS=['للتدقيق','الدور لنا','الدور للخصم','الدور للخصم (مهلة أخيرة)','استدعاء شهود','تدقيق شهادة الشهود','انتظار ورود بيّنة خطية','تأجيل للمصالحة'];
const title=c=>[c.plaintiff,c.defendant].filter(Boolean).join(' / ')||c.name||'قضية دون اسم';
const parties=c=>c.plaintiff||c.defendant?SIDES.filter(([k])=>c[k]).map(([k,l])=>`<span class="party${c.clientSide===k?' mine':''}"><small>${l}</small> <span><bdi>${esc(c[k])}</bdi>${c.clientSide===k?'<span class="tag">الموكّل</span>':''}</span></span>`).join(''):esc(title(c));
// الإنابة محفوظة في البيانات لكنها لا تظهر (طلب صاحب الأجندة)
const naaba=()=>'';
const ses=c=>[...(c.sessions||[])].filter(s=>s.date).sort((a,b)=>(a.date+(a.time||'99')).localeCompare(b.date+(b.time||'99')));

/* ---------- التخزين ----------
   The rest of the app uses only store.put(case) and store.del(id), and reads the `cases` array.
   With config.js filled in, cases live in Supabase behind a login. Otherwise they stay on the device. */
const KEY='court-agenda-cases';
const local={read(){try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return[]}},write(a){localStorage.setItem(KEY,JSON.stringify(a))}};
let cases=[],ready=false,store=null;
// shared: قضايا زملاء شاركونا يوماً (للقراءة وإضافة تأجيل فقط). shares: المشاركات من وإلى هذا الحساب
let shared=[],shares=[],profiles={},sharing=false;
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
      const rows=must(await sb.from('cases').select('user_id,id,data').order('id').range(from,from+size-1));
      if(me!==uid||turn!==loading)return;
      all.push(...rows);if(rows.length<size)break}
    cases=all.filter(r=>r.user_id===me).map(r=>({...r.data,id:r.id}));
    shared=all.filter(r=>r.user_id!==me).map(r=>({...r.data,id:r.id,_owner:r.user_id,_key:'s:'+r.user_id+':'+r.id}));
    const[m]=await Promise.all([loadMember(),loadShares(me,turn)]);if(me!==uid||turn!==loading)return;
    mem=m;if(!mem.active&&!cases.length)cases=demo();if(!mem.admin&&tab==='admin')tab='day';loadRequests();
    store=cloudStore;ready=true;render();
  }catch{if(me!==uid||turn!==loading)return;
    if(ready)toast('تعذّر تحديث القضايا. يُرجى التحقق من الاتصال بالإنترنت.');
    else{$('note').hidden=false;$('note').innerHTML='<span>تعذّر تحميل القضايا. يُرجى التحقق من الاتصال بالإنترنت.</span><button class="link" data-retry>إعادة المحاولة</button>'}}
}

// جداول المشاركة (sharing.sql). إذا لم تُنشأ بعد، تعمل الأجندة بدونها.
async function loadShares(me,turn){
  try{const[s,p]=await Promise.all([sb.from('shares').select('*'),sb.from('profiles').select('user_id,name,title')]);
    if(me!==uid||turn!==loading)return;shares=must(s);profiles=Object.fromEntries(must(p).map(x=>[x.user_id,x]));sharing=true}
  catch{shares=[];profiles={};sharing=false}}
// اسم المستخدم يُحفظ في Supabase بصيغة بريد داخلي لا يستقبل رسائل (.invalid نطاق محجوز). الحسابات القديمة تدخل ببريدها
const INNER='@agenda.invalid';
const loginId=v=>{v=v.trim().toLowerCase();return v.includes('@')?v:v+INNER};
const showId=v=>String(v||'').replace(INNER,'');
// رقم هاتف أردني اختياري للتواصل فقط (غير مؤكَّد)، يُحفظ في بيانات الحساب الخاصة لا في profiles
const digits=v=>String(v).replace(/[٠-٩]/g,x=>x.charCodeAt(0)-1632).replace(/[۰-۹]/g,x=>x.charCodeAt(0)-1776).replace(/\D/g,'');
const goodPhone=v=>/^07[789]\d{7}$/.test(v),BADPHONE='يُرجى إدخال رقم هاتف أردني صحيح من 10 أرقام.';
document.addEventListener('input',e=>{const i=e.target;if(!('phone'in i.dataset))return;
  const v=digits(i.value).replace(/^(00)?962(?=.)/,'0').replace(/^00/,'0').slice(0,10);if(v!==i.value)i.value=v});
const goodUser=v=>/^[a-z0-9](?:[a-z0-9]|[._-](?=[a-z0-9])){2,29}$/i.test(v);
const who=(id,mail)=>{const p=profiles[id];return(p&&[p.title,p.name].filter(Boolean).join(' '))||showId(mail)||'زميل'};
const shLabel=s=>who(s.colleague,s.colleague_email)+(s.court?' · '+s.court:'');
// حالة المشاركة (accept-share.sql): pending ثم accepted أو declined، وstopped بعد الإيقاف. قبل تشغيل الملف كلها مقبولة
const stat=s=>s.status||'accepted',WAIT={pending:' · بانتظار القبول',declined:' · لم تُقبل'};
const outBar=s=>`<div class="shbar"><span>مشاركة مع <b>${esc(shLabel(s))}</b>${WAIT[stat(s)]||''}</span><button type="button" data-unshare="${esc(s.id)}">${stat(s)==='accepted'?'إيقاف':'إزالة'}</button></div>`;
const ansBtns=ids=>`<span class="ans"><button type="button" class="main" data-ans="${esc(ids.join())}">قبول</button><button type="button" data-ans="${esc(ids.join())}" data-no>رفض</button></span>`;
const ownerName=c=>{const s=shares.find(x=>x.owner===c._owner);return who(c._owner,s?.owner_email)};

/* ---------- الدخول ---------- */
// عين مفتوحة = كلمة المرور ظاهرة، وعين مشطوبة = مخفية
function eye(b,on){b.setAttribute('aria-label',on?'إخفاء كلمة المرور':'إظهار كلمة المرور');b.setAttribute('aria-pressed',on);
  b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${on?'':'<path d="M4 3l16 18"/>'}</svg>`}
function gate(name){ // null = الأجندة مفتوحة
  document.body.classList.toggle('locked',!!name);$('gate').hidden=!name;
  for(const i of['g-wait','login','signup','passform'])$(i).hidden=i!==name;
  for(const i of['l-pass','s-pass','s-pass2','p-old','p-new','p-new2']){$(i).value='';$(i).type='password'}
  document.querySelectorAll('[data-show]').forEach(b=>eye(b,false));
  for(const i of['l-msg','s-msg','p-msg'])$(i).hidden=true}
const say=(i,m,good)=>{$(i).textContent=m;$(i).className=good?'ok':'err';$(i).hidden=false};
const TAKEN='اسم المستخدم محجوز. يُرجى اختيار اسم آخر، أو تسجيل الدخول إذا كان هذا حسابك.',BADUSER='يُرجى إدخال اسم مستخدم من 3 أحرف إنجليزية أو أرقام على الأقل، من دون مسافات.',NOMATCH='كلمتا المرور غير متطابقتين.';
const NAMES=['s-n1','s-n2','s-n3','s-n4'],MINE=['m-n1','m-n2','m-n3','m-n4'];
const readName=ids=>ids.map(i=>$(i).value.trim().replace(/\s+/g,' '));
const badName=four=>four.some(x=>!x)?'يُرجى إدخال الاسم الرباعي كاملاً.':four.some(x=>!/^[\u0621-\u0652\u0671][\u0621-\u0652\u0671 -]+$/.test(x))?'يُرجى كتابة الاسم باللغة العربية.':'';
// الاسم محفوظ نصاً واحداً؛ يُوزَّع على الخانات الأربع مع إبقاء الأسماء المركبة معاً (عبد الرحمن، نور الدين، أبو زيد)
const splitName=s=>{const w=[];for(const x of String(s||'').split(/\s+/).filter(Boolean)){if(w.length&&(/(^|\s)(عبد|[أا]بو|[آا]ل|بن|ابن)$/.test(w.at(-1))||/^(الدين|الله)$/.test(x)))w[w.length-1]+=' '+x;else w.push(x)}
  return w.length>3?[...w.slice(0,3),w.slice(3).join(' ')]:[w[0]||'',w.length>2?w[1]:'','',w.length>1?w.at(-1):'']};
const why=e=>({invalid_credentials:'اسم المستخدم أو كلمة المرور غير صحيحة.',email_not_confirmed:'لم يُفعَّل هذا الحساب بعد.',user_banned:'هذا الحساب موقوف.',
  user_already_exists:TAKEN,email_exists:TAKEN,signup_disabled:'إنشاء الحسابات غير متاح حالياً.',
  email_address_invalid:BADUSER,validation_failed:BADUSER,
  same_password:'يُرجى اختيار كلمة مرور مختلفة عن الحالية.',weak_password:'كلمة المرور ضعيفة. يُرجى اختيار كلمة مرور أطول وأكثر تعقيداً.'})[e?.code]
  ||(e?.status===429?'تم تجاوز عدد المحاولات المسموح به. يُرجى الانتظار قليلاً ثم المحاولة مرة أخرى.':'تعذّر الاتصال. يُرجى المحاولة مرة أخرى.');
function openPass(){gate('passform');$('p-old-l').hidden=recovering;$('p-cancel').hidden=recovering}
let myId='',myPhone='';
function onAuth(event,session){
  if(event==='PASSWORD_RECOVERY')recovering=true;
  const next=session?.user?.id||null;
  if(!next){
    uid=null;recovering=false;mem={active:true};reqs=[];if(tab==='admin'||tab==='people')tab='day';person=null;$('p-list').innerHTML=$('n-list').innerHTML=$('n-title').textContent='';$('j-payer').value='';clearProof();cases=[];shared=[];shares=[];profiles={};sharing=false;ready=false;store=null;loading=null;
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    hideToast();$('form').reset();$('h-form').reset();$('h-q').value='';$('q-num').value='';for(const i of['sheet','f-ses','h-list','h-case','v-name','v-info','v-ses','courts','judges','lawyers','types','actions'])$(i).innerHTML='';$('q').value='';$('m-user').textContent='';for(const i of['p-user','l-user','s-user','s-title','s-phone','m-phone','m-titl',...NAMES,...MINE])$(i).value='';
    $('note').textContent='جارٍ تحميل الأجندة…';render();
    if($('login').hidden)gate('login');return}
  const fresh=next!==uid;uid=next;myId=session.user.email||'';myPhone=String(session.user.user_metadata?.phone||'');$('m-user').textContent=$('p-user').value=showId(myId);$('me').hidden=false;
  if(recovering)openPass();else if(fresh)gate(null);
  if(fresh){cases=[];ready=false;store=null;render();load()}
}
// "البقاء مسجَّل الدخول": عند إلغائه تُحفظ الجلسة في sessionStorage فتنتهي بإغلاق المتصفح
let stay=true;try{stay=localStorage.getItem('stay')!=='0'}catch{}
$('l-stay').checked=stay;$('l-stay').onchange=()=>{stay=$('l-stay').checked;try{localStorage.setItem('stay',stay?'1':'0')}catch{}};
const vault={getItem:k=>sessionStorage.getItem(k)??localStorage.getItem(k),
  setItem:(k,v)=>{(stay?sessionStorage:localStorage).removeItem(k);(stay?localStorage:sessionStorage).setItem(k,v)},
  removeItem:k=>{sessionStorage.removeItem(k);localStorage.removeItem(k)}};
function connect(){
  if(!online)return useLocal();
  if(window.top!==window.self){$('g-wait').textContent='يُرجى فتح الأجندة في نافذة مستقلة.';return}
  const badLink=/error(_code)?=/.test(location.hash);
  sb=supabase.createClient(CFG.url,CFG.key,{auth:{storage:vault}});
  // setTimeout: لا يجوز استدعاء Supabase من داخل هذا الحدث مباشرة
  sb.auth.onAuthStateChange((e,s)=>setTimeout(()=>{onAuth(e,s);
    if(badLink&&e==='INITIAL_SESSION'&&!s){history.replaceState(null,'',location.pathname);say('l-msg','انتهت صلاحية الرابط. يُرجى طلب رابط جديد.')}},0));
  // زر إنشاء الحساب يظهر فقط ما دام التسجيل مفتوحاً في Supabase
  fetch(CFG.url+'/auth/v1/settings',{headers:{apikey:CFG.key}}).then(r=>r.json()).then(s=>{$('l-new').hidden=s.disable_signup!==false}).catch(()=>{});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&uid&&ready)load()});
}
async function busy(btn,f){$(btn).disabled=true;try{await f()}finally{$(btn).disabled=false}}
$('login').onsubmit=e=>{e.preventDefault();const user=$('l-user').value.trim(),password=$('l-pass').value;
  if(!user||!password)return say('l-msg','يُرجى إدخال اسم المستخدم وكلمة المرور.');
  busy('l-go',async()=>{try{must(await sb.auth.signInWithPassword({email:loginId(user),password}))}catch(x){say('l-msg',why(x))}})};
// تاريخ آخر صيغة للشروط، يُحفظ مع الحساب عند الموافقة. وضع العلامة يفتح الشروط، والموافقة من زر في آخرها
const TERMS='2026-12-30';
const openTerms=ask=>{$('pv-ok').hidden=!ask;$('privacy').showModal();$('privacy').scrollTop=0};
$('s-agree').onclick=e=>{if(e.target.checked){e.preventDefault();openTerms(true)}};
$('pv-ok').onclick=()=>{$('privacy').close();$('s-agree').checked=true;$('s-msg').hidden=true};
$('l-new').onclick=()=>{$('s-agree').checked=false;gate('signup');$('s-user').focus()};
$('s-back').onclick=()=>gate('login');
$('signup').onsubmit=e=>{e.preventDefault();const user=$('s-user').value.trim(),password=$('s-pass').value;
  if(!goodUser(user))return say('s-msg',BADUSER);
  if(password.length<10)return say('s-msg','يجب ألا تقل كلمة المرور عن 10 أحرف.');
  if(password!==$('s-pass2').value)return say('s-msg',NOMATCH);
  const four=readName(NAMES),name=four.join(' '),titl=$('s-title').value.trim(),wrong=badName(four);
  if(wrong)return say('s-msg',wrong);
  const phone=$('s-phone').value;
  if(!goodPhone(phone))return say('s-msg',BADPHONE);
  if(!$('s-agree').checked)return say('s-msg','يُرجى قراءة شروط الاستخدام والخصوصية والموافقة عليها.');
  busy('s-go',async()=>{try{const{session}=must(await sb.auth.signUp({email:loginId(user),password,options:{data:{phone,terms:TERMS}}}));
    if(session)await sb.from('profiles').upsert({user_id:session.user.id,name:name.slice(0,80),title:titl.slice(0,20)}).then(()=>{},()=>{});
    if(!session)say('s-msg','إنشاء الحسابات غير متاح حالياً. يُرجى المحاولة لاحقاً.')}catch(x){say('s-msg',why(x))}})};
$('l-forgot').onclick=()=>{const email=$('l-user').value.trim();
  if(!email.includes('@'))return say('l-msg','لإعادة تعيين كلمة المرور، يُرجى التواصل مع إدارة الأجندة وتزويدها باسم المستخدم.');
  busy('l-forgot',async()=>{try{must(await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname}));
    say('l-msg','إذا كان البريد الإلكتروني مسجَّلاً، فستصلك رسالة تتضمن رابطاً لتعيين كلمة مرور جديدة.',true)}catch(x){say('l-msg',why(x))}})};
$('passform').onsubmit=e=>{e.preventDefault();const old=$('p-old').value,password=$('p-new').value;
  if(!recovering&&!old)return say('p-msg','يُرجى إدخال كلمة المرور الحالية.');
  if(password.length<10)return say('p-msg','يجب ألا تقل كلمة المرور عن 10 أحرف.');
  if(password!==$('p-new2').value)return say('p-msg',NOMATCH);
  busy('p-go',async()=>{try{
    if(!recovering)must(await sb.auth.signInWithPassword({email:myId,password:old}));
    must(await sb.auth.updateUser({password}));
    recovering=false;gate(null);toast('تم تغيير كلمة المرور');
    sb.auth.signOut({scope:'others'}).catch(()=>{});
  }catch(x){say('p-msg',x?.code==='invalid_credentials'?'كلمة المرور الحالية غير صحيحة.':why(x))}})};
$('p-cancel').onclick=()=>gate(null);
$('me').onclick=()=>{const p=profiles[uid]||{};splitName(p.name).forEach((x,i)=>$(MINE[i]).value=x);$('m-titl').value=p.title||'';$('m-phone').value=myPhone;$('m-msg').hidden=true;$('prof').hidden=!sharing;$('account').showModal()};
$('prof').onsubmit=e=>{e.preventDefault();const four=readName(MINE),name=four.filter(Boolean).join(' '),title=$('m-titl').value.trim().slice(0,20);
  const phone=$('m-phone').value;
  // الحسابات القديمة: لا يُطلب إكمال الاسم إلا عند تعديله
  const old=(profiles[uid]?.name||'').trim().replace(/\s+/g,' '),wrong=name&&name===old?'':badName(four);
  if(wrong)return say('m-msg',wrong);
  if(!goodPhone(phone))return say('m-msg',BADPHONE);
  busy('m-save',async()=>{try{must(await sb.from('profiles').upsert({user_id:uid,name,title,updated_at:new Date().toISOString()}));profiles[uid]={user_id:uid,name,title};if(phone!==myPhone){must(await sb.auth.updateUser({data:{phone}}));myPhone=phone}say('m-msg','تم الحفظ.',true)}catch{say('m-msg','تعذّر الحفظ. يُرجى التحقق من الاتصال بالإنترنت.')}})};$('m-close').onclick=()=>$('account').close();
$('m-pass').onclick=()=>{$('account').close();openPass()};
$('m-out').onclick=()=>busy('m-out',async()=>{try{must(await sb.auth.signOut({scope:'local'}))}catch{toast('تعذّر تسجيل الخروج. يُرجى التحقق من الاتصال بالإنترنت.')}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-show],[data-retry]');if(!b)return;
  if(b.dataset.show){const i=$(b.dataset.show),on=i.type==='password';i.type=on?'text':'password';eye(b,on)}else load()});

/* ---------- العضوية (membership.sql) ----------
   غير العضو يتصفح فقط، وقاعدة البيانات نفسها ترفض الحفظ. إذا لم يُشغَّل الملف بعد فالجميع أعضاء. */
let mem={active:true};
const JOIN=CFG.join||{};
// "تواصل معنا": يظهر في الدخول والحساب والعضوية عند وضع رقم في config.js
if(/^\d{8,15}$/.test(JOIN.support||''))for(const x of document.querySelectorAll('.contact')){x.hidden=false;x.querySelector('[data-call]').href='tel:'+JOIN.support.replace(/^962/,'0');x.querySelector('[data-wa]').href='https://wa.me/'+JOIN.support}
async function loadMember(){const{data,error}=await sb.rpc('membership');return error||!data?{active:true}:data}
const demo=()=>{const at=n=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)},c=(id,plaintiff,defendant,clientSide,type,court,judge,number,...s)=>({id:'demo'+id,demo:true,plaintiff,defendant,clientSide,type,court,judge,number,status:'جارية',sessions:s.map(([n,time,note])=>({date:at(n),time,note}))});return[
  c(1,'هالة سالم','سامي ناصر','plaintiff','نفقة زوجة','محكمة صويلح الشرعية','سمير','55/2026',[-20,'','الدور للخصم'],[0,'09:30','للتدقيق']),
  c(2,'دينا فارس','زيد فارس','defendant','مشاهدة','محكمة صويلح الشرعية','سمير','71/2026',[-9,'','استدعاء شهود'],[0,'10:15','الدور لنا']),
  c(3,'ماجد يوسف','رنا خليل','plaintiff','شقاق ونزاع','محكمة عمان الشرعية','كمال','94/2026',[0,'12:00','تقديم مذكرة'],[2,'09:00','للتبليغ'])]};
// true = الميزة للأعضاء فقط، وفُتحت نافذة الانضمام
const blocked=()=>{if(mem.active)return false;openJoin();return true};
function renderJoin(){
  $('joinbar').hidden=!ready||mem.active||tab==='admin';
  $('joinbar').innerHTML=mem.active?'':`<span>${mem.requested?'<b>طلبك قيد المراجعة</b> سيُفعَّل حسابك بعد التحقق من وصول المبلغ.':mem.declined?'<b>تعذّر العثور على الحوالة</b> يُرجى التحقق من الاسم وإعادة إرسال الطلب.':'<b>وضع التصفّح</b> '+(cases.some(c=>c.demo)?'القضايا المعروضة أمثلة توضيحية.':'الإضافة والتعديل متاحان للأعضاء فقط.')}</span><button class="main" data-join>${mem.requested?'التفاصيل':'انضم لتصبح عضواً'}</button>`;
  const open=!!JOIN.cliq;$('j-soon').hidden=open||mem.requested;$('j-form').hidden=!open||mem.requested;$('j-done').hidden=!mem.requested;$('j-no').hidden=!mem.declined;
  $('j-title').textContent=mem.requested?'طلب العضوية':'انضم لتصبح عضواً';
  $('j-price').textContent=[JOIN.price,JOIN.period].filter(Boolean).join('، ');$('j-cliq').textContent=JOIN.cliq||'';
  $('j-has').hidden=!mem.proof;$('j-later').parentElement.querySelector('b').textContent=mem.proof?'استبدال الصورة':'إرفاق صورة إثبات التحويل (اختياري)';
  // وعد البريد يظهر فقط بعد تشغيل إرسال الرسائل فعلاً
  for(const x of document.querySelectorAll('.j-time'))x.textContent='قد تستغرق مراجعة الطلب مدة تصل إلى 24 ساعة. '+(JOIN.email&&!myId.endsWith(INNER)?'سيصلك إشعار بالبريد الإلكتروني فور البتّ فيه.':'ستظهر النتيجة هنا عند فتح الأجندة.');
  $('j-help').hidden=!JOIN.support;
  if(mem.active&&$('join').open){$('join').close();toast('تم تفعيل حسابك. أهلاً بك')}}
// تُصغَّر الصورة على الجهاز وتُحفظ JPEG، فلا تنتقل معها بيانات الموقع أو الجهاز
async function shrink(file){const b=await createImageBitmap(file);
  for(const[max,q]of[[1600,.8],[1200,.7],[900,.6]]){const k=Math.min(1,max/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(b.width*k));c.height=Math.max(1,Math.round(b.height*k));
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);const u=c.toDataURL('image/jpeg',q);if(u.length<880000)return u}
  throw Error('big')}
let proof=null;
function clearProof(){proof=null;for(const i of['j-proof','j-later']){$(i).value='';$(i+'-n').textContent='اختيار صورة'}$('j-msg2').hidden=true}
const BADPIC='تعذّر فتح الصورة. يُرجى اختيار صورة أخرى.';
$('j-proof').onchange=async()=>{const f=$('j-proof').files[0];proof=null;$('j-msg').hidden=true;$('j-proof-n').textContent='اختيار صورة';if(!f)return;
  try{proof=await shrink(f);$('j-proof-n').textContent='تم اختيار الصورة'}catch{$('j-proof').value='';say('j-msg',BADPIC)}};
$('j-later').onchange=async()=>{const f=$('j-later').files[0];$('j-msg2').hidden=true;if(!f)return;let p;
  try{p=await shrink(f)}catch{$('j-later').value='';return say('j-msg2',BADPIC)}
  busy('j-later',async()=>{try{must(await sb.rpc('add_proof',{p_proof:p}));mem={...mem,proof:true};clearProof();render()}catch{$('j-later').value='';say('j-msg2','تعذّر إرفاق الصورة. يُرجى المحاولة مرة أخرى.')}})};
$('pr-close').onclick=()=>$('proof').close();$('proof').onclose=()=>$('pr-img').removeAttribute('src');
function openJoin(){$('j-msg').hidden=true;if(!$('j-payer').value)$('j-payer').value=profiles[uid]?.name||'';renderJoin();if(!$('join').open)$('join').showModal()}
$('j-close').onclick=()=>$('join').close();
$('j-copy').onclick=async()=>{try{await navigator.clipboard.writeText(JOIN.cliq);toast('تم نسخ الاسم')}catch{toast('تعذّر النسخ. يُرجى نسخ الاسم يدوياً.')}};
$('j-form').onsubmit=e=>{e.preventDefault();const p=$('j-payer').value.trim();
  if(p.length<2)return say('j-msg','يُرجى إدخال اسم صاحب الحساب المحوِّل.');
  busy('j-go',async()=>{try{must(await sb.rpc('request_join',{p_payer:p}));let has=false,lost=false;if(proof){const{error}=await sb.rpc('add_proof',{p_proof:proof});has=!error;lost=!!error}
    mem={...mem,requested:true,declined:false,proof:has};clearProof();render();if(lost)say('j-msg2','تم استلام الطلب، وتعذّر إرفاق الصورة. يُرجى إرفاقها من جديد.')}catch{say('j-msg','تعذّر إرسال الطلب. يُرجى التحقق من الاتصال بالإنترنت ثم المحاولة مرة أخرى.')}})};
// صفحة المشرف: تظهر لمن أُضيف في جدول admins فقط، وقاعدة البيانات تتحقق منه أيضاً
let reqs=[];
async function loadRequests(){if(!mem.admin){reqs=[];return}const me=uid;
  try{const r=must(await sb.rpc('list_join_requests'));if(me!==uid)return;reqs=r}catch{if(me!==uid)return;reqs=null}renderAdmin()}
function renderAdmin(){$('tab-admin').hidden=!ready||!mem.admin;$('t-adm').textContent='الطلبات'+(reqs?.length?' ('+reqs.length+')':'');
  $('m-list').innerHTML=!mem.admin?'':!reqs?'<div class="empty"><p>تعذّر تحميل الطلبات.</p><button data-reqs>إعادة المحاولة</button></div>'
    :reqs.map(x=>`<section class="court rq"><p class="n">${esc(x.payer)}</p><p class="mut">اسم المحوِّل</p><dl>${x.name?`<dt>صاحب الحساب</dt><dd>${esc(x.name)}</dd>`:''}<dt>اسم المستخدم</dt><dd><bdi>${esc(showId(x.email))}</bdi></dd>${/^07\d{8}$/.test(x.phone||'')?`<dt>رقم الهاتف</dt><dd><a href="tel:${x.phone}"><bdi>${x.phone}</bdi></a></dd>`:''}<dt>تاريخ الطلب</dt><dd>${esc(fFull(new Date(x.created_at)))}</dd></dl>${x.has_proof?`<button class="sec wide pv" data-proof="${esc(x.user_id)}">عرض إثبات التحويل</button>`:'<p class="mut pv">لم يُرفق إثبات تحويل.</p>'}<div class="rqb"><button class="main" data-activate="${esc(x.user_id)}">تفعيل</button><button class="sec" data-decline="${esc(x.user_id)}">رفض</button></div></section>`).join('')||'<div class="empty"><p>لا توجد طلبات جديدة.</p></div>'}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-join],[data-activate],[data-decline],[data-reqs],[data-proof]');if(!b)return;const d=b.dataset;
  if('join'in d)return openJoin();if('reqs'in d)return loadRequests();
  if(d.proof){b.disabled=true;try{const u=must(await sb.rpc('get_proof',{p_user:d.proof}));if(!/^data:image\/jpeg;base64,/.test(u||''))throw 0;$('pr-img').src=u;$('proof').showModal()}catch{toast('تعذّر تحميل الصورة. يُرجى المحاولة مرة أخرى.')}b.disabled=false;return}
  const yes=!!d.activate,user=d.activate||d.decline,mail=reqs?.find(x=>x.user_id===user)?.email||'';
  if(!d.sure){renderAdmin();const n=$('m-list').querySelector(`[data-${yes?'activate':'decline'}="${user}"]`);if(n){n.dataset.sure='1';n.textContent=yes?'تأكيد استلام المبلغ':'تأكيد الرفض'}return}
  b.disabled=true;let until=null;if(JOIN.months){const t=new Date();t.setMonth(t.getMonth()+JOIN.months);until=iso(t)}
  try{if(yes)must(await sb.rpc('activate_member',{p_user:user,p_until:until}));else must(await sb.rpc('decline_request',{p_user:user}));
    let m=yes?'تم تفعيل الحساب':'تم رفض الطلب';
    if(JOIN.email&&!mail.endsWith(INNER)){const{error}=await sb.functions.invoke('notify-member',{body:{user}});m+=error?'، وتعذّر إرسال رسالة البريد الإلكتروني':'، وتم إشعار صاحبه بالبريد الإلكتروني'}
    toast(m)}
  catch{toast('تعذّر إتمام العملية. تم تحديث القائمة، يُرجى المحاولة مرة أخرى.')}loadRequests()});

/* ---------- العرض ---------- */
let calOpen=false;
let tab='day',sel=iso(new Date()),month=sel.slice(0,7),openId=null,editId=null;
const hearings=()=>[...cases,...shared].flatMap(c=>ses(c).map(s=>({c,s})));
const find=id=>cases.find(x=>x.id===id)||shared.find(x=>x._key===id);
const top=(c,s)=>`<div class="head">${s?.time?'<time>'+clock(s.time)+'</time>':''}${kindType(c)?'<span class="kind">'+esc(kindType(c))+'</span>':''}${c.number?'<bdi>'+esc(c.number)+'</bdi>':''}</div>`;
const foot=c=>{const l=[c.court,c.judge&&'الهيئة: '+c.judge,c.opponentLawyer&&'وكيل الخصم: '+c.opponentLawyer].filter(Boolean);return l.length?'<p class="foot">'+l.map(x=>'<span>'+esc(x)+'</span>').join('')+'</p>':''};
const steps=c=>{const today=iso(new Date());return ses(c).map(s=>`<li class="step${s.date>=today?' next':''}"><strong>${esc(s.note)||'جلسة'}${naaba(s)}</strong>${esc(fFull(s.date))}${s.time?'، '+clock(s.time):''}${s.date>=today?'<span class="tag">قادمة</span>':''}${s.by?'<br><span class="from">أضافها '+esc(s.by)+'</span>':''}</li>`).join('')};
const timeline=c=>'<div class="hist">'+(steps(c).replaceAll('<li','<span').replaceAll('</li>','</span>')||'<p class="mut">لا توجد جلسات</p>')+'</div>';
function render(){
  const all=hearings(),today=iso(new Date());
  $('note').hidden=ready&&store!==localStore;
  if(ready&&store===localStore)$('note').innerHTML='<span>القضايا محفوظة على هذا الجهاز فقط.</span>';
  $('day-view').hidden=tab!=='day';$('all-view').hidden=tab!=='all';$('admin-view').hidden=tab!=='admin';$('people-view').hidden=tab!=='people';
  for(const t of['day','all','people','admin'])tab===t?$('tab-'+t).setAttribute('aria-current','page'):$('tab-'+t).removeAttribute('aria-current');
  const n={};for(const h of all)n[h.s.date]=(n[h.s.date]||0)+1;
  const first=day(month+'-01'),start=new Date(first);start.setDate(1-first.getDay());
  if(!calOpen){start.setTime(day(sel).getTime());start.setDate(start.getDate()-start.getDay())}
  const len=new Date(first.getFullYear(),first.getMonth()+1,0).getDate(),cells=calOpen?Math.ceil((first.getDay()+len)/7)*7:7;
  $('month').textContent=fMonth(first);$('month').setAttribute('aria-expanded',calOpen);$('go-today').hidden=sel===today&&month===today.slice(0,7);
  let g=['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'].map(x=>'<span>'+x+'</span>').join('');
  for(let i=0;i<cells;i++){const d=new Date(start);d.setDate(start.getDate()+i);const k=iso(d);
    g+=`<button data-day="${k}" aria-pressed="${k===sel}" class="${calOpen&&k.slice(0,7)!==month?'off ':''}${k===today?'today ':''}${n[k]?'has':''}" aria-label="${esc(fFull(d))}${n[k]?'، '+count(n[k]):''}">${d.getDate()}${n[k]?'<b>'+n[k]+'</b>':''}</button>`}
  const f=document.activeElement?.dataset?.day;$('grid').innerHTML=g;if(f)$('grid').querySelector(`[data-day="${f}"]`)?.focus();
  $('d-name').textContent=(sel===today?'اليوم، ':'')+fWeek(sel);
  const list=all.filter(h=>h.s.date===sel).sort((a,b)=>(a.s.time||'99').localeCompare(b.s.time||'99'));
  $('d-sum').textContent=fDate(sel)+' · '+(!ready?'':list.length?count(list.length):'لا توجد جلسات');
  const near=all.map(h=>h.s.date).filter(d=>d>sel).sort()[0];
  const groups=[];for(const h of list){const k=h.c.court||'';let g=groups.find(g=>g.k===k);if(!g)groups.push(g={k,l:[]});g.l.push(h)}
  $('d-list').innerHTML=!ready?'':groups.map(g=>`<section class="court"><h3>${esc(g.k||'محكمة غير محددة')}<span>${count(g.l.length)}</span></h3>${g.l.map(({c,s})=>`<button class="item" data-open="${esc(c._key||c.id)}"><span class="t">${clock(s.time)}</span><span><span class="n">${line(c)}</span>${s.note?'<span class="do">'+esc(s.note)+'</span>':''}${c._owner?'<span class="from">من أجندة '+esc(ownerName(c))+'</span>':''}</span></button>`).join('')}</section>`).join('')
    ||(cases.length?(near?`<div class="empty"><p>الجلسة التالية:</p><button data-day="${near}">${esc(fFull(near))}</button></div>`:'')
      :`<div class="empty"><h3>أهلاً بك</h3><p>يمكنك البدء بإضافة القضية الأولى. تُدخَل بياناتها مرة واحدة فقط.</p><button class="main" data-new>+ قضية جديدة</button></div>`);
  $('d-add').hidden=!ready||!cases.length;
  const mine=list.filter(h=>!h.c._owner).length;$('d-share').hidden=!ready||!mine;
  const out=shares.filter(s=>s.owner===uid&&s.day===sel&&stat(s)!=='stopped').map(outBar);
  const from={};for(const h of list)if(h.c._owner)(from[h.c._owner]=from[h.c._owner]||[]).push(h);
  const inn=Object.values(from).map(l=>`<div class="shbar"><span>${count(l.length)} من <b>${esc(ownerName(l[0].c))}</b></span></div>`);
  $('d-shares').innerHTML=ready?out.join('')+inn.join(''):'';
  const box={};for(const s of shares)if(s.colleague===uid&&s.day>=today&&['pending','accepted'].includes(stat(s))){const k=stat(s)+'|'+s.owner+'|'+s.day;(box[k]=box[k]||{s,courts:[],ids:[]}).courts.push(s.court);box[k].ids.push(s.id)}
  const at=courts=>courts.includes('')?'':' · '+esc(courts.join('، '));
  // الحسابات القديمة: تذكير بإكمال الاسم الرباعي ورقم الهاتف إلى أن يكتملا
  const lack=[splitName(profiles[uid]?.name).some(x=>!x)&&'الاسم الرباعي',!goodPhone(myPhone)&&'رقم الهاتف'].filter(Boolean).join(' و');
  const short=sharing&&lack?`<button class="shbar inb" data-me><span>يُرجى إكمال ${lack} في حسابك.</span><span class="go">إكمال</span></button>`:'';
  $('inbox').innerHTML=!ready?'':short+Object.values(box).sort((a,b)=>(stat(b.s)==='pending')-(stat(a.s)==='pending')||a.s.day.localeCompare(b.s.day)).map(({s,courts,ids})=>stat(s)==='pending'
    ?`<div class="shbar ask"><span>طلب مشاركة من <b>${esc(who(s.owner,s.owner_email))}</b>: جلسات ${esc(fDay(s.day))}${at(courts)}</span>${ansBtns(ids)}</div>`
    :`<button class="shbar inb${s.day===sel?' on':''}" data-day="${s.day}"><span>شاركك <b>${esc(who(s.owner,s.owner_email))}</b> جلسات ${esc(fDay(s.day))}${at(courts)}</span><span class="go">عرض</span></button>`).join('');
  renderPeople();
  renderJoin();renderAdmin();if($('share').open)renderShare();
  renderSearch();if(openId)renderView();if($('hearing').open)renderPick();
}
/* ---------- الزملاء: كل من شاركتَه جلسات أو شاركك ---------- */
let person=null;
function renderPeople(){
  $('tab-people').hidden=!sharing;if(!sharing)return;
  const all={};for(const s of shares){const out=s.owner===uid,id=out?s.colleague:s.owner;(all[id]=all[id]||{id,mail:out?s.colleague_email:s.owner_email,l:[]}).l.push(s)}
  const list=Object.values(all);for(const p of list){p.l.sort((a,b)=>b.day.localeCompare(a.day));p.name=who(p.id,p.mail);p.ask=p.l.some(s=>s.colleague===uid&&stat(s)==='pending')}
  list.sort((a,b)=>b.ask-a.ask||b.l[0].day.localeCompare(a.l[0].day));
  const days=n=>plural(n,'يوم واحد','يومين','أيام','يوماً');
  $('p-list').innerHTML=!ready?'':list.map(p=>{const out=p.l.filter(s=>s.owner===uid).length,inn=p.l.length-out;
    return `<button class="item who" data-person="${esc(p.id)}"><h3>${esc(p.name)}</h3><span class="go${p.ask?' new':''}">${p.ask?'طلب جديد':'عرض'}</span><p class="mut">${[inn&&'وصلتك جلسات '+days(inn),out&&'شاركتَ جلسات '+days(out)].filter(Boolean).join(' · ')}</p></button>`}).join('')
    ||'<div class="empty"><h3>لا توجد مشاركات بعد</h3><p>يظهر هنا كل محامٍ تتبادل معه الجلسات. للمشاركة، يُرجى فتح يوم فيه جلسات واختيار "مشاركة جلسات اليوم".</p></div>';
  if(!$('person').open)return;const p=all[person];if(!p){$('person').close();return}
  $('n-title').textContent=p.name;
  const block=s=>{const out=s.owner===uid,st=stat(s),l=hearings().filter(h=>h.s.date===s.day&&(out?!h.c._owner:h.c._owner===s.owner)&&(!s.court||h.c.court===s.court)).sort((a,b)=>(a.s.time||'99').localeCompare(b.s.time||'99')),see=out||st==='accepted';
    return `<section class="court"><h3>${esc(fFull(s.day))}<span>${{pending:'بانتظار القبول',declined:'لم تُقبل',stopped:'متوقفة'}[st]||count(l.length)}</span></h3>${s.court?`<p class="pc">${esc(s.court)}</p>`:''}${see?l.map(({c,s})=>`<button class="item" data-open="${esc(c._key||c.id)}"><span class="t">${clock(s.time)}</span><span><span class="n">${line(c)}</span>${s.note?'<span class="do">'+esc(s.note)+'</span>':''}</span></button>`).join(''):''}${!out&&['pending','declined'].includes(st)?`<div class="pc">${ansBtns([s.id])}</div>`:''}</section>`};
  const part=(t,l)=>l.length?`<h3 class="pt">${t}</h3>`+l.map(block).join(''):'';
  $('n-list').innerHTML=part('جلسات وصلتك',p.l.filter(s=>s.owner!==uid))+part('جلسات شاركتها',p.l.filter(s=>s.owner===uid));
}
$('n-close').onclick=()=>$('person').close();
document.addEventListener('click',async e=>{const b=e.target.closest('[data-person],[data-ans],[data-me]');if(!b)return;
  if('me' in b.dataset)return $('me').click();
  if(b.dataset.person){person=b.dataset.person;$('person').showModal();renderPeople();$('person').scrollTop=0;return}
  const yes=!('no' in b.dataset);b.parentElement.querySelectorAll('button').forEach(x=>x.disabled=true);
  try{must(await sb.rpc('answer_share',{p_ids:b.dataset.ans.split(','),p_accept:yes}));await load();toast(yes?'تم قبول المشاركة':'تم رفض المشاركة')}
  catch{await load();toast('تعذّر إرسال الرد. يُرجى المحاولة مرة أخرى.')}});
const line=c=>{const nm=q=>c[q]?(c.clientSide===q?'<b>'+esc(c[q])+'</b>':esc(c[q])):'';if(!c.plaintiff&&!c.defendant)return title(c)?esc(title(c)):'';return [nm('plaintiff'),nm('defendant')].filter(Boolean).join(' <i>ضد</i> ')};
const count=n=>plural(n,'جلسة واحدة','جلستان','جلسات','جلسة');
const QS=['q','q-num','q-in','q-st','q-from','q-to'];
function renderSearch(){
  const words=norm($('q').value).split(' ').filter(Boolean),num=norm($('q-num').value).replace(/\s/g,''),w=$('q-in').value,st=$('q-st').value,from=$('q-from').value,to=$('q-to').value,today=iso(new Date());
  const no=c=>norm(c.number).replace(/\s/g,''),rank=c=>!num?0:no(c)===num?0:no(c).startsWith(num)?1:2;
  const inside=c=>norm((w==='name'?[c.plaintiff,c.defendant,c.name,c.client,c.opponent]:w?[c[w]]:[...SEARCH.map(k=>c[k]),exec(c),...ses(c).flatMap(s=>[s.note])]).join(' '));
  const res=cases.filter(c=>{const t=inside(c);return words.every(x=>t.includes(x))&&(!num||no(c).includes(num))&&(!st||c.status===st)&&(!(from||to)||ses(c).some(s=>(!from||s.date>=from)&&(!to||s.date<=to)))})
    .map(c=>({c,next:ses(c).find(s=>s.date>=today)}))
    .sort((a,b)=>rank(a.c)-rank(b.c)||(a.next?.date||'9999').localeCompare(b.next?.date||'9999')||title(a.c).localeCompare(title(b.c),'ar'));
  const searching=!!(words.length||num||st||from||to);
  $('q-sum').textContent=ready&&cases.length?(searching?'نتيجة البحث: ':'جميع القضايا: ')+(res.length?plural(res.length,'قضية واحدة','قضيتان','قضايا','قضية'):'لا شيء'):'';
  $('q-clear').hidden=!(searching||w);
  $('q-list').innerHTML=res.map(({c,next})=>`<button class="item" data-open="${esc(c.id)}">${top(c)}<h3>${parties(c)}</h3>${foot(c)}${searching?timeline(c):`<p class="todo"><small>${over(c)?'الحالة':'القادمة'}</small><span>${over(c)?'منتهية'+(c.closed?' · '+esc(fFull(c.closed)):''):next?esc(fFull(next.date)):'لا توجد'}</span></p>`}</button>`).join('')
    ||(ready?`<div class="empty"><h3>${cases.length?'لا توجد نتائج مطابقة':'لا توجد قضايا مضافة'}</h3><p class="mut">${cases.length?'يُرجى التحقق من الرقم، أو إدخال جزء من الاسم.':'لإضافة قضية، يُرجى اختيار علامة + في القائمة السفلية.'}</p></div>`:'');
}
// بيانات القضية المعبّأة: [العنوان، الحقل، القيمة]
const facts=c=>{const x={...c,kindT:exec(c),closedT:c.closed&&over(c)?fFull(c.closed):''};return [...SIDES.map(([k,l])=>[l,k]),['الموكّل','client'],['الخصم','opponent'],['القضية','kindT'],['نوع الدعوى','type'],['المحكمة','court'],['الهيئة القضائية',c.judge?'judge':'panel'],['وكيل الخصم','opponentLawyer'],['رقم الدعوى','number'],['الحالة','status'],['تاريخ فصل القضية','closedT'],['المحكّم الأول','arbiter1'],['المحكّم الثاني','arbiter2'],['الخبير الأول','expert1'],['الخبير الثاني','expert2'],['التفاصيل','notes']].filter(r=>x[r[1]]).map(([l,k])=>[l,k,x[k]])};
function renderView(){
  const c=find(openId);if(!c){$('view').close();return}
  const today=iso(new Date());$('v-name').textContent=title(c);
  $('v-edit').parentElement.hidden=!!c._owner;$('v-ro').hidden=!c._owner;if(c._owner)$('v-ro').textContent='قضية من أجندة '+ownerName(c)+'. يمكنك إضافة تأجيل فقط.';
  const first=exec(c)&&!ses(c).length;$('v-add').textContent=first?'+ إضافة جلسة إجرائية':'+ إضافة تأجيل';$('a-go').textContent=first?'إضافة الجلسة':'إضافة التأجيل';
  $('v-end').textContent=over(c)?'إعادة فتح القضية':'قضية منتهية';
  $('v-info').innerHTML=facts(c).map(([l,k,v])=>`<dt>${l}</dt><dd><bdi>${esc(v)}</bdi>${c.clientSide===k?'<span class="tag">الموكّل</span>':''}</dd>`).join('');
  $('v-ses').innerHTML=steps(c)||'<li class="mut">لا توجد جلسات</li>';
}
function openCase(id){openId=id;$('end').hidden=true;$('v-end').hidden=false;$('v-end').dataset.sure='';$('add-ses').reset();$('add-ses').hidden=true;$('v-add').hidden=false;$('v-del').textContent='حذف القضية';$('v-del').dataset.sure='';fillLists();renderView();if(!$('view').open)$('view').showModal();$('view').scrollTop=0}

/* ---------- إضافة جلسة لقضية موجودة: اسم أحد الأطراف يكفي ---------- */
let pickId=null;
function renderPick(){
  const words=norm($('h-q').value).split(' ').filter(Boolean),done=over;
  const hits=cases.filter(c=>{const t=norm([c.plaintiff,c.defendant,c.name,c.client,c.opponent,c.number].join(' '));return words.every(x=>t.includes(x))})
    .sort((a,b)=>done(a)-done(b)||title(a).localeCompare(title(b),'ar'));
  if(!words.length){$('h-list').innerHTML='<p class="mut hint">يُرجى إدخال اسم المدعي أو المدعى عليه أو رقم الدعوى، ثم اختيار القضية من النتائج.</p>';return}
  $('h-list').innerHTML=hits.slice(0,30).map(c=>`<button class="item sug" data-pick="${esc(c.id)}"><span class="n">${line(c)}</span><span class="m">${[c.number,exec(c),c.court,done(c)&&'القضية منتهية'].filter(Boolean).map(esc).join(' · ')}</span></button>`).join('')
    ||'<div class="empty"><h3>لا توجد قضية بهذا الاسم</h3><p class="mut">يمكنك إضافتها بوصفها قضية جديدة، وتُدخَل بياناتها مرة واحدة فقط.</p></div>';
}
function openHearing(){if(blocked())return;pickId=null;$('h-form').reset();$('h-q').value='';$('h-pick').hidden=false;$('h-form').hidden=true;
  $('h-title').textContent='جلسة '+fDay(sel);renderPick();$('hearing').showModal();$('h-q').focus()}
function pick(id){const c=cases.find(x=>x.id===id);if(!c)return;pickId=id;fillLists();
  const last=ses(c).at(-1);
  $('h-case').innerHTML=`${top(c)}<h3>${parties(c)}</h3>${foot(c)}${last?'<p class="todo"><small>آخر جلسة</small><span>'+(esc(last.note)||'دون إجراء محدد')+'<br><small style="width:auto">'+esc(fFull(last.date))+'</small></span></p>':''}`;
  $('h-date').value=sel;$('h-msg').hidden=true;$('h-pick').hidden=true;$('h-form').hidden=false;$('hearing').scrollTop=0;$('h-note').focus()}
$('d-add').onclick=openHearing;$('h-close').onclick=()=>$('hearing').close();$('h-q').addEventListener('input',renderPick);
$('h-back').onclick=()=>{$('h-pick').hidden=false;$('h-form').hidden=true;$('h-q').focus()};
$('h-new').onclick=()=>{const plaintiff=$('h-q').value.trim();$('hearing').close();pickKind({plaintiff,sessions:[{date:sel}]})};
$('h-list').onclick=e=>{const b=e.target.closest('[data-pick]');if(b)pick(b.dataset.pick)};
$('h-form').onsubmit=async e=>{e.preventDefault();const c=cases.find(x=>x.id===pickId),bad=m=>{$('h-msg').textContent=m;$('h-msg').hidden=false};
  if(!c)return bad('لم تعد هذه القضية موجودة.');
  const s={date:$('h-date').value,time:$('h-time').value,note:$('h-note').value.trim(),naaba:$('h-naaba').checked,at:Date.now()};
  if(!s.date)return bad('يُرجى تحديد تاريخ الجلسة.');
  if(ses(c).some(x=>x.date===s.date&&(x.time||'')===s.time))return bad('توجد جلسة مسجَّلة لهذه القضية في الموعد نفسه. يمكنك تعديلها من الأجندة.');
  $('h-save').disabled=true;
  try{await store.put({...c,sessions:[...(c.sessions||[]),s]});$('hearing').close();sel=s.date;month=sel.slice(0,7);render();toast('تمت إضافة الجلسة')}
  catch{bad('تعذّر حفظ الجلسة. يُرجى التحقق من الاتصال بالإنترنت ثم المحاولة مرة أخرى.')}
  $('h-save').disabled=false};

/* ---------- النموذج ---------- */
function sesRow(s={}){const d=document.createElement('div');d.className='ses';
  d.innerHTML='<label>التاريخ<i class="star" aria-hidden="true">*</i><input type="date" data-k="date" aria-required="true"></label><label>الساعة<i class="star" aria-hidden="true" hidden>*</i><input type="time" data-k="time"></label><label class="w">الإجراء المطلوب<input data-k="note" data-list="actions" autocomplete="off"></label><label class="w chk" hidden><input type="checkbox" data-k="naaba">فيها إنابة</label><button type="button">حذف الجلسة</button>';
  d.querySelectorAll('[data-k]').forEach(i=>i.type==='checkbox'?i.checked=!!s[i.dataset.k]:i.value=s[i.dataset.k]||'');d.querySelector('button').hidden=!editId;d.querySelector('button').onclick=()=>d.remove();d._s=s;$('f-ses').append(d)}
function readForm(){const o={};for(const k of FIELDS)o[k]=$('f-'+k).value.trim();
  if(!over(o))o.closed='';if(formKind)o.judge='';for(const k of EXTRA)if(!$('f-'+k).checked)o[k+1]=o[k+2]='';
  o.sessions=[...$('f-ses').children].map(r=>({...(r._s?.by?{by:r._s.by,byId:r._s.byId}:{}),...Object.fromEntries([...r.querySelectorAll('[data-k]')].map(i=>[i.dataset.k,i.type==='checkbox'?i.checked:i.value.trim()]))})).map((s,n)=>{const p=$('f-ses').children[n]._s||{},at=s.note===(p.note||'')?p.at:Date.now();return at?{...s,at}:s});
  if(maybe()&&!$('f-has').checked)o.sessions=[];return o}
// نوع الدعوى: لا قائمة جاهزة، بل ما كتبه المستخدم في قضاياه، الأحدث في الأعلى. لا يتكرر النوع باختلاف الإملاء (نفقة / نفقه)
function myTypes(){const m=new Map();
  for(const c of cases){const k=norm(c.type),at=c.typeAt||c.created||0;if(!k||c.demo)continue;const o=m.get(k);if(!o||at>o.at)m.set(k,{at,v:c.type.trim()})}
  return[...m.values()].sort((a,b)=>b.at-a.at).map(x=>x.v)}
// الإجراء المطلوب: ما أضافه المستخدم أولاً، الأحدث في الأعلى، ثم القائمة الثابتة. at: وقت كتابة الإجراء
function myActions(){const base=new Set(ACTIONS.map(norm)),m=new Map();
  for(const c of cases)if(!c.demo)for(const s of c.sessions||[]){const k=norm(s.note),at=s.at||c.created||0;if(!k||s.by||base.has(k))continue;const o=m.get(k);if(!o||at>o.at)m.set(k,{at,v:s.note.trim()})}
  return[...m.values()].sort((a,b)=>b.at-a.at).map(x=>x.v)}
// المحاكم للقضية التنفيذية هي نفسها، ويضاف ' / تنفيذ' لما ليس فيه '/'
const execCourts=COURTS.map(x=>x.includes('/')?x:x+' / تنفيذ');
function fillLists(kind=''){const used=k=>cases.map(x=>x[k]);
  for(const[l,v]of[['courts',[...cases.filter(x=>(x.kind||'')===kind).map(x=>x.court),...(kind?execCourts:COURTS)]],['judges',used('judge')],['lawyers',used('opponentLawyer')],['types',myTypes()],['actions',[...myActions(),...ACTIONS]]])
    $(l).innerHTML=[...new Set(v.filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join('');
  document.querySelectorAll('input[data-list]').forEach(i=>i.classList.toggle('nolist',!$(i.dataset.list).options.length))}
function extras(){for(const k of EXTRA)for(const n of[1,2])$('f-'+k+n).parentElement.hidden=!$('f-'+k).checked}
for(const k of EXTRA)$('f-'+k).addEventListener('change',extras);
// تاريخ الفصل يظهر للقضية المنتهية فقط
const closing=()=>{$('f-closed').parentElement.hidden=$('f-status').value!=='منتهية'};$('f-status').addEventListener('change',closing);
// القضية التنفيذية: دون هيئة قضائية، والجلسة الإجرائية تظهر عند اختيارها فقط، وعندها يلزم التاريخ والساعة
let formKind='';const maybe=()=>!!formKind&&!editId;
function hear(){const on=maybe(),yes=!on||$('f-has').checked;$('f-ses').hidden=!yes;$('f-ses').querySelectorAll('[data-k=time]').forEach(i=>{i.parentElement.querySelector('.star').hidden=!on;i.setAttribute('aria-required',on)})}
$('f-has').addEventListener('change',hear);
function resetForm(c,has){unmark();$('f-err').hidden=true;$('f-clear').dataset.sure='';$('f-clear').textContent='مسح الحقول';
  for(const k of FIELDS)$('f-'+k).value=c[k]||(k==='status'?'جارية':'');
  for(const k of EXTRA)$('f-'+k).checked=!!(c[k+1]||c[k+2]);extras();closing();$('f-more').open=!!(editId&&(c.notes||EXTRA.some(k=>c[k+1]||c[k+2])));$('f-ses').innerHTML='';c.sessions.forEach(s=>sesRow(s));
  $('f-judge').parentElement.hidden=!!formKind;$('f-has-l').hidden=!maybe();$('f-has').checked=!!has;hear()}
// قضية جديدة: يُختار أولاً بين قضية وقضية تنفيذية
let draftCase=null,newKind='';
function pickKind(draft){if(blocked())return;draftCase=draft||null;$('pick').showModal()}
$('k-close').onclick=()=>$('pick').close();
for(const[i,k]of[['k-case',''],['k-exec','execution']])$(i).onclick=()=>{$('pick').close();newKind=k;openForm(null,draftCase)};
function openForm(id,draft){if(blocked())return;
  editId=id||null;const c=draft||cases.find(x=>x.id===id)||{status:'جارية',sessions:[{date:sel}]};
  $('e-title').textContent=id?'تعديل القضية':newKind?'قضية تنفيذية جديدة':'قضية جديدة';$('f-clear').hidden=!!id;
  formKind=id?c.kind||'':newKind;$('f-sh').textContent=!id?'الجلسة':formKind?'الجلسات الإجرائية':'الجلسات';$('f-sh').hidden=id?!ses(c).length:!!formKind;
  resetForm({...c,sessions:draft?c.sessions:ses(c)},!!draft);
  fillLists(formKind);
  $('edit').showModal();$('edit').scrollTop=0}
// الحقول المطلوبة. القضايا المحفوظة سابقاً من دونها يبقى تعديلها ممكناً، ولا يُقبل إفراغ حقل كان معبّأً
const REQ=['plaintiff','defendant','clientSide','number','type','court','judge'];
const unmark=()=>$('form').querySelectorAll('.miss').forEach(x=>x.classList.remove('miss'));
$('form').addEventListener('input',e=>e.target.classList.remove('miss'));
const fail=m=>{$('f-err').textContent=m;$('f-err').hidden=false;$('f-err').scrollIntoView({block:'center'})};
$('form').onsubmit=async e=>{e.preventDefault();
  if(!store)return fail('لا تزال الأجندة قيد التحميل. يُرجى المحاولة بعد لحظات.');
  const o=readForm(),old=cases.find(x=>x.id===editId);
  unmark();const miss=REQ.filter(k=>!o[k]&&(!old||old[k])&&!(formKind&&k==='judge')).map(k=>$('f-'+k));
  if(!old&&(!maybe()||$('f-has').checked))for(const k of maybe()?['date','time']:['date'])if(!o.sessions[0]?.[k])miss.push($('f-ses').querySelector(`[data-k=${k}]`));
  miss.forEach(x=>x?.classList.add('miss'));
  if(miss.length)return fail('يُرجى تعبئة الحقول المطلوبة.');
  if(o.clientSide&&!o[o.clientSide])return fail('يُرجى إدخال اسم الموكّل، أو تغيير صفته.');
  if(o.sessions.some(s=>!s.date&&(s.time||s.note||s.naaba)))return fail('توجد جلسة دون تاريخ. يُرجى تحديد تاريخها'+(old?' أو حذفها.':'.'));
  o.sessions=o.sessions.filter(s=>s.date);
  $('f-save').disabled=true;
  try{await store.put({...(old||{id:newId(),created:Date.now(),...(formKind?{kind:formKind}:{})}),...o,...(old&&norm(old.type)!==norm(o.type)?{typeAt:Date.now()}:{})});$('edit').close();
    if(!old&&o.sessions[0]&&tab==='day'){sel=o.sessions[0].date;month=sel.slice(0,7);render()}toast('تم حفظ القضية')}
  catch{fail('تعذّر حفظ القضية. يُرجى التحقق من الاتصال بالإنترنت ثم المحاولة مرة أخرى.')}
  $('f-save').disabled=false};
const newId=()=>'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
$('add-ses').onsubmit=async e=>{e.preventDefault();const c=find(openId);if(!c)return;const first=exec(c)&&!ses(c).length;
  const s={date:$('a-date').value,time:$('a-time').value,note:$('a-note').value.trim(),naaba:$('a-naaba').checked,at:Date.now()};
  try{if(c._owner){const d=must(await sb.rpc('add_shared_session',{p_owner:c._owner,p_case:c.id,p_date:s.date,p_time:s.time,p_note:s.note}));
      shared=shared.map(x=>x._key===c._key?{...x,...d}:x);render()}
    else await store.put({...c,sessions:[...(c.sessions||[]),s]});$('add-ses').reset();$('add-ses').hidden=true;$('v-add').hidden=false;toast(first?'تمت إضافة الجلسة':'تمت إضافة التأجيل')}catch{toast('تعذّر حفظ التأجيل. يُرجى المحاولة مرة أخرى.')}};
let undo=null,tt;
function toast(m,u){clearTimeout(tt);undo=u||null;$('t-msg').textContent=m;$('t-undo').hidden=!u;const t=$('toast');
  if(t.showPopover){if(t.matches(':popover-open'))t.hidePopover();t.showPopover()}else t.classList.add('on');
  tt=setTimeout(hideToast,u?8000:3000)}
function hideToast(){const t=$('toast');if(t.hidePopover){if(t.matches(':popover-open'))t.hidePopover()}else t.classList.remove('on')}
$('t-undo').onclick=async()=>{const u=undo;hideToast();try{await u?.()}catch{toast('تعذّر التراجع. يُرجى المحاولة مرة أخرى.',u)}};
// إنهاء القضية بتاريخ الفصل، أو إعادة فتحها (بضغطة ثانية للتأكيد)
$('v-end').onclick=async()=>{const c=cases.find(x=>x.id===openId);if(!c||blocked())return;
  if(over(c)){const b=$('v-end');if(b.dataset.sure!==c.id){b.dataset.sure=c.id;b.textContent='تأكيد إعادة الفتح';return}
    try{await store.put({...c,status:'جارية',closed:''});b.dataset.sure='';renderView();toast('تمت إعادة فتح القضية')}catch{toast('تعذّر الحفظ. يُرجى المحاولة مرة أخرى.')}return}
  $('end-date').value=c.closed||iso(new Date());$('end-date').classList.remove('miss');$('end').hidden=false;$('v-end').hidden=true;$('end').scrollIntoView({block:'nearest'})};
$('end-no').onclick=()=>{$('end').hidden=true;$('v-end').hidden=false};
$('end').onsubmit=async e=>{e.preventDefault();const c=cases.find(x=>x.id===openId),closed=$('end-date').value;if(!c)return;
  if(!closed)return $('end-date').classList.add('miss');
  $('end-go').disabled=true;
  try{await store.put({...c,status:'منتهية',closed});$('end-no').onclick();renderView();$('view').scrollTop=0;toast('تم حفظ تاريخ فصل القضية')}catch{toast('تعذّر الحفظ. يُرجى المحاولة مرة أخرى.')}
  $('end-go').disabled=false};
$('v-add').onclick=()=>{if(!find(openId)?._owner&&blocked())return;$('add-ses').hidden=false;$('v-add').hidden=true;$('a-date').focus()};
$('v-del').onclick=async()=>{const c=cases.find(x=>x.id===openId);if(!c||(c.demo&&blocked()))return;/* قضايا الزملاء لا تُحذف من هنا */
  if($('v-del').dataset.sure!==c.id){$('v-del').dataset.sure=c.id;$('v-del').textContent='تأكيد حذف القضية';return}
  try{await store.del(c.id);$('view').close();toast('تم حذف القضية',()=>store.put(c))}catch{toast('تعذّر حذف القضية. يُرجى المحاولة مرة أخرى.')}};

/* ---------- مشاركة اليوم ---------- */
const dayOwn=()=>hearings().filter(h=>h.s.date===sel&&!h.c._owner).sort((a,b)=>(a.s.time||'99').localeCompare(b.s.time||'99'));
const byCourt=l=>{const g=[];for(const h of l){const k=h.c.court||'';let x=g.find(x=>x.k===k);if(!x)g.push(x={k,l:[]});x.l.push(h)}return g};
let shSel='';const shCourt=()=>shSel;
const dayPick=()=>dayOwn().filter(h=>!shCourt()||(h.c.court||'')===shCourt());
function renderShare(){const all=byCourt(dayOwn()),v=shCourt();
  $('sh-title').textContent='مشاركة جلسات '+fDay(sel);
  if(!all.some(g=>g.k&&g.k===v))shSel='';
  const n=all.reduce((a,g)=>a+g.l.length,0),chip=(k,l,c)=>`<button type="button" role="radio" aria-checked="${shSel===k}" data-court="${esc(k)}"><b>${esc(l)}</b><span>${count(c)}</span></button>`;
  $('sh-court').innerHTML=chip('','جميع المحاكم',n)+all.filter(g=>g.k).map(g=>chip(g.k,g.k,g.l.length)).join('');
  const l=dayPick(),courts=byCourt(l).length;
  $('sh-sum').textContent=count(l.length)+(shCourt()?'':' في '+plural(courts,'محكمة واحدة','محكمتين','محاكم','محكمة'));
  $('sh-form').hidden=!online||!sharing;
  $('sh-list').innerHTML=shares.filter(s=>s.owner===uid&&s.day===sel&&stat(s)!=='stopped').map(outBar).join('')}
$('d-share').onclick=()=>{if(blocked())return;$('sh-user').value='';$('sh-msg').hidden=true;shSel='';renderShare();$('share').showModal()};
$('sh-court').onclick=e=>{const b=e.target.closest('[data-court]');if(b){shSel=b.dataset.court;renderShare()}};
$('sh-close').onclick=()=>$('share').close();
$('sh-form').onsubmit=e=>{e.preventDefault();const user=$('sh-user').value.trim();
  if(!user)return say('sh-msg','يُرجى إدخال اسم المستخدم الخاص بالمحامي في الأجندة.');
  busy('sh-go',async()=>{try{must(await sb.rpc('share_day',{p_email:loginId(user),p_day:sel,p_court:shCourt()}));await loadShares(uid,loading);$('sh-user').value='';$('sh-msg').hidden=true;render();toast('تم إرسال طلب المشاركة')}
    catch(x){const m=String(x?.message||'');say('sh-msg',/no_account/.test(m)?'لا يوجد حساب بهذا الاسم. يمكن للمحامي إنشاء حساب أولاً، أو يمكنك استخدام الطباعة.':/self/.test(m)?'لا يمكن المشاركة مع حسابك نفسه.':'تعذّرت المشاركة. يُرجى التحقق من الاتصال بالإنترنت ثم المحاولة مرة أخرى.')}})};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-unshare]');if(!b)return;b.disabled=true;
  try{must(await sb.rpc('stop_share',{p_id:b.dataset.unshare}));await loadShares(uid,loading);render();toast('تم إيقاف المشاركة')}
  catch{b.disabled=false;toast('تعذّر إيقاف المشاركة. يُرجى المحاولة مرة أخرى.')}});
$('sh-print').onclick=()=>{const l=dayPick(),me=who(uid,'');
  $('sheet').innerHTML=`<h1>جلسات ${esc(fFull(sel))}</h1><p class="s">${me?'من أجندة '+esc(me)+' · ':''}${count(l.length)}</p>`+byCourt(l).map(g=>`<h2>${esc(g.k||'محكمة غير محددة')}<span>${count(g.l.length)}</span></h2><table><tr><th>الساعة</th><th>الأطراف</th><th>رقم الدعوى ونوعها</th><th>الهيئة القضائية / وكيل الخصم</th><th>المطلوب</th><th class="blank">الموعد القادم والمطلوب</th></tr>${g.l.map(({c,s})=>`<tr><td>${clock(s.time)}</td><td>${line(c)}</td><td>${esc([c.number,kindType(c)].filter(Boolean).join(' · '))}</td><td>${esc(c.judge||c.panel)}${c.opponentLawyer?' / '+esc(c.opponentLawyer):''}</td><td>${esc(s.note)}</td><td class="blank">........................</td></tr>`).join('')}</table>`).join('');
  $('share').close();setTimeout(()=>print(),50)};

/* ---------- قوائم الاختيار ----------
   iPhone يعرض <datalist> كثلاث كلمات فوق لوحة المفاتيح فقط، لذلك القائمة هنا من صنعنا. <datalist> يبقى مصدر الخيارات. */
const drop=document.createElement('div');drop.id='drop';drop.setAttribute('role','listbox');drop.hidden=true;let dropFor=null,dropAt=-1;
// المساحة السفلية تُزال بعد لحظة، حتى لا تتحرك الصفحة تحت إصبع من يضغط زر الحفظ
let roomT;const noRoom=()=>document.querySelectorAll('.picking').forEach(x=>x.classList.remove('picking'));
function closeDrop(){if(dropFor){dropFor.setAttribute('aria-expanded','false');clearTimeout(roomT);roomT=setTimeout(()=>{if(!dropFor)noRoom()},600)}drop.hidden=true;dropFor=null;dropAt=-1}
function openDrop(i,all){const q=norm(i.value),l=[...$(i.dataset.list).options].map(o=>o.value).filter(v=>all||q.split(' ').every(w=>norm(v).includes(w)));
  if(!l.length||(!all&&l.length===1&&l[0]===i.value))return closeDrop();
  const box=i.closest('.form,.ses'),lab=i.closest('label');if(drop.parentElement!==box)box.append(drop);
  drop.innerHTML=l.map((v,n)=>`<div role="option" id="drop-${n}" aria-selected="${v===i.value}">${esc(v)}</div>`).join('');
  drop.style.top=lab.offsetTop+lab.offsetHeight+4+'px';drop.hidden=false;drop.scrollTop=0;dropFor=i;dropAt=-1;
  i.setAttribute('role','combobox');i.setAttribute('aria-expanded','true');i.setAttribute('aria-controls','drop');i.removeAttribute('aria-activedescendant')}
function takeDrop(o){const i=dropFor;i.value=o.textContent;closeDrop();i.dispatchEvent(new Event('input',{bubbles:true}));closeDrop();i.blur()}
document.addEventListener('focusin',e=>{const i=e.target;if(!i.dataset?.list)return;openDrop(i,true);
  // على الهاتف: يُرفع الحقل إلى الأعلى لتظهر القائمة فوق لوحة المفاتيح
  if(dropFor===i&&matchMedia('(pointer:coarse)').matches){i.closest('.in')?.classList.add('picking');setTimeout(()=>{if(dropFor===i)i.closest('label').scrollIntoView({block:'start',behavior:'smooth'})},300)}});
document.addEventListener('focusout',e=>{if(e.target===dropFor)closeDrop()});
document.addEventListener('input',e=>{if(e.target.dataset?.list&&e.target===document.activeElement)openDrop(e.target,!e.target.value.trim())});
document.addEventListener('click',e=>{if(e.target.dataset?.list&&!dropFor)openDrop(e.target,true)});
drop.addEventListener('mousedown',e=>e.preventDefault());
drop.addEventListener('click',e=>{const o=e.target.closest('[role=option]');if(o&&dropFor)takeDrop(o)});
document.addEventListener('keydown',e=>{if(!dropFor||e.target!==dropFor)return;const o=drop.children;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();o[dropAt]?.classList.remove('on');dropAt=(dropAt+(e.key==='ArrowDown'?1:-1)+o.length)%o.length;o[dropAt].classList.add('on');o[dropAt].scrollIntoView({block:'nearest'});dropFor.setAttribute('aria-activedescendant','drop-'+dropAt)}
  else if(e.key==='Enter'&&dropAt>=0){e.preventDefault();takeDrop(o[dropAt])}else if(e.key==='Escape'){e.preventDefault();closeDrop()}});

/* ---------- نسخة PDF من القضايا ----------
   صفحة طباعة بجميع قضايا الحساب، تُحفظ PDF من نافذة الطباعة. للقراءة فقط، لا تُستعاد منها القضايا. */
$('m-pdf').onclick=()=>{const l=cases.filter(c=>!c.demo).sort((a,b)=>over(a)-over(b)||(a.created||0)-(b.created||0)),me=profiles[uid]?.name?who(uid,''):'';
  if(!l.length)return toast('لا توجد قضايا محفوظة.');
  $('sheet').innerHTML=`<h1>نسخة من القضايا</h1><p class="s">${me?esc(me)+' · ':''}${esc(fFull(iso(new Date())))} · ${plural(l.length,'قضية واحدة','قضيتان','قضايا','قضية')}</p>`+l.map((c,n)=>`<div class="cs"><h2>${n+1}. ${esc(title(c))}<span>${esc(c.status||'')}</span></h2><p class="fx">${[...(c.clientSide?[['الموكّل','clientSide',c.clientSide]]:[]),...facts(c)].filter(f=>!['plaintiff','defendant','status'].includes(f[1])).map(([t,k,v])=>`<span><i>${t}:</i> ${esc(k==='clientSide'?(SIDES.find(q=>q[0]===v)||[])[1]:v)}</span>`).join('')}</p></div>${ses(c).length?`<table><tr><th>التاريخ</th><th>الساعة</th><th>الإجراء المطلوب</th></tr>${ses(c).map(s=>`<tr><td>${esc(fFull(s.date))}</td><td>${clock(s.time)}</td><td>${esc(s.note)}${s.by?' (أضافها '+esc(s.by)+')':''}</td></tr>`).join('')}</table>`:'<p class="s">لا توجد جلسات</p>'}`).join('');
  $('account').close();const old=document.title,back=()=>{document.title=old};document.title='قضاياي '+iso(new Date());addEventListener('afterprint',back,{once:true});setTimeout(back,60000);setTimeout(()=>print(),50)};
for(const b of document.querySelectorAll('[data-privacy]'))b.onclick=()=>openTerms(false);
$('pv-close').onclick=()=>$('privacy').close();

/* ---------- الأزرار ---------- */
const go=t=>{tab=t;render();scrollTo(0,0)};
const move=n=>{const d=day(month+'-01');d.setMonth(d.getMonth()+n);month=iso(d).slice(0,7);render()};
$('tab-day').onclick=()=>go('day');$('tab-all').onclick=()=>go('all');$('tab-people').onclick=()=>go('people');$('tab-admin').onclick=()=>{go('admin');loadRequests()};$('new').onclick=()=>pickKind();
const step=n=>{if(calOpen)return move(n);const d=day(sel);d.setDate(d.getDate()+7*n);sel=iso(d);month=sel.slice(0,7);render()};
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('month').onclick=()=>{calOpen=!calOpen;month=sel.slice(0,7);render()};
$('go-today').onclick=()=>{calOpen=false;sel=iso(new Date());month=sel.slice(0,7);render()};
$('v-close').onclick=()=>$('view').close();$('view').onclose=()=>{if(!$('view').open)openId=null};
$('v-edit').onclick=()=>{if(blocked())return;const i=openId;$('view').close();openForm(i)};
$('e-close').onclick=()=>$('edit').close();
// بدء الإدخال من جديد: ضغطة ثانية للتأكيد إن كان في الحقول ما يُفقد
$('f-clear').onclick=()=>{const b=$('f-clear'),o=readForm(),some=FIELDS.some(k=>k!=='status'&&o[k])||o.sessions.some(s=>s.time||s.note);
  if(some&&!b.dataset.sure){b.dataset.sure='1';b.textContent='تأكيد مسح الحقول';return}
  resetForm({status:'جارية',sessions:[{date:sel}]});$('edit').scrollTop=0;$('f-plaintiff').focus()};
for(const i of QS)$(i).addEventListener('input',renderSearch);
$('q-clear').onclick=()=>{for(const i of QS)$(i).value='';renderSearch();$('q').focus()};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-day],[data-open],[data-new]');if(!b)return;const d=b.dataset;
  if(d.day){calOpen=false;sel=d.day;month=sel.slice(0,7);render()}else if(d.open)openCase(d.open);else if('new'in d)pickKind()});
/* ---------- التثبيت على الهاتف ----------
   Android/Chrome: نافذة المتصفح نفسها. iPhone لا يتيح ذلك، فنعرض الخطوات. */
let installer=null;
const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const hideInstall=()=>document.querySelectorAll('[data-install]').forEach(b=>b.hidden=true);
if(installed)hideInstall();
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e});
addEventListener('appinstalled',()=>{installer=null;hideInstall()});
document.addEventListener('click',async e=>{if(!e.target.closest('[data-install]'))return;
  if(installer){const p=installer;installer=null;p.prompt();return}
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),and=/Android/.test(navigator.userAgent);
  $('i-ios').hidden=and;$('i-and').hidden=ios;$('install').showModal()});
$('i-close').onclick=()=>$('install').close();
if(online)gate('g-wait');
render();connect();
}
/* التطبيق المثبَّت على الهاتف يبقى مفتوحاً على نسخة قديمة: عند كل فتح نقارن أرقام النسخ ?v= ونعيد التحميل إن تغيّرت.
   لا إعادة تحميل أثناء الكتابة أو عند فتح نافذة، ومرة واحدة فقط لكل نسخة حتى لا تتكرر. */
const versions=h=>(h.match(/[\w.]+\?v=\d+/g)||[]).join(),mine=versions(document.documentElement.outerHTML);
const busy=()=>!!document.querySelector('dialog[open]')||[...document.querySelectorAll('input:not([type=checkbox]),textarea')].some(e=>e.offsetParent&&e.value);
async function freshen(){if(document.hidden||busy())return;try{const r=await fetch(location.pathname,{cache:'reload'});if(!r.ok)return;const v=versions(await r.text());
  if(v&&v!==mine&&!document.hidden&&!busy()&&sessionStorage.getItem('agenda-v')!==v){sessionStorage.setItem('agenda-v',v);location.reload()}}catch{}}
if(location.protocol.startsWith('http')){document.addEventListener('visibilitychange',freshen);addEventListener('pageshow',freshen)}
