// Small MQTT 3.1.1 WebSocket transport. QoS 0 telemetry / commands; QoS 1 subscriptions.
const enc=new TextEncoder(),dec=new TextDecoder();
const str=s=>{const b=enc.encode(s);return [b.length>>8,b.length&255,...b]};
function packet(type,body){let n=body.length,l=[];do{let b=n%128;n=Math.floor(n/128);l.push(b|(n?128:0))}while(n);return new Uint8Array([type,...l,...body])}
export class Mqtt {
 constructor({url,topic,onData,onStatus,username='',password=''}){this.url=url;this.topic=topic;this.username=username;this.password=password;this.onData=onData;this.onStatus=onStatus;this.ready=false;this.closed=false;this.buffer=new Uint8Array();this.ping=null;this.retry=null;this.connect()}
 connect(){if(this.closed)return;this.onStatus('Connecting');try{this.ws=new WebSocket(this.url,['mqtt'])}catch(e){this.onStatus(e.message);return}this.ws.binaryType='arraybuffer';this.lastPacketAt=Date.now();this.timeout=setTimeout(()=>this.ws.close(),12000);
 this.ws.onopen=()=>{const auth=this.username?128|(this.password?64:0):0;this.ws.send(packet(0x10,[...str('MQTT'),4,2|auth,0,30,...str('rackweb-'+Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>b.toString(16).padStart(2,'0')).join('')),...(auth?str(this.username):[]),...(auth&64?str(this.password):[])]));};
 this.ws.onmessage=e=>this.receive(new Uint8Array(e.data));
 this.ws.onerror=()=>this.onStatus('Connection error');
 this.ws.onclose=()=>{clearTimeout(this.timeout);clearInterval(this.ping);this.buffer=new Uint8Array();this.ready=false;this.onStatus(this.closed?'Disconnected':'Disconnected • retrying');if(!this.closed)this.retry=setTimeout(()=>this.connect(),5000)};
 }
 receive(chunk){this.lastPacketAt=Date.now();const all=new Uint8Array(this.buffer.length+chunk.length);all.set(this.buffer);all.set(chunk,this.buffer.length);this.buffer=all;
 while(this.buffer.length>1){let n=0,m=1,i=1,b;do{if(i>=this.buffer.length)return;b=this.buffer[i++];n+=(b&127)*m;m*=128;if(m>268435456){this.ws.close();return}}while(b&128);if(this.buffer.length<i+n)return;const kind=this.buffer[0]>>4,flags=this.buffer[0]&15,body=this.buffer.slice(i,i+n);this.buffer=this.buffer.slice(i+n);
 if(kind===2){if(body[1]!==0){this.onStatus('Broker rejected connection');this.close();return}this.ws.send(packet(0x82,[0,1,...str(this.topic+'/telemetry'),0,...str(this.topic+'/ack'),0,...str(this.topic+'/status'),0]));}
 if(kind===9){clearTimeout(this.timeout);if([...body.slice(2)].some(v=>v===128)){this.onStatus('Subscription rejected');this.close();return}this.ready=true;this.onStatus('Subscribed • waiting for device');this.ping=setInterval(()=>{if(Date.now()-this.lastPacketAt>45000){this.ws.close();return}if(this.ws.readyState===1)this.ws.send(packet(0xc0,[]))},15000)}
 if(kind===3){const len=(body[0]<<8)|body[1],topic=dec.decode(body.slice(2,2+len));let off=2+len;const qos=(flags>>1)&3;if(qos)off+=2;try{this.onData(topic,JSON.parse(dec.decode(body.slice(off))),{retained:!!(flags&1)})}catch{this.onStatus('Ignored invalid message')}}
 }}
 publish(data){if(!this.ready||this.ws.readyState!==1)throw new Error('MQTT is not connected');this.ws.send(packet(0x30,[...str(this.topic+'/command'),...enc.encode(JSON.stringify(data))]))}
 close(){this.closed=true;clearTimeout(this.retry);clearTimeout(this.timeout);clearInterval(this.ping);if(this.ws&&this.ws.readyState===1)this.ws.send(packet(0xe0,[]));this.ws?.close();this.ready=false}
}
