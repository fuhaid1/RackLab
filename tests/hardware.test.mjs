import test from 'node:test';
import assert from 'node:assert/strict';

test('MQTT starts automatically, persists telemetry and switches language', async () => {
  const nodes=new Map(),saved=new Map();
  function node(){return {dataset:{},setAttribute(){},removeAttribute(){},textContent:'',disabled:false,clientWidth:600,classList:{toggle(){}},append(){},replaceChildren(){},getContext(){return new Proxy({},{get:()=>()=>{}})}}}
  globalThis.document={getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)},createElement:node,querySelectorAll(){return []},body:node(),documentElement:node()};
  globalThis.window={addEventListener(){}};
  globalThis.document.addEventListener=()=>{};
  globalThis.location={hash:''};
  globalThis.localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
  globalThis.matchMedia=()=>({matches:false});
  globalThis.getComputedStyle=()=>({getPropertyValue:()=> '#668877'});
  globalThis.devicePixelRatio=1;
  let socket, sent;
  globalThis.WebSocket=class {constructor(url){this.url=url;this.readyState=1;socket=this}send(bytes){sent=new Uint8Array(bytes)}};
  const interval=globalThis.setInterval,timeout=globalThis.setTimeout;
  globalThis.setInterval=()=>0;globalThis.setTimeout=()=>0;
  try {
    await import('../dashboard/hardware.js');
    assert.equal(socket.url,'wss://broker.example.com/mqtt');
    socket.onopen();
    socket.onmessage({data:new Uint8Array([32,2,0,0]).buffer});
    socket.onmessage({data:new Uint8Array([144,5,0,1,0,0,0]).buffer});
    const frame={source:'hardware',boot:'test',uptime:5,outlet:32,co2:500,humidity:40,pm:10,alerts:[],door:false,water:false,mqtt_controls:true,command_session:123,heater_on:false};
    const enc=new TextEncoder(),topic=enc.encode('racklab/rack01/telemetry');
    const body=[0,topic.length,...topic,...enc.encode(JSON.stringify(frame))];
    let n=body.length,length=[];
    do {const digit=n%128;n=Math.floor(n/128);length.push(digit|(n?128:0));} while(n);
    socket.onmessage({data:new Uint8Array([48,...length,...body]).buffer});
    assert.equal(nodes.get('v-outlet').textContent,'32 °C');
    nodes.get('fanDuty').value='65';
    nodes.get('applyFan').onclick();
    let offset=1;
    while(sent[offset++] & 128){}
    const topicLength=(sent[offset]<<8)|sent[offset+1];
    offset+=2+topicLength;
    const command=JSON.parse(new TextDecoder().decode(sent.slice(offset)));
    assert.equal(command.cmd,'fan');
    assert.equal(command.percent,65);
    assert.equal(command.session,123);
    assert.equal(command.boot,'test');
    assert.equal(command.expires_uptime,15);
    assert.equal(nodes.get('applyFan').disabled,true);

    assert.equal(JSON.parse(saved.get('racklab-samples')).length,1);
    nodes.get('languageToggle').onclick();
    assert.equal(document.documentElement.dir,'rtl');
    assert.equal(saved.get('racklab-language'),'ar');
    assert.equal(nodes.has('usb'),false);
  } finally {globalThis.setInterval=interval;globalThis.setTimeout=timeout;}
});
