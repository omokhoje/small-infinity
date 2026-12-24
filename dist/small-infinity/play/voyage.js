import {orb} from './orbs.js';
import {bodyText,mile,meters as distanceLabel,num as decimal,speedText} from './units.js';
import {sizes,flightSpeed,groundSpeed} from './scale.js';
import {TravelClock} from './travel.js';
const c=299792458,year=31557600;
export const destinations=[
 {key:'moon',name:'Moon',d:384400000,caption:'Mean distance from Earth',pace:86400,interval:'1 day / s'},
 {key:'mars',name:'Mars',d:54600000000,caption:'Closest possible approach to Earth',pace:year,interval:'1 year / s'},
 {key:'proxima',name:'Proxima Centauri',d:4.246*c*year,caption:'The nearest star beyond the Sun',pace:year*1000000,interval:'1M years / s'}
].map(entry=>({...entry,span:entry.key==='proxima'?decimal(entry.d/(c*year))+' light-years':distanceLabel(entry.d)}));
// One body length traveled earns one human height. Size changes and
// shortcuts never alter distance already credited to the space journey.
export const credit=(mm,size)=>1.75*mm/size;
export const groundDistance=(meters,size)=>meters*size/1.75;
export function makeJourneys({getBody,timeStr,meters,measureMM,num,reset,onExit,bell}){
 const $=id=>document.getElementById(id);
 const dlg=$('spacePanel'),clock=new TravelClock();
 const forms=[
  ['human','Human','human'],['fly','Fairyfly','wings'],['crawl','Beetle','beetle'],['cell','Cell','cellIcon'],['micro','Bacterium','microIcon']
 ];
 const names=Object.fromEntries(forms);
 let garden,chosen,mm,flying,extra=0,rate=2,index=0,earned=0,lastSave=0,running=false,prevTime=0,raf=0,ping=null;
 try{
  const data=JSON.parse(localStorage.getItem('voyages'));
  if(data&&destinations[data.index]&&data.earned>=0&&Number.isFinite(data.earned)){earned=data.earned;index=data.index}
 }catch{}
 function save(){
  try{localStorage.setItem('voyages',JSON.stringify({index,earned}));lastSave=performance.now()}catch{}
 }
 window.addEventListener('pagehide',save);
 document.addEventListener('visibilitychange',()=>{save();prevTime=0;if(document.hidden)running=false});
 const body=()=>destinations[index];
 const span=()=>body().d;
 // The preview holds ground distance constant while the observer changes.
 // Saved progress is a separate total using the size of each real step.
 const route=()=>groundDistance(span(),mm);
 const progress=()=>Math.min(1,extra/route());
 const speed=()=>flying?flightSpeed(mm):groundSpeed(chosen,mm);
 const duration=s=>s===0?'0 s':s<1?num(s*1000)+' ms':s>=year*1e9?num(s/year/1e9)+' billion yr':s>=year*1e6?num(s/year/1e6)+' million yr':timeStr(s);
 const length=m=>m>=1e15?num(m/(c*year))+' ly':meters(m);
 const fraction=k=>k===0?'0%':k>=1?'100%':k<.001?'<0.1%':k>.999?'>99.9%':num(k*100)+'%';
 const terr=distance=>distance>=1e6?length(distance/1000):measureMM(distance);
 function add(distance){
  const before=earned,segment=credit(distance,getBody().size);earned+=segment;
  if(before<span()&&earned>=span())bell();
  if(performance.now()-lastSave>2200)save();
  return segment
 }
 const stars=Array.from({length:138},(_,i)=>[Math.abs(Math.sin(i*357.73)),(i*.61803398)%1,.4+1.25*((i*23)%101)/101]);
 const paths=destinations.map((b,i)=>'<button data-to="'+i+'"><span class="worldThumb"></span>'+b.name+'</button>').join('');
 const svg='<svg><use href="#close"/></svg>';
 const team=forms.map(([key,name,icon])=>'<button data-body="'+key+'"><svg aria-hidden="true"><use href="#'+icon+'"/></svg>'+name+'</button>').join('');
 dlg.innerHTML=`
 <div class="journeyHead"><span class="label"><svg><use href="#scale"/></svg>Space journeys</span><button aria-label="Back to garden" id="returnGarden">${svg}</button></div>
 <div id="worldTabs" role="group" aria-label="Destination">${paths}</div>
 <div class="routeHead"><h2 id="astroTitle"></h2><p>Each body length you travel counts as one human height on the route from Earth.</p></div>
 <div id="crewTabs" role="group" aria-label="Choose an organism for comparison">${team}</div>
 <div id="voyageBody"><strong id="observer"></strong><button id="flySwitch"></button></div>
 <div id="voyageReadout" aria-live="polite"><div><small id="earthDist"></small><b id="fullRoute"></b></div><div><small id="asBody"></small><b id="groundRoute"></b></div><div><small id="atSpeed"></small><b id="days"></b></div></div>
 <p id="oneFoot"></p>
 <div id="starScene"><canvas width="1320" height="310" id="skymap"></canvas><div id="pathLabels"><span>Earth</span><strong id="percent"></strong><span id="destination"></span></div></div>
 <div id="sim">
  <div id="scrub"><button id="tryMile">Try 1 mile</button><input id="routeRange" type="range" min="0" max="100000" step="1" aria-label="Distance preview"><button id="restart">Reset</button></div>
  <div id="travelProgress"><b id="previewGround"></b><span id="previewSpace"></span></div>
  <div id="previewRow"><button id="launch"></button><div id="speeds"><button data-rate="2">30 s trip</button><button data-rate="1"></button><button data-rate="0">Real time</button></div></div>
  <p id="clockInfo"></p>
  <p id="compareInstruction">Try 1 mile, then switch between Fairyfly and Cell. Watch how much of the route each covers.</p>
 </div>
 <div id="savedTrip"><span><b>Saved garden travel</b><span id="logbook"></span></span><button id="useGarden">Preview saved trip</button></div>
 <details id="whyScale"><summary>How distance, time and light compare</summary><p id="mathNote"></p><p id="timeNote"></p>
 <div id="radio"><button id="launchPing">Send light pulse</button><span id="pingTime"></span></div></details>
 <div id="spaceFoot"><p id="gardenName"></p><button id="backFly">Back to garden</button></div>`;
 const ctx=$('skymap').getContext('2d');
 function renderSky(now){
  const k=progress(),x0=116,x1=1204,L=x1-x0;
  ctx.clearRect(0,0,1320,310);
  for(const [x,y,s] of stars){
   ctx.fillStyle='rgba(215,244,252,'+(.58+.32*Math.sin(now*.0013+80*x))+')';
   ctx.beginPath();ctx.arc(1320*x,310*y,s,0,Math.PI*2);ctx.fill();
  }
  const curve=t=>[x0+t*L,164-65*Math.sin(Math.PI*t)];
  const trace=(f,color,width)=>{
   ctx.strokeStyle=color;ctx.lineWidth=width;
   ctx.beginPath();ctx.moveTo(...curve(0));
   for(let i=1;i<=88;i++)ctx.lineTo(...curve(i*f/88));
   ctx.stroke()
  };
  ctx.setLineDash([8,12]);trace(1,'#85a6b6',2);ctx.setLineDash([]);
  trace(k,'#ffd780',4);
  for(let i=1;i<10;i++){
   const t=i/10;
   ctx.fillStyle=t<=k?'#ffdea1':'#bbd6e4';
   ctx.beginPath();ctx.arc(...curve(t),i===5?6:3,0,Math.PI*2);ctx.fill()
  }
  function globe(name,x,size){
   ctx.drawImage(orb(name),x-size/2,164-size/2,size,size)
  }
  globe('earth',x0,188-93*k);
  globe(body().key,x1,124+97*k);
  if(ping){
   const f=Math.min(1,ping.elapsed/ping.time);
   if(f<1){
    const pos=curve(ping.start+(1-ping.start)*f);
    ctx.fillStyle='#72ffff';ctx.shadowColor='#5afcfb';ctx.shadowBlur=25;
    ctx.beginPath();ctx.arc(...pos,11,0,2*Math.PI);ctx.fill();
    ctx.shadowBlur=0
   }
  }
  const [x,y]=curve(k);
  ctx.save();ctx.translate(x,y);ctx.rotate(-.19*Math.cos(k*Math.PI));
  ctx.shadowColor='#131621';ctx.shadowBlur=12;
  ctx.lineWidth=4;ctx.strokeStyle='#091e26';ctx.fillStyle='#ffde90';
  ctx.beginPath();ctx.moveTo(25,0);ctx.lineTo(-19,-17);ctx.lineTo(-12,0);ctx.lineTo(-19,17);ctx.closePath();ctx.fill();ctx.stroke();
  if(running){ctx.strokeStyle='#9becff';ctx.beginPath();ctx.moveTo(-17,0);ctx.lineTo(-37-6*Math.sin(now*.02),0);ctx.stroke()}
  ctx.restore()
 }
 function label(id,text){if($(id).textContent!==text)$(id).textContent=text}
 const factor=()=>[1,body().pace,route()/speed()/30][rate];
 function paint(now){
  const k=progress(),ratio=extra/route(),left=Math.max(0,span()-credit(extra,mm)),simTime=running?clock.value:factor();
  renderSky(now);
  label('percent',ratio>=1.05?num(ratio)+' trips':k>=1?'Arrived':fraction(k));
  label('previewGround',terr(extra)+' on the ground');
  label('previewSpace',length(credit(extra,mm))+' at human scale');
  $('routeRange').value=Math.round(k*100000);
  $('routeRange').setAttribute('aria-valuetext',terr(extra)+' · '+fraction(k));
  label('launch',k>=1?'Replay':running?'Pause':extra>0?'Continue':'Play preview');
  const sameMile=!running&&extra===mile&&k<1;
  label('clockInfo',sameMile?'One mile as a '+names[chosen].toLowerCase()+' covers '+fraction(k)+' of the human trip.':k>=1?'This ground distance covers '+num(ratio)+' '+(ratio>=1.05?'trips.':'trip.'):(rate===0?'Real time · Watch the ground distance change.':'1 second shows '+duration(simTime)+' of travel.')+' '+(running||extra?'Time left at normal speed · '+duration((route()-extra)/speed()):''));
  label('pingTime',ping?(ping.elapsed>=ping.time?'Received after '+duration(ping.time):'Signal arrives in '+duration(ping.time-ping.elapsed)):'From here, light takes '+duration(left/c)+' one way.');
  $('launchPing').disabled=left<=0;
 }
 function animate(now){
  if(!dlg.open)return;
  const dt=prevTime?Math.max(0,Math.min(.5,(now-prevTime)/1000)):0;prevTime=now;
  if(running){
   extra=Math.min(route(),extra+dt*clock.step(dt,factor())*speed());
   if(progress()>=1){running=false;bell()}
  }
  if(ping&&ping.elapsed<ping.time)ping.elapsed+=dt;
  paint(now);
  raf=requestAnimationFrame(animate)
 }
 function chooseRate(value){
  rate=value;prevTime=0;
  dlg.querySelectorAll('[data-rate]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.rate===rate))
 }
 function traveler(key){
  chosen=key;
  mm=chosen===garden.key?garden.size:sizes[chosen];
  flying=chosen==='fly'&&(garden.key!=='fly'||garden.air);
  running=false;ping=null;prevTime=0;
  dlg.querySelectorAll('[data-body]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.body===chosen));
  describe()
 }
 function describe(){
  const name=names[chosen],d=body(),pace=speed();
  const verb=flying?'flying':chosen==='crawl'?'crawling':chosen==='micro'||chosen==='cell'?'moving':'walking';
  label('astroTitle','How far is '+(index===0?'the ':'')+d.name+' at your scale?');
  label('observer',name+' · '+bodyText(mm)+' · '+verb);
  $('flySwitch').hidden=chosen!=='fly';
  label('flySwitch',flying?'Try walking':'Try flying');
  label('earthDist',index===1?'Earth to Mars · min':index===2?'Earth to star':'Earth to Moon');
  label('fullRoute',d.span);
  label('asBody',name+' travels');
  label('groundRoute',terr(route()));
  label('atSpeed','At '+speedText(pace));
  label('days',duration(route()/pace));
  label('oneFoot',mm===sizes.human?'Switch to Cell to see how one foot becomes '+length(credit(304.8,sizes.cell))+'.':'One foot at this scale equals '+length(credit(304.8,mm))+' of human travel.');
  label('destination',d.name);
  label('logbook',length(earned)+' at human scale · '+fraction(earned/d.d)+' of this trip');
  $('useGarden').disabled=earned===0;
  label('gardenName','You’re still a '+names[garden.key].toLowerCase()+' in the garden. Previews leave your position unchanged.');
  label('mathNote',d.caption+' · '+d.span+'. Divide the route by a human height ('+bodyText(sizes.human)+'), then multiply by your body size ('+bodyText(mm)+'). The icons are enlarged. The model uses body lengths to compare reach.');
  label('timeNote','Travel time assumes continuous motion at the displayed speed. The beetle and cell both move 5.4 body lengths per second in this model, so they take equal time to cover different distances. Saved travel adds up each stretch at the size you used. Jumps and previews add nothing. The light pulse follows real time.');
  paint(performance.now())
 }
 function select(i){
  index=i;running=false;ping=null;extra=0;prevTime=0;save();
  dlg.querySelectorAll('[data-to]').forEach(el=>{
   el.setAttribute('aria-pressed',+el.dataset.to===index);
   if(!el.firstChild.childElementCount){
    const c=document.createElement('canvas');c.width=c.height=80;c.getContext('2d').drawImage(orb(destinations[+el.dataset.to].key),0,0,80,80);
    el.firstChild.append(c)
   }
  });
  dlg.querySelector('[data-rate="1"]').textContent=body().interval;
  chooseRate(2);describe()
 }
 function open(destination){
  reset();
  const g=getBody();
  garden={...g,key:g.mode==='cell'&&g.size<=sizes.micro*1.001?'micro':g.mode};
  extra=0;
  dlg.showModal();dlg.scrollTop=0;
  traveler(garden.key);select(destination??index);
  cancelAnimationFrame(raf);raf=requestAnimationFrame(animate)
 }
 function scrub(to){
  running=false;ping=null;extra=to;paint(performance.now())
 }
 $('routeRange').oninput=e=>scrub(route()*Number(e.target.value)/100000);
 dlg.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.to!==undefined)return select(+b.dataset.to);
  if(b.dataset.body)return traveler(b.dataset.body);
  if(b.dataset.rate!==undefined)return chooseRate(+b.dataset.rate);
  if(b.id==='flySwitch'){flying=!flying;running=false;describe()}
  if(b.id==='returnGarden'||b.id==='backFly')return dlg.close();
  if(b.id==='useGarden')scrub(groundDistance(earned,mm));
  if(b.id==='launchPing'&&progress()<1){
   running=false;ping={time:(1-progress())*span()/c,elapsed:0,start:progress()}
  }
  if(b.id==='restart')scrub(0);
  if(b.id==='tryMile')scrub(mile);
  if(b.id==='launch'){
   if(progress()>=1)extra=0;
   ping=null;prevTime=0;running=!running;
   if(running)clock.step(5,factor())
  }
 };
 dlg.addEventListener('close',()=>{cancelAnimationFrame(raf);running=false;onExit()});
 return {add,open}
}
