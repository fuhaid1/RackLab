export const duties=[0,20,35,50,65,80,100];
export const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
export const reduction=(base,value)=>base>0?100*(1-value/base):null;
export const counters={door:'doorCount',motion:'pir_pulses',vibration:'vibrationCount',water:'water',lux:'lux'};
export function hits(key,a,b){
 const k=counters[key];
 if(key==='water')return Number(b.water===true && a.water===false);
 if(key==='lux')return Number(Number.isFinite(b.lux)&&b.lux<=a.lux*0.5);
 return Math.max(0,b[k]-a[k]);
}
export function report(r){
 const {rows:a,kind:k}=r, n=a.length,first=a[0],last=a.at(-1);
 const m=[],plots=[],values=f=>a.map(f).filter(Number.isFinite);
 const stat=(label,v,u='')=>m.push([label,v,u]);
 const plot=(label,u,points,x='sec')=>plots.push({label,u,points,x});
 const line=(label,u,f)=>plot(label,u,a.map(d=>[d.s,f(d)]).filter(p=>Number.isFinite(p[1])));
 if(!n)return {m,plots};
 if(k==='delivery'){
  const gaps=a.slice(1).map((d,i)=>d.s-a[i].s);
  const total=last.seq-first.seq+1;
  stat('delivery',100*n/total,'%'); stat('received',n);stat('missing',total-n);
  if(gaps.length){stat('meanGap',mean(gaps),'s');stat('maxGap',Math.max(...gaps),'s');}
  plot('interval','s',gaps.map((v,i)=>[a[i+1].s,v]));
  line('missing','',d=>d.lost);
 }else if(k==='ping'||k==='event'||k==='recover'){
  const good=a.filter(d=>d.ok), times=good.map(d=>d.delay).sort((a,b)=>a-b);
  stat('success',100*good.length/n,'%');stat('passed',good.length);stat('attempts',n);
  const unit=k==='ping'?'ms':'s';
  if(times.length){stat('avg',mean(times),unit);stat('min',times[0],unit);stat('p95',times[Math.ceil(times.length*.95)-1],unit);stat('max',times.at(-1),unit);}
  plot('delay',unit,a.flatMap((d,i)=>d.ok?[[i+1,d.delay]]:[]),'attempts');
  plot('success','%',a.map((d,i)=>[i+1,d.ok?100:0]),'attempts');
 }else if(k==='meter'){
  stat('pairs',n);stat('mae',mean(values(d=>d.error)),r.unit);
  const p=values(d=>d.percent);
  if(p.length){stat('mape',mean(p),'%');stat('eligible',p.length);}
  plot('error',r.unit,a.map((d,i)=>[i+1,d.error]),'pairs');
 }else if(k==='quiet'){
  for(const key of ['door','motion','vibration','water'])stat(key,last[key]);
  if(last.s>0)stat('rate',(last.door+last.motion+last.vibration+last.water)*3600/last.s,'/h');
  line('events','',d=>d.door+d.motion+d.vibration+d.water);
 }else if(k==='sweep'){
  const points=duties.flatMap(v=>{
   const set=a.filter(d=>d.pwm===v);
   return set.length?[[v,mean(set.map(d=>d.power))]]:[];
  });
  const base=points.find(p=>p[0]===100)?.[1];
  for(const [v,w] of points)stat(v+'%',w,'W');
  plot('power','W',points,'pwm');
  if(base>0)plot('saving','%',points.map(([v,w])=>[v,reduction(base,w)]),'pwm');
 }else{
  stat('startTemp',first.temp,'°C');stat('endTemp',last.temp,'°C');
  stat('peak',Math.max(...values(d=>d.temp)),'°C');stat('avgTemp',mean(values(d=>d.temp)),'°C');
  if(k==='energy'){
   stat('energy',last.wh-first.wh,'Wh');if(last.s>0)stat('avgPower',(last.wh-first.wh)*3600/last.s,'W');
   stat('hot',a.slice(1).reduce((v,d,i)=>v+(a[i].temp>35?d.s-a[i].s:0),0),'s');
   line('power','W',d=>d.power);
  }
  stat('elapsed',last.s,'s');
  line('temp','°C',d=>d.temp);line('pwm','%',d=>d.pwm);
 }
 return {m,plots};
}
// Pair only finished, independent runs under matching settings.
export function compare(r,history){
 if(!r.complete||!['energy','cool'].includes(r.kind))return;
 const peer=history.find(d=>d.complete&&d.kind===r.kind&&d.variant!==r.variant&&d.limit===r.limit&&
  d.load===r.load&&Math.abs(d.rows[0].temp-r.rows[0].temp)<=0.5);
 if(!peer)return;
 const [base,auto]=r.variant==='auto'?[peer,r]:[r,peer];
 const metric=d=>d.kind==='cool'?d.rows.at(-1).s:(d.rows.at(-1).wh-d.rows[0].wh)*3600/d.rows.at(-1).s;
 const b=metric(base),v=metric(auto);
 return {peer,base:b,auto:v,pct:reduction(b,v),annual:(b-v)*8.76};
}
