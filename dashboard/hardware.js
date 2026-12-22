import { broker } from './config.js';
import { Mqtt } from './mqtt.js';
import { draw } from './chart.js';
import { ar } from './i18n.js';
import { createLab } from './testing.js';
ar.Testing='الاختبارات';

const el = id => document.getElementById(id);
const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
let storageFailed = false;
function save(key, value) {
  try { localStorage.setItem(key, value); return true; }
  catch { return false; }
}
let language = read('racklab-language') === 'ar' ? 'ar' : 'en';
let theme = read('racklab-color-mode') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const t = value => language === 'ar' ? ar[value] || value : value;
const locale = () => language === 'ar' ? 'ar-SA' : 'en-GB';
const metrics = [['outlet','Rack temperature','°C'],['pm','Fine particles','µg/m³'],['co2','Carbon dioxide','ppm'],['voltage','Voltage','V'],['current','Current','A'],['power','Power','W'],['fan_request_percent','Fan command','%']];
const readings = [['ambient','Air temperature','°C'],['humidity','Humidity','%'],['bmp_temperature','Barometer temperature','°C'],['barometer_humidity','BME280 humidity','%'],['lux','Light level','lx'],['pressure','Pressure','hPa'],['pm1','PM1','µg/m³'],['pm10','PM10','µg/m³'],['shunt_mv','Shunt voltage','mV'],['water_mv','Water probe','mV'],['water','Water',''],['door','Door',''],['motion','Motion',''],['pir_pin_high','PIR signal',''],['vibration','Vibration',''],['vibrationCount','Vibration count',''],['doorCount','Door openings',''],['doorDuration','Door duration','s'],['energy','Energy','Wh']];
const states = {water:['Dry','Detected'],door:['Closed','Open'],motion:['Clear','Detected'],vibration:['Clear','Detected'],pir_pin_high:['LOW','HIGH']};
let samples = [];
try {
  const stored = JSON.parse(read('racklab-samples') || '[]');
  if (Array.isArray(stored)) samples = stored.filter(row => row && typeof row.time === 'string' && Array.isArray(row.alerts)).slice(-1800);
} catch {}
let device = null, lastSeen = 0, status = 'Connecting', client;
let pending = null, controlMessage = '';
function commandId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('');
}
function sendCommand(body,done=()=>{}) {
  if (!client?.ready || !device?.mqtt_controls || !lastSeen ||
      Date.now()-lastSeen>=8500 || pending) return done(false,0,'busy');
  const id=commandId();
  const boot=device.boot;
  pending={id,boot,done,start:performance.now(),timer:setTimeout(()=>{
    pending=null;
    done(false,7000,'timeout');
    controlMessage='No confirmation received; check the reported state.';
    render();
  },7000)};
  controlMessage='Waiting for device confirmation';
  try {
    client.publish({...body,id,boot,session:device.command_session,
      expires_uptime:device.uptime+10});
  } catch {
    clearTimeout(pending.timer);pending=null;
    done(false,0,'offline');
    controlMessage='Command could not be sent';
  }
  render();
}
function acknowledgement(data) {
  if (!pending || data?.type!=='ack' || data.id!==pending.id || data.boot!==pending.boot) return;
  const request=pending;
  clearTimeout(pending.timer);pending=null;
  request.done(data.ok===true,performance.now()-request.start,data.message);
  controlMessage=data.ok ? 'Device accepted the command' : data.message;
  // State is confirmed by the following telemetry packet.
  render();
}
function format(key, unit = '', row = device) {
  const value = row?.[key];
  if (typeof value === 'boolean' && states[key]) return t(states[key][Number(value)]);
  return Number.isFinite(value) ? value.toLocaleString(locale(), {maximumFractionDigits:3}) + ' ' + unit : '—';
}
function cells(id, definitions) {
  el(id).replaceChildren(...definitions.map(([key,name,unit]) => {
    const box = document.createElement('div');
    box.className = id === 'metrics' ? 'metric' : 'reading';
    const label = document.createElement('span');
    label.textContent = t(name);
    const value = document.createElement('b');
    value.id = 'v-' + key;
    box.append(label,value);
    return box;
  }));
}
const lab=createLab({sendCommand,commandId,read,save,live:()=>client?.ready && lastSeen && Date.now()-lastSeen<8500 ? device : null,busy:()=>!!pending});
function redraw() { draw(samples, locale(), t('Waiting')); lab.paint(); }
function route() {
  const page = ['#advanced','#logs','#testing'].includes(location.hash) ? location.hash : '#overview';
  el('testingPanel').hidden=page!=='#testing';
  if(page==='#testing'){el('navTesting').setAttribute('aria-current','page');el('pageTitle').textContent=t('Testing');}
  else el('navTesting').removeAttribute('aria-current');
  lab.translate();
  for (const [hash,panel,nav,title] of [['#overview','overviewPanel','navOverview','Overview'],['#advanced','advancedPanel','navAdvanced','Advanced Data'],['#logs','logsPanel','navLogs','Data logs']]) {
    el(panel).hidden = hash !== page;
    if (hash === page) { el(nav).setAttribute('aria-current','page'); el('pageTitle').textContent = t(title); }
    else el(nav).removeAttribute('aria-current');
  }
  document.title = 'RackLab · ' + el('pageTitle').textContent;
  renderLog(); redraw();
}
function translate() {
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.dataset.theme = theme;
  document.querySelectorAll('[data-t]').forEach(node => node.textContent = t(node.dataset.t));
  el('languageToggle').textContent = language === 'ar' ? 'English' : 'العربية';
  el('themeToggle').textContent = t(theme === 'dark' ? 'Light mode' : 'Dark mode');
  cells('metrics',metrics); cells('readings',readings); route(); render();
}
function renderLog() {
  el('logCount').textContent = t('Recorded samples') + ' · ' + samples.length.toLocaleString(locale());
  el('export').disabled = !samples.length;
  el('storageStatus').textContent = storageFailed ? t('Storage unavailable; export your samples before closing this page.') : '';
  el('logRows').replaceChildren(...samples.slice(-30).reverse().map(row => {
    const tr = document.createElement('tr');
    for (const text of [new Date(row.time).toLocaleString(locale()),format('outlet','°C',row),format('power','W',row),row.alerts.map(t).join(' · ')]) {
      const td = document.createElement('td'); td.textContent = text; tr.append(td);
    }
    return tr;
  }));
}
function render() {
  const fresh = client?.ready && lastSeen && Date.now() - lastSeen < 8500;
  el('status').textContent = t(fresh ? 'Live' : lastSeen ? 'Stale readings' : 'Waiting for data');
  el('status').classList.toggle('live',Boolean(fresh));
  document.body.classList.toggle('stale',!fresh);
  el('connection').textContent = 'MQTT · ' + t(status);
  for (const [key,,unit] of [...metrics,...readings]) el('v-'+key).textContent = format(key,unit);
  const alerts = device?.alerts || [];
  const partial = device && ['outlet','co2','pm','humidity'].some(k => !Number.isFinite(device[k]));
  el('health').textContent = t(!fresh ? 'Waiting for rack' : alerts.length ? 'Attention needed' : partial ? 'Partial readings' : 'Operating normally');
  el('health').dataset.state = !fresh || partial ? 'unknown' : alerts.length ? 'alert' : 'ok';
  el('alerts').textContent = fresh ? alerts.length ? alerts.map(t).join(' · ') : t('No active alerts') : '';
  el('conditions').textContent = fresh ? ['door','water','motion'].map(k => t({door:'Door',water:'Water',motion:'Motion'}[k])+' · '+format(k)).join(' / ') : '';
  el('fan').textContent = format(Number.isFinite(device?.fan_applied_percent) ? 'fan_applied_percent' : 'fan_request_percent','%');
  el('mode').textContent = device ? t(device.fan_test ? 'Fan test' : device.mode === 'auto' ? 'Automatic' : 'Manual') : '';
  const controlsReady = fresh && device?.mqtt_controls === true;
  el('autoControl').disabled = el('applyFan').disabled = el('fanDuty').disabled = !controlsReady || !!pending;
  if(device?.trial_owner)el('applyFan').disabled=el('fanDuty').disabled=true;
  const heaterSafe = !device?.trial_owner && Number.isFinite(device?.outlet) && device.outlet < 40 && device.water === false;
  el('heaterControl').disabled = !controlsReady || !!pending || (!device?.heater_on && !heaterSafe);
  el('heaterControl').textContent = t(device?.heater_on ? 'Turn heater off' : 'Turn heater on');
  el('heaterState').textContent = typeof device?.heater_on === 'boolean' ?
    t(device.heater_on ? 'On' : 'Off') + ' · ' +
    (device.heater_on ? device.heater_remaining_s + ' ' + t('seconds remaining') : t(device.heater_reason || 'off')) : '—';
  el('controlStatus').textContent = t(controlMessage ||
    (device && !device.mqtt_controls ? 'Update the ESP32 firmware to enable MQTT controls.' :
     !controlsReady ? 'Controls need a fresh MQTT reading.' : ''));
  el('raw').textContent = device ? JSON.stringify(device,null,2) : t('Waiting for data');
  el('updated').textContent = lastSeen ? t('Last sample')+' · '+new Date(lastSeen).toLocaleString(locale()) : '';
}
function receive(data) {
  if (data?.source !== 'hardware' || typeof data.boot !== 'string' || !Number.isFinite(data.uptime) || !Array.isArray(data.alerts) || !data.alerts.every(a => typeof a === 'string')) return;
  if (device?.boot === data.boot && device.uptime === data.uptime) return;
  device = data; lastSeen = Date.now();
  lab.sample(data);
  samples.push({...data,time:new Date(lastSeen).toISOString()});
  if (samples.length > 1800) samples.splice(0,samples.length-1800);
  storageFailed = !save('racklab-samples',JSON.stringify(samples));
  render(); renderLog(); redraw();
}
function csvCell(value) {
  let text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"','""') + '"';
}
el('export').onclick = () => {
  const keys = ['time',...new Set(samples.flatMap(Object.keys).filter(k => k !== 'time'))];
  const csv = [keys.map(csvCell).join(','),...samples.map(row => keys.map(k => csvCell(row[k])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
  const a = document.createElement('a'); a.href = url; a.download = 'racklab-'+new Date().toISOString().slice(0,10)+'.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
};
el('fanDuty').oninput = () => { el('dutyValue').textContent=el('fanDuty').value+'%'; };
el('autoControl').onclick = () => sendCommand({cmd:'auto'});
el('applyFan').onclick = () => sendCommand({cmd:'fan',percent:Number(el('fanDuty').value)});
el('heaterControl').onclick = () => sendCommand({cmd:'heater',on:!device?.heater_on});
el('languageToggle').onclick = () => { language = language === 'ar' ? 'en' : 'ar'; save('racklab-language',language); translate(); };
el('themeToggle').onclick = () => { theme = theme === 'dark' ? 'light' : 'dark'; save('racklab-color-mode',theme); translate(); };
window.addEventListener('hashchange',route);
window.addEventListener('resize',redraw);
translate();
client = new Mqtt({
  ...broker,
  onStatus: value => { status = value; render(); },
  onData: (topic,data,meta) => {
    if(meta.retained)return;
    if(topic === broker.topic + '/telemetry')receive(data);
    if(topic === broker.topic + '/ack')acknowledgement(data);
  }
});
setInterval(render,1000);
