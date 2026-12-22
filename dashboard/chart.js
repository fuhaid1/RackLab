const graphs=[['trend','outlet','°C'],['co2Trend','co2','ppm'],['pmTrend','pm','µg/m³']];
export function draw(samples, locale, waiting) {
  const el = id => document.getElementById(id);
  if(el('overviewPanel').hidden)return;
  const colors=getComputedStyle(document.documentElement);
  for(const [id,key,unit] of graphs){
    const canvas=el(id),ctx=canvas.getContext('2d');
    const width=Math.max(1,canvas.clientWidth),height=145;
    canvas.width=width*devicePixelRatio;canvas.height=height*devicePixelRatio;
    ctx.scale(devicePixelRatio,devicePixelRatio);
    ctx.direction="ltr";ctx.textAlign="left";
    const rows=samples.slice(-60),values=rows.map(row=>row[key]).filter(Number.isFinite);
    ctx.font='12px system-ui';ctx.fillStyle=colors.getPropertyValue('--chart-label');
    if(!values.length){ctx.fillText(waiting+' '+unit,12,76);continue}
    const low=Math.floor(Math.min(...values))-1,high=Math.ceil(Math.max(...values))+1;
    const y=value=>height-30-(value-low)/(high-low)*(height-50);
    for(const tick of [low,high]){
      ctx.fillStyle=colors.getPropertyValue('--chart-label');ctx.fillText(String(tick),2,y(tick)+3);
      ctx.fillStyle=colors.getPropertyValue('--chart-grid');ctx.fillRect(40,y(tick),width-42,1);
    }
    const first=Date.parse(rows[0].time),end=Date.parse(rows.at(-1).time);
    let gap=true;ctx.strokeStyle=colors.getPropertyValue('--chart-line');ctx.lineWidth=2;ctx.beginPath();
    for(const row of rows){
      if(!Number.isFinite(row[key])){gap=true;continue}
      const x=40+(Date.parse(row.time)-first)/Math.max(1,end-first)*(width-48),v=y(row[key]);
      if(gap){ctx.moveTo(x,v);ctx.fillStyle=ctx.strokeStyle;ctx.fillRect(x-1,v-1,3,3)}else ctx.lineTo(x,v);
      gap=false;
    }
    ctx.stroke();ctx.fillStyle=colors.getPropertyValue('--chart-label');
    const stamp=ms=>new Date(ms).toLocaleTimeString(locale, {hour:'2-digit',minute:'2-digit',second:'2-digit'});
    ctx.fillText(stamp(first),40,height-5);if(width>220)ctx.fillText(stamp(end),width-78,height-5);
  }
}
