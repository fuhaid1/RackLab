import {duties,report,compare,counters,hits} from './analysis.js';
const labels={
 delivery:'MQTT delivery|وصول بيانات MQTT',ping:'Command latency|زمن استجابة الأوامر',sweep:'Fan power sweep|استهلاك المروحة',cool:'Cooling recovery|زمن التبريد',energy:'Energy comparison|مقارنة الطاقة',event:'Event detection|اكتشاف الأحداث',quiet:'False alarms|الإنذارات الكاذبة',meter:'Meter accuracy|دقة القياس',recover:'Network recovery|استعادة الاتصال',
 deliveryHelp:'Counts unique sequence numbers and missing packets between the first and last received samples in one boot. Keep this tab awake.|يحسب العينات المفقودة بين أول وآخر عينة مستلمة خلال تشغيل واحد. أبقِ الصفحة نشطة.',
 pingHelp:'Sends one harmless ping at a time. Measures browser to ESP32 acknowledgement time. Each timeout counts as a failure.|يرسل طلبات اختبار متتابعة دون تغيير المخارج ويحسب زمن الرد. انتهاء المهلة يُسجل كفشل.',
 sweepHelp:'Sets 0, 20, 35, 50, 65, 80 and 100% duty. Skips the first 5 seconds at each step. Verify fan rotation and that the INA226 measures the intended circuit.|يضبط المروحة على سبع نسب من 0 إلى 100٪ ويتجاهل أول 5 ثوانٍ. تحقق من دوران المروحة ومن دائرة القياس.',
 coolHelp:'Run passive (0%) and automatic separately. Prepare a warm rack, switch the heater off and start each run at the same temperature (±0.5 °C), at least 30 °C. Timing starts at the first confirmed sample. Stop after 30 min if the target is not reached.|اختبر التبريد الطبيعي ثم التلقائي. أطفئ السخان وابدأ من نفس الحرارة بفارق لا يتجاوز نصف درجة وبحد أدنى 30 درجة. يبدأ التوقيت عند تأكيد الحالة ويتوقف بعد 30 دقيقة.',
 energyHelp:'Compare fixed 100% and automatic cooling in separate runs. Match starting temperature within 0.5 °C, duration, measured circuit and external workload. Uses the energy counter and normalizes by elapsed time.|قارن التبريد الكامل والتلقائي في تجربتين بنفس الحمل والدائرة والمدة وحرارة البداية بفارق نصف درجة. تُحسب القدرة من فرق الطاقة والزمن.',
 eventHelp:'Start with the sensor clear. Press Arm, then trigger once within 5 seconds. Hold water or light changes until sampled. Cover the light sensor to drop lux by at least 50%. Reset before repeating.|ابدأ والمستشعر في وضعه الطبيعي. اضغط تجهيز ثم حفّزه خلال 5 ثوانٍ. ثبّت التغيير حتى أخذ العينة. اخفض الضوء 50٪ على الأقل ثم أعد الحالة قبل التكرار.',
 quietHelp:'Leave the rack undisturbed. Counts door openings, PIR pulses, vibration events and sampled wet transitions. A single incident may trigger several sensors.|اترك الرف دون حركة. يحسب فتح الباب ونبضات الحركة والاهتزاز وانتقالات البلل. قد يحفز حدث واحد عدة مستشعرات.',
 meterHelp:'Capture a stable reading, then enter the simultaneous reference value. Percentage error excludes zero references and is only used for voltage and current.|ثبّت القراءة ثم أدخل قيمة الجهاز المرجعي في نفس اللحظة. تُحسب النسبة للجهد والتيار فقط مع استبعاد المرجع الصفري.',
 recoverHelp:'Disconnect only rack Wi-Fi. Wait for stale status. Click Restored as you restore Wi-Fi. Measures time to fresh telemetry, up to 60 s. Repeat for each trial.|افصل شبكة الرف فقط وانتظر انقطاع البيانات. اضغط تمت الاستعادة عند إعادة الشبكة. يُقاس زمن وصول أول عينة حتى 60 ثانية. كرّر التجربة.',
 sec:'Time (s)|الوقت (ث)',received:'Received|المستلم',missing:'Missing|المفقود',meanGap:'Average gap|متوسط الفاصل',maxGap:'Longest gap|أطول فاصل',interval:'Arrival interval|فاصل الوصول',success:'Success|النجاح',passed:'Successful|ناجح',attempts:'Attempts|المحاولات',avg:'Mean|المتوسط',min:'Minimum|الأدنى',max:'Maximum|الأعلى',p95:'95th percentile|المئين 95',delay:'Response time|زمن الاستجابة',pairs:'Reading pairs|أزواج القراءات',mae:'Mean absolute error|متوسط الخطأ المطلق',mape:'Mean absolute % error|متوسط نسبة الخطأ المطلق',eligible:'Nonzero references|المراجع غير الصفرية',error:'Absolute error|الخطأ المطلق',door:'Door|الباب',motion:'Motion|الحركة',vibration:'Vibration|الاهتزاز',water:'Water|الماء',lux:'Light|الضوء',rate:'Events per hour|الأحداث بالساعة',events:'Events|الأحداث',power:'Measured power|القدرة المقاسة',saving:'Reduction vs 100% duty|التوفير مقابل التشغيل الكامل',pwm:'Fan duty (%)|نسبة المروحة (%)',startTemp:'Start|البداية',endTemp:'End|النهاية',peak:'Peak|الذروة',avgTemp:'Mean temperature|متوسط الحرارة',avgPower:'Average power|متوسط القدرة',hot:'Time above 35 °C|الوقت فوق 35 درجة',elapsed:'Elapsed|المدة',temp:'Rack temperature|حرارة الرف',auto:'Automatic|تلقائي',passive:'Passive (0%)|طبيعي (0٪)',full:'Fixed (100%)|ثابت (100٪)',voltage:'Voltage|الجهد',current:'Current|التيار',outlet:'Rack temperature|حرارة الرف',humidity:'Humidity|الرطوبة',
 start:'Start test|بدء الاختبار',stop:'Stop|إيقاف',finish:'Finish|إنهاء',arm:'Arm attempt|تجهيز المحاولة',restore:'Restored|تمت الاستعادة',capture:'Capture reading|تثبيت القراءة',add:'Save pair|حفظ الزوج',reference:'Reference|المرجع',running:'Running|قيد التنفيذ',complete:'Completed|مكتمل',stopped:'Stopped · incomplete|متوقف · غير مكتمل',fault:'Interrupted · check device, sensors and connection|توقف الاختبار، تحقق من الجهاز والمستشعرات والاتصال',ready:'Ready|جاهز',offline:'Waiting for live telemetry|بانتظار بيانات مباشرة',upgrade:'Flash the updated firmware for this test.|حدّث البرنامج الثابت لهذا الاختبار.',safe:'Use automatic mode, heater off, dry sensor and rack below 38 °C. Stay on this page. Stopping restores automatic mode within 15 s of the last accepted test command.|اختر الوضع التلقائي وأطفئ السخان وتأكد من الجفاف وحرارة أقل من 38. ابقَ في الصفحة. يعود الوضع التلقائي خلال 15 ثانية من آخر أمر اختبار مقبول.',
 select:'Experiment|التجربة',minutes:'Minutes|الدقائق',seconds:'Seconds per step|ثوانٍ لكل مرحلة',target:'Target °C|الحرارة المستهدفة',mode:'Cooling mode|وضع التبريد',sensor:'Sensor|المستشعر',load:'Setup name (same for matching runs)|اسم الإعداد (نفسه للمقارنة)',history:'Recent tests|الاختبارات الأخيرة',empty:'Results will appear after the first measurement.|تظهر النتائج بعد أول قياس.',results:'Results|النتائج',csv:'Export test CSV|تصدير CSV',png:'Save graph|حفظ الرسم',saved:'Last 12 tests in this browser. Export before clearing site data.|آخر 12 تجربة في المتصفح. صدّر النتائج قبل مسح البيانات.',failSave:'Storage full. Export this run before leaving.|التخزين ممتلئ. صدّر النتائج قبل المغادرة.',clear:'Reset sensor and wait for a fresh sample.|أعد المستشعر لوضعه الطبيعي وانتظر قراءة جديدة.',trigger:'Trigger now|حفّز المستشعر الآن',waiting:'Waiting for confirmation|بانتظار التأكيد',pair:'Run the other mode with matching settings to compare.|شغّل الوضع الآخر بنفس الإعدادات للمقارنة.',match:'Matched run|التجربة المقابلة',coolSave:'Cooling time reduction|انخفاض زمن التبريد',energySave:'Energy reduction|توفير الطاقة',projection:'Annual projection at this workload, 24/7|التوفير السنوي المتوقع لنفس الحمل طوال السنة',noBase:'No positive baseline|لا توجد قيمة أساس موجبة',idle:'Choose a test and start collecting live measurements.|اختر اختبارًا لبدء تسجيل القياسات.',time:'Measured at|وقت القياس',trial:'Trial|التجربة',invalid:'Check settings, sensor availability and starting conditions.|تحقق من الإعدادات والقراءات وشروط البدء.',expired:'Target not reached in 30 minutes|لم يصل للهدف خلال 30 دقيقة',lost:'No fresh data at the end of the window|لا توجد قراءة حديثة عند نهاية الفترة',paused:'Waiting for data to stop|بانتظار انقطاع البيانات',restoreNow:'Restore Wi-Fi and press Restored|أعد الشبكة واضغط تمت الاستعادة',safety:'Automatic mode requested. Verify the next reading.|تم طلب الوضع التلقائي. تحقق من القراءة التالية.',live:'Live readings|قراءات مباشرة',samples:'Samples|العينات',previous:'Previous results|النتائج السابقة',measure:'Device reading|قراءة الجهاز',countdown:'Remaining|المتبقي',testMode:'Test in progress|اختبار جارٍ'
};
const kinds=['delivery','ping','sweep','cool','energy','event','quiet','meter','recover'];
const controlled=k=>['sweep','cool','energy'].includes(k);
const finite=Number.isFinite;
const fmt=n=>finite(n)?Number(n.toFixed(4)).toString():'—';
const t=k=>(labels[k]?.split('|')[document.documentElement.lang==='ar'?1:0]??k);
const $=id=>document.getElementById(id);
const time=r=>new Date(r.at).toLocaleString(document.documentElement.lang);
const opt=(list)=>list.map(k=>'<option value="'+k+'">'+t(k)+'</option>').join('');
const units={voltage:'V',current:'A',outlet:'°C',humidity:'%RH'};
export function createLab({live,busy,read,save,sendCommand,commandId}){
 const panel=$('testingPanel');
 let history=[],active=null,view=null,warning=false,reason='',kind='delivery',captured=null,charts=[],choice={};
 try{history=JSON.parse(read('racklab-trials-v1')||'[]').filter(r=>kinds.includes(r.kind)&&r.rows?.length).slice(0,12)}catch{}
 view=history[0]||null;
 function translate(reset=false){
  if(!reset)for(const id of ['limit','variant','sense','setup','refValue'])if($(id))choice[id]=$(id).value;
  const number=(name,min,max,val)=>'<label>'+t(name)+'<input required id="limit" type="number" min="'+min+'" max="'+max+'" value="'+val+'"></label>';
  let inputs='';
  if(['delivery','quiet','energy'].includes(kind))inputs=number('minutes',1,60,kind==='energy'?15:30);
  if(kind==='ping')inputs=number('attempts',1,100,30);
  if(kind==='sweep')inputs=number('seconds',15,120,60);
  if(kind==='cool')inputs=number('target',15,34,29);
  if(['cool','energy'].includes(kind))inputs+='<label>'+t('mode')+'<select id="variant">'+opt([kind==='cool'?'passive':'full','auto'])+'</select></label><label>'+t('load')+'<input id="setup" maxlength="36" required value="A"></label>';
  if(['event','meter'].includes(kind))inputs='<label>'+t('sensor')+'<select id="sense">'+opt(Object.keys(kind==='event'?counters:units))+'</select></label>';
  panel.innerHTML='<div class="labGrid"><article><fieldset id="options"><label>'+t('select')+'<select id="experiment">'+opt(kinds)+'</select></label><p>'+t(kind+'Help')+'</p>'+inputs+(controlled(kind)?'<p class="labNote">'+t('safe')+'</p>':'')+'</fieldset><p id="liveRead"></p><div class="actions"><button id="begin">'+t('start')+'</button><button id="action"></button><button id="done">'+t('finish')+'</button><button id="abort">'+t('stop')+'</button></div><div id="pairInput"><label>'+t('reference')+'<input type="number" step="any" id="refValue"></label><button id="addPair">'+t('add')+'</button></div><progress id="progress" max="1"></progress><p role="status" id="stage"></p></article><article><div class="row"><h2 id="resultTitle"></h2><button id="testCSV" class="secondary">'+t('csv')+'</button></div><p id="runInfo"></p><div id="summary"></div><p id="comparison"></p><div id="graphs"></div></article></div><article><h2>'+t('history')+'</h2><p id="saveInfo"></p><div id="runs"></div></article>';
  $('experiment').value=kind;
  for(const [id,v] of Object.entries(choice))if($(id))$(id).value=v;
  $('experiment').onchange=e=>{kind=e.target.value;choice={};reason='';view=history.find(h=>h.kind===kind)||null;translate(true)};
  $('begin').onclick=start;$('abort').onclick=()=>end('stopped');$('done').onclick=()=>end('complete');
  $('action').onclick=action;$('addPair').onclick=pair;$('testCSV').onclick=exportRun;
  list();refresh();results();
 }
 function list(){
  $('saveInfo').textContent=t(warning?'failSave':'saved');
  $('runs').replaceChildren(...history.map(r=>{
   const b=document.createElement('button');b.className='secondary';b.disabled=!!active;
   b.textContent=[time(r),t(r.kind),t(r.variant||r.sensor||''),t(r.status)].filter(Boolean).join(' · ');
   b.onclick=()=>{view=r;results()};return b;
  }));
 }
 function start(){
  if(active||busy())return;
  const d=live(), limit=Number($('limit')?.value),sensor=$('sense')?.value,load=$('setup')?.value.trim();
  if(!d)return;
  if(['delivery','ping','cool','energy','sweep'].includes(kind)&&!Number.isInteger(d.seq)){reason='upgrade';return}
  if([...$('options').querySelectorAll('input')].some(i=>!i.reportValidity())||load===''){reason='invalid';return}
  if(controlled(kind)&&(!safe(d)||d.trial_owner!==''||d.mode!=='auto'||d.fan_test||!d.mqtt_controls||
     (kind==='cool'&&d.outlet<Math.max(30,limit+1))||(kind!=='cool'&&!finite(d.power))||(kind==='energy'&&!finite(d.energy)))){
    reason='invalid';return;
  }
  if(kind==='quiet'&&(!['doorCount','pir_pulses','vibrationCount'].every(k=>finite(d[k]))||d.water!==false||d.motion!==false||d.door!==false||d.vibration!==false)){reason='invalid';return}
  const r={kind,at:Date.now(),boot:d.boot,session:d.command_session,limit,load,sensor,unit:units[sensor],variant:$('variant')?.value,rows:[],id:commandId(),status:'running'};
  view=r;active={r,start:performance.now(),index:0,prev:d,base:d,wet:0,next:0};reason='';captured=null;
  if(kind==='quiet')sample(d);
  if(controlled(kind))control();
  list();results();tick();
 }
 const safe=d=>d&&finite(d.outlet)&&d.outlet<38&&d.heater_on===false&&d.water===false&&d.fan_pwm_ready;
 function end(status){
  if(!active)return;
  const {r}=active;active=null;captured=null;
  r.status=status;r.complete=status==='complete';r.end=Date.now();
  reason=status;
  if(controlled(r.kind)){
   const release=()=>{if(!active&&live()?.command_session===r.session&&!busy())sendCommand({cmd:'end_trial',owner:r.id})};
   release();if(busy())setTimeout(()=>{if(live()?.trial_owner===r.id)release()},7500);
  }
  if(r.rows.length){
   history=[r,...history].slice(0,12);
   warning=!save('racklab-trials-v1',JSON.stringify(history));
  }
  list();refresh();results();
 }
 function control(){
  const a=active,{r}=a;
  const step=a.index;
  const duty=r.kind==='sweep'?duties[a.index]:r.variant==='auto'?-1:r.variant==='full'?100:0;
  a.sending=true;a.next=performance.now()+5000;
  sendCommand({cmd:'trial',owner:r.id,percent:duty,renew:!!a.owned},ok=>{
   if(active!==a){if(ok&&!active&&!busy())sendCommand({cmd:'end_trial',owner:r.id});return}
   a.sending=false;
   if(!ok)return end('fault');
   a.owned=true;a.duty=duty;
   if(a.awaiting!==false&&a.index===step){a.awaiting=false;a.since=null;a.confirmBy=performance.now()+7000}
  });
 }
 function action(){
  const a=active,d=live();if(!a||a.arm)return;
  const {r}=a;
  if(kind==='recover'&&!d&&a.outage){a.arm=performance.now();a.outage=false;a.lastLive=null;return}
  if(!d)return;
  if(kind==='meter'){
   if(!finite(d[r.sensor])){reason='invalid';return}
   captured={value:d[r.sensor],uptime:d.uptime};$('refValue').value='';reason='';refresh();$('refValue').focus();return;
  }
  if(kind==='event'){
   const k=r.sensor;
   if(k==='lux'?!(d.lux>0):d[k]!==false||k!=='water'&&!finite(d[counters[k]])){reason='clear';return}
   reason='';a.base=d;a.arm=performance.now();refresh();
  }
 }
 function pair(){
  if(!active||!captured)return;
  const ref=$('refValue').valueAsNumber;
  if(!finite(ref))return $('refValue').focus();
  const r=active.r,error=Math.abs(captured.value-ref);
  r.rows.push({...captured,reference:ref,error,percent:ref!==0&&['voltage','current'].includes(r.sensor)?100*error/Math.abs(ref):null});
  captured=null;results();refresh();
 }
 function sample(d){
  const a=active;if(!a)return;
  const {r}=a,rows=r.rows,now=performance.now(),prev=a.prev;
  if(kind==='recover'){a.outage=false;a.lastLive=d;}
  if(d.boot!==r.boot||d.uptime<prev.uptime)return end('fault');
  a.prev=d;
  if(kind==='delivery'){
   if(!Number.isInteger(d.seq)||d.seq<prev.seq)return end('fault');
   if(rows.at(-1)?.seq===d.seq)return;
   if(!rows.length)a.start=now;
   rows.push({s:(now-a.start)/1000,seq:d.seq,lost:d.seq-(rows[0]?.seq??d.seq)-rows.length,uptime:d.uptime});
  }else if(kind==='quiet'){
   if(d.uptime-prev.uptime>6||d.motion==null)return end('fault');
   if(!prev.water&&d.water)a.wet++;
   rows.push({s:d.uptime-a.base.uptime,door:hits('door',a.base,d),motion:hits('motion',a.base,d),vibration:hits('vibration',a.base,d),water:a.wet});
  }else if(['event','recover'].includes(kind)&&a.arm){
   const delay=(now-a.arm)/1000;
   if(kind==='recover'||hits(r.sensor,a.base,d)>0){
    rows.push({ok:delay<=(kind==='recover'?60:5),delay,uptime:d.uptime});a.arm=0;
   }
  }else if(controlled(kind)){
   if(!safe(d)||d.command_session!==r.session||d.uptime-prev.uptime>6)return end('fault');
   if(a.awaiting||!a.owned)return;
   const matches=d.trial_owner===r.id&&(a.duty===-1?d.mode==='auto':d.mode==='manual'&&d.fan_manual_target===a.duty);
   if(!matches){if(a.since!=null)return end('fault');return}
   if(a.since==null){if(kind==='cool'&&d.outlet<30)return end('invalid');a.since=d.uptime;a.confirmBy=0;a.start=now;}
   const s=d.uptime-a.since;
   if(kind==='sweep'&&s<5)return;
   if(a.duty!==-1&&s>=2&&d.fan_applied_percent!==a.duty)return end('fault');
   if(kind!=='cool'&&(!finite(d.power)||d.power<0))return end('fault');
   if(kind==='energy'&&(!finite(d.energy)||d.energy<(rows.at(-1)?.wh??0)))return end('fault');
   rows.push({s:+s.toFixed(3),uptime:d.uptime,temp:d.outlet,pwm:d.fan_applied_percent,power:d.power,wh:d.energy,ambient:d.ambient});
   if(kind==='sweep'&&s>=r.limit){
    if(++a.index===duties.length)return end('complete');
    a.awaiting=true;a.next=0;
   }
   if(kind==='cool'&&d.outlet<=r.limit)return end(s>0?'complete':'fault');
   if(kind==='energy'&&s>=r.limit*60)return end('complete');
  }
  if(!panel.hidden)results();
 }
 function tick(){
  const a=active,now=performance.now(),d=live();
  if(a){
   if(kind==='recover'&&!d&&!a.arm&&a.lastLive)a.outage=true;
   if(kind==='recover'&&d){a.lastLive=d;a.outage=false;}
   const {r}=a,sec=(now-a.start)/1000;
   if(controlled(kind)){
    if(!safe(d)||document.hidden||location.hash!=='#testing'||(a.confirmBy&&now>a.confirmBy))return end('fault');
    if(kind==='cool'&&sec>1800)return end('expired');
    if(!a.sending&&!busy()&&now>=a.next)control();
   }else if(['delivery','quiet'].includes(kind)){
    if(kind==='quiet'&&!d)return end('fault');
    if(!r.rows.length&&sec>=10)return end('lost');
    if(sec>=r.limit*60)return end(d&&r.rows.length>1?'complete':'lost');
   }else if(kind==='ping'&&!a.sending&&now>=a.next&&!busy()){
    if(!d||d.command_session!==r.session)return end('fault');
    a.sending=true;
    sendCommand({cmd:'ping'},(ok,delay,msg)=>{
     if(active!==a)return;
     r.rows.push({ok,delay:Math.round(delay*100)/100,result:msg});a.sending=false;a.next=performance.now()+750;
     if(r.rows.length>=r.limit)return end('complete');
     results();
    });
   }else if(a.arm&&now-a.arm>=(kind==='recover'?60000:5000)){
    r.rows.push({ok:false,delay:null});a.arm=0;results();
   }
  }
  if(!panel.hidden)refresh();
 }
 function refresh(){
  const d=live(),a=active,r=a?.r;
  const upgrade=d&&['delivery','ping','cool','energy','sweep'].includes(kind)&&!Number.isInteger(d.seq);
  $('options').disabled=!!a;
  $('begin').hidden=!!a;$('begin').disabled=!d||!!upgrade||busy()||(kind==='ping'&&!d.mqtt_controls);
  $('abort').hidden=!a;
  $('done').hidden=!a||!['event','meter','recover'].includes(kind);
  $('done').disabled=!r?.rows.length||!!a?.arm;
  $('action').hidden=!a||!['event','meter','recover'].includes(kind);
  $('action').textContent=t(kind==='event'?'arm':kind==='recover'?'restore':'capture');
  $('action').disabled=!!a?.arm||(kind==='recover'?!!d||!a?.outage:!d);
  $('pairInput').hidden=!captured;
  $('liveRead').textContent=d?[fmt(d.outlet)+' °C',fmt(d.power)+' W',fmt(d.fan_applied_percent)+'% PWM',d.mode==='auto'?t('auto'):'',r?.sensor?t(r.sensor)+' '+String(d[r.sensor]??'—'):''].filter(Boolean).join('  ·  '):t('offline');
  const bar=$('progress');bar.hidden=!a;
  let msg=reason?t(reason):upgrade?t('upgrade'):d?t('ready'):t('offline');
  if(a){
   const sec=(performance.now()-a.start)/1000;
   const frac=kind==='sweep'?(a.index+(a.awaiting?0:Math.min(sec/r.limit,1)))/duties.length:kind==='ping'?r.rows.length/r.limit:kind==='cool'?sec/1800:sec/(r.limit*60);
   if(finite(frac))bar.value=Math.min(1,frac);else bar.removeAttribute('value');
   msg=(reason?t(reason):t('running'))+' · '+r.rows.length+' '+t(['ping','event','recover'].includes(kind)?'attempts':kind==='meter'?'pairs':'samples');
   if(finite(frac))msg+=' · '+Math.floor(bar.value*100)+'%';
   if(kind==='delivery'&&r.rows.length)msg+=' · '+fmt(r.rows.at(-1).s)+' s';
   if(kind==='sweep')msg+=' · '+duties[a.index]+'% PWM';
   if(kind==='recover')msg+=' · '+t(a.arm?'waiting':d?'paused':'restoreNow');
   if(a.arm)msg+=' · '+t(kind==='event'?'trigger':'countdown')+' '+Math.max(0,Math.ceil((kind==='event'?5:60)-(performance.now()-a.arm)/1000))+' s';
   if(captured)msg+=' · '+t('measure')+' '+fmt(captured.value)+' '+r.unit;
  }else if(controlled(kind)&&reason&&reason!=='invalid')msg+=' · '+t('safety');
  $('stage').textContent=msg;
 }
 function results(){
  const r=view;
  $('resultTitle').textContent=t(r?.kind||'results');
  $('runInfo').textContent=r?[time(r),t(r.variant||r.sensor||''),r.load,t(r.status)].filter(Boolean).join(' · '):t('idle');
  $('testCSV').disabled=!r?.rows.length;
  const {m,plots}=r?report(r):{m:[],plots:[]};
  const c=r&&compare(r,history);
  $('comparison').textContent=c?t('match')+' · '+time(c.peer):r?.complete&&['cool','energy'].includes(r.kind)?t('pair'):'';
  if(r?.kind==='sweep'){
   const savings=plots.find(p=>p.label==='saving');
   if(savings)m.push(...savings.points.slice(0,-1).map(([d,v])=>[t('saving')+' · '+d+'%',v,'%']));
  }
  if(c){
   const cooling=r.kind==='cool',unit=cooling?'s':'W';
   m.push([cooling?'passive':'full',c.base,unit],['auto',c.auto,unit],[cooling?'coolSave':'energySave',c.pct,'%']);
   if(c.pct===null)$('comparison').textContent+=' · '+t('noBase');
   if(!cooling)m.push(['projection',c.annual,'kWh']);
   const other=report(c.peer);
   for(const chart of plots){
    const match=other.plots.find(p=>p.label===chart.label);
    if(match){chart.extra=match.points;chart.legend=[r.variant,c.peer.variant]}
   }
  }
  $('summary').replaceChildren(...m.map(([k,v,u])=>{
   const box=document.createElement('div'),b=document.createElement('b');box.className='reading';box.textContent=t(k);b.dir='ltr';b.textContent=fmt(v)+(u==='%'?'':' ')+u;box.append(b);return box;
  }));
  charts=plots.filter(p=>p.points.length);
  if(!charts.length)$('graphs').textContent=t('empty');
  else $('graphs').replaceChildren(...charts.map((p,i)=>{
   const box=document.createElement('div'),title=document.createElement('h3'),canvas=document.createElement('canvas'),btn=document.createElement('button');
   title.textContent=t(p.label)+' '+p.u;canvas.setAttribute('aria-label',title.textContent);canvas.role='img';
   btn.className='secondary';btn.textContent=t('png');btn.onclick=()=>download(canvas.toDataURL(),'racklab-'+r.kind+'-'+i+'.png');
   box.append(title,canvas,btn);return box;
  }));
  paint();
 }
 function paint(){
  if(panel.hidden)return;
  panel.querySelectorAll('canvas').forEach((canvas,i)=>graph(canvas,charts[i]));
 }
 function exportRun(){
  const r=view,c=compare(r,history),records=[];
  for(const item of [r,c?.peer].filter(Boolean)){
   const info={test:item.kind,start:new Date(item.at).toISOString(),status:item.status,mode:item.variant,sensor:item.sensor,setup:item.load,boot:item.boot,limit:item.limit};
   for(const [metric,value,unit] of report(item).m)records.push({...info,metric,value,unit});
   item.rows.forEach((row,i)=>records.push({...info,index:i+1,...row}));
  }
  if(c){
   records.push({metric:r.kind==='energy'?'energyReduction':'timeReduction',value:c.pct,unit:'%'});
   if(r.kind==='energy')records.push({metric:'annualProjection24x7',value:c.annual,unit:'kWh'});
  }
  if(r.kind==='sweep')for(const [pwm,value] of report(r).plots.find(p=>p.label==='saving')?.points||[])records.push({metric:'powerReduction',pwm,value,unit:'%'});
  const keys=[...new Set(records.flatMap(Object.keys))];
  const cell=v=>'"'+(typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'":'')+String(v??'').replaceAll('"','""')+'"';
  const csv=[keys.join(','),...records.map(row=>keys.map(k=>cell(row[k])).join(','))].join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
  download(url,'racklab-'+r.kind+'-'+r.at+'.csv');setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 window.addEventListener('pagehide',()=>{if(active)end('stopped')});
 document.addEventListener('visibilitychange',()=>{if(active&&controlled(kind)&&document.hidden)end('stopped')});
 setInterval(tick,250);
 return {sample,paint,translate};
}
function download(url,name){const a=document.createElement('a');a.href=url;a.download=name;a.click()}
function graph(canvas,p){
 const w=Math.max(225,canvas.clientWidth),h=260;
 canvas.width=w*3;canvas.height=h*3;
 const ctx=canvas.getContext('2d'),css=getComputedStyle(document.documentElement);
 ctx.scale(3,3);ctx.fillStyle=css.getPropertyValue('--panel')||'#fff';ctx.fillRect(0,0,w,h);
 ctx.direction='ltr';ctx.font='12px system-ui';
 const ink=css.getPropertyValue('--ink'),colors=[css.getPropertyValue('--teal'),css.getPropertyValue('--blue')||'#ad5515'];
 const all=p.points.concat(p.extra||[]),ys=all.map(v=>v[1]),maxX=Math.max(1,...all.map(v=>v[0]));
 const lo=p.label==='temp'?Math.floor(Math.min(...ys))-1:Math.min(0,...ys),hi=Math.max(...ys,lo+(p.label==='temp'?2:1)),left=58,right=w-17;
 const x=v=>left+v/maxX*(right-left),y=v=>212-(v-lo)/(hi-lo)*153;
 ctx.fillStyle=ink;ctx.textAlign='center';ctx.fillText(t(p.label)+(p.label==='pwm'?'':' '+p.u),w/2,17,w-8);
 ctx.fillText(t(p.x),w/2,253);
 for(let i=0;i<=4;i++){
  const v=lo+(hi-lo)*i/4;
  ctx.strokeStyle=css.getPropertyValue('--chart-grid');ctx.beginPath();ctx.moveTo(left,y(v));ctx.lineTo(right,y(v));ctx.stroke();
  ctx.textAlign='right';ctx.fillText(fmt(v),left-6,y(v)+4,50);
  ctx.textAlign='center';ctx.fillText(fmt(maxX*i/4),x(maxX*i/4),231,39);
 }
 for(const [i,series] of [p.points,p.extra].entries()){
  if(!series)continue;
  ctx.fillStyle=ctx.strokeStyle=colors[i];ctx.lineWidth=2;
  if(p.legend)ctx.fillText('● '+t(p.legend[i]),w*(i?0.72:0.28),39,w*.45);
  ctx.beginPath();series.forEach(([u,v])=>ctx.lineTo(x(u),y(v)));ctx.stroke();
  if(series.length<80)for(const [u,v] of series){ctx.beginPath();ctx.arc(x(u),y(v),3,0,Math.PI*2);ctx.fill()}
 }
}
