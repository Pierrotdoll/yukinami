// 山頂付近の積雪。気温と降水の過去約3か月分から、雨と雪の分かれ方、融け方、締まり方を1時間ずつ計算する。
// 係数は、2026年12月の観測所とスキー場の積雪(38地点)に合うように決めた(tools/snowfit/cal2.py)
(g=>{
const C={tc:1.5,ddf:4,tau:22,rmax:390,gm:.2,k:1.05};
const LV=[925,850,800,700]; // 山頂の高さの風を読む気圧面
const VARS=['temperature_2m','precipitation','weather_code','is_day','precipitation_probability','wind_speed_10m','wind_direction_10m','wind_gusts_10m'],UP=[...LV.flatMap(l=>[`wind_speed_${l}hPa`,`wind_direction_${l}hPa`,`geopotential_height_${l}hPa`])];
// 標高topの地点。highがtrueなら上空の風も取る
const url=(p,top,high,past=92)=>`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}${top==null?'':`&elevation=${top}`}&past_days=${past}&forecast_days=14&timezone=auto&wind_speed_unit=ms&hourly=snow_depth,${VARS}${high?','+UP:''}`;
function pack(r,top,high){
  const h=r.hourly,n=h.time.length,T=h.temperature_2m,P=h.precipitation;
  let H=(h.snow_depth.find(v=>v!=null)||0)*100,S=H*2.5; // 水量mmと深さcm。最初の積雪は密度250で始める
  const fall=[],depth=[],code=[];
  for(let j=0;j<n;j++){
    const t=T[j],p=(P[j]??0)*C.k;if(t==null||P[j]==null){fall.push(null);depth.push(null);code.push(h.weather_code[j]);continue}
    const f=Math.max(0,Math.min(1,(C.tc+1-t)/2)),s=p*f,ns=Math.max(60,Math.min(150,67.9+51.3*Math.exp(Math.min(t,3)/2.6))),w=Math.max(t,0);
    H+=s/ns*100;S+=s;const left=Math.max(S-w*C.ddf/24-C.gm/24-p*(1-f)*w*.0125,0),q=S>0?left/S:0;S*=q;H*=q;
    if(H>0){const d=S/H*100;H=S/Math.min(900,Math.max(d,d+(C.rmax-d)/C.tau/24))*100}
    fall.push(s/ns*100);depth.push(H/100);
    let c=h.weather_code[j];if(c>=51&&c<=86){const sh=c>=80&&![85,86].includes(c)||c==85||c==86;c=f>=.5?(sh?85:p>=3?75:p>=1?73:71):(sh?80:p>=3?65:p>=1?63:61)}code.push(c)}
  // 風は、山頂の高さをはさむ2つの気圧面の間を直線でつなぐ
  const ws=high?[]:h.wind_speed_10m,wd=high?[]:h.wind_direction_10m;
  if(high)for(let j=0;j<n;j++){
    const L=LV.map(l=>[h[`geopotential_height_${l}hPa`]?.[j],h[`wind_speed_${l}hPa`]?.[j],h[`wind_direction_${l}hPa`]?.[j]]).filter(x=>x.every(v=>v!=null)).sort((a,b)=>a[0]-b[0]);
    if(!L.length){ws.push(null);wd.push(null);continue}
    let i=L.findIndex(x=>x[0]>=top);if(i<0)i=L.length-1;const b=L[i],a=L[Math.max(0,i-1)],k=b==a?0:Math.max(0,Math.min(1,(top-a[0])/(b[0]-a[0])));
    const uv=([,s,d])=>[s*Math.sin(d*Math.PI/180),s*Math.cos(d*Math.PI/180)],A=uv(a),B=uv(b),u=A[0]+(B[0]-A[0])*k,v=A[1]+(B[1]-A[1])*k;
    ws.push(Math.hypot(u,v));wd.push((Math.atan2(u,v)*180/Math.PI+360)%360)}
  const cut=x=>x.slice(-14*24);
  return{time:cut(h.time),temperature_2m:cut(T),precipitation:cut(P),precipitation_probability:cut(h.precipitation_probability),is_day:cut(h.is_day),weather_code:cut(code),snowfall:cut(fall),snow_depth:cut(depth),wind_speed_10m:cut(ws),wind_direction_10m:cut(wd),wind_gusts_10m:cut(high?T.map(()=>null):h.wind_gusts_10m)}}
g.SUMMIT={url,pack,C};
})(globalThis);
