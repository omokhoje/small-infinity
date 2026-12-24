import * as T from './three.module.js';
import {destinations,credit,groundDistance} from './voyage.js';
import {sizes,groundSpeed,shapeFor} from './scale.js';
import {orb} from './orbs.js';
import {carX,carZ,carStartX} from './land.js';
import {farView} from './farviews.js';
import {meters as distanceLabel} from './units.js';

const $=id=>document.getElementById(id);
const {PI,sin,cos,hypot,max,min,log10}=Math;
const rad=PI/180;
const refs=[
 {...destinations[0],angle:313,color:'#b6e0ff',short:'Moon'},
 {...destinations[1],angle:253,color:'#ff967b',short:'Mars'},
 {key:'sun',name:'Sun',d:149597870700,get span(){return distanceLabel(this.d)},caption:'One astronomical unit',angle:164,color:'#ffdd77',short:'Sun'},
 {...destinations[2],angle:27,color:'#ff9479',short:'Proxima'}
];
const remote=[
 ['tower','Water tower',450,275,32,'Tower'],
 ['beacon','Lighthouse',2200,60,45,'Lighthouse'],
 ['summit','Snow peak',312000,207,3200,'Peak'],
 ['island','Volcanic island',855000,114,850,'Island']
].map(([key,name,m,angle,height,short],i)=>({key,name,height,short,x:m*1000*sin(angle*rad),z:-m*1000*cos(angle*rad),ref:[0,0,1,2][i]}));
const presets=[['Human',sizes.human],['Fly',sizes.fly],['Beetle',sizes.crawl],['Cell',sizes.cell],['Bacterium',sizes.micro]];
const compact=['Dew','Ladybug','Daisy','Seed','Penny','Key','Pencil','Mug','Table','Oak','Gap','Car','House','Fence'];
const yardOrder=[12,11,13,8,9,7,4,5,6,0,1,2,3,10];
const groundKeys=[7,4,5,6,0,1,2,3,10];
const astroRadius=m=>199*log10(1+m)/16.92;
const label=mm=>presets.find(a=>a[1]===mm)?.[0]||'Custom';
const tiny=mm=>mm<=1;
const skyColor='#ffda88';
const compareSize=mm=>mm===sizes.human?sizes.cell:mm;
const nameFor=mm=>mm===sizes.micro?'Bacterial':label(mm);
const compactDistance=s=>s.replace(' million','M').replace(' billion','B').replace(' trillion','T');
const fromEarth=r=>distanceLabel(r.d);
function portrait(canvas,key){
 const g=canvas.getContext('2d'),n=canvas.width;
 if(key==='sun'){
  const sun=g.createRadialGradient(.4*n,.4*n,1,.5*n,.5*n,n*.5);
  sun.addColorStop(0,'#fff8ce');sun.addColorStop(.72,'#ffd673');sun.addColorStop(1,'#fd913e');
  g.fillStyle=sun;g.beginPath();g.arc(n/2,n/2,n*.45,0,PI*2);g.fill()
 }else g.drawImage(orb(key),0,0,n,n)
}
function comparisonTable(){
 return '<section class="spaceCompare" aria-label="Distances to space in equal body lengths">'+
  '<div class="compareHead"><span>Destination</span><span>Human trip</span><span id="compareKind"></span></div>'+
  refs.map(q=>'<button data-pick="'+q.key+'" title="'+q.caption+'"><span class="planetName"><canvas width="72" height="72" data-portrait="'+q.key+'"></canvas>'+q.short+'</span><span>'+fromEarth(q)+'</span><strong id="match-'+q.key+'"></strong></button>').join('')+
  '<div id="unitStory"></div><small class="orbitNote">Moon at its average distance · Mars at its closest</small></section>'
}
function stars(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=960;
 const g=canvas.getContext('2d');g.translate(480,480);g.scale(2,2);
 let seed=1859;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const air=g.createLinearGradient(-90,-190,136,189);
 for(const [stop,c] of [[0,'#0d1b2e'],[.31,'#172e40'],[.49,'#21475a'],[.6,'#173548'],[.82,'#0c1d31'],[1,'#091427']])air.addColorStop(stop,c);
 g.fillStyle=air;g.fillRect(-240,-240,480,480);
 g.globalCompositeOperation='lighter';
 for(let j=0;j<65;j++){
  const x=rand()*460-230,y=-x*.77+rand()*112-60,r=rand()*85+7;
  let h=g.createRadialGradient(x,y,0,x,y,r);h.addColorStop(0,j%3?'#37688c20':'#67446c26');h.addColorStop(1,'#00000000');
  g.fillStyle=h;g.fillRect(x-r,y-r,2*r,2*r)
 }
 for(let j=0;j<1900;j++){
  const x=rand()*480-240,y=j>1300?-x*.75+(rand()+rand()-1)*88:rand()*480-240;
  const r=.15+rand()**8*.9;
  g.globalAlpha=.12+rand()*.7;g.fillStyle=j%4?'#afd8ff':'#ffdda1';
  g.beginPath();g.arc(x,y,r,0,2*PI);g.fill();
  if(r>1){g.fillRect(x-2.5,y-.18,5,.36);g.fillRect(x-.18,y-2.5,.36,5)}
 }
 return canvas
}
// Linear views keep plan geometry. In the star chart, every power of ten
// has the same radial width. Only the bearings of ground objects are real.
export function makeAtlas({sites,p,drive,current,measureMM,meters,num,timeStr,bodyText}){
 let sky=null,mode='yard',size=1750,selection='12',hits=[],last='',art,renderer;
 let lastSize=0;
 for(const r of refs.slice(0,2)){
  portrait($(r.key+'Mini'),r.key);
  $(r.key+'Human').textContent=compactDistance(fromEarth(r))
 }
 function quickCompare(mm){
  if(lastSize===mm)return;
  lastSize=mm;
  const body=compareSize(mm);
  $('tripKind').textContent=nameFor(body)+' trip';
  for(const r of refs.slice(0,2))$(r.key+'Trip').textContent=compactDistance(measureMM(groundDistance(r.d,body)))
 }
 function updateComparison(){
  const body=compareSize(size);
  $('compareKind').textContent=nameFor(body)+' trip';
  for(const r of refs){
   const cell=$('match-'+r.key);
   cell.textContent=ground(groundDistance(r.d,body));
   cell.parentElement.setAttribute('aria-pressed',String(selection===r.key))
  }
  const who=body===sizes.micro?'a bacterium':body===sizes.cell?'a cell':body===sizes.fly?'a fairyfly':body===sizes.crawl?'a beetle':'this body';
  $('unitStory').innerHTML='When '+who+' travels <b>1 ft</b>, a human covers <b>'+meters(credit(304.8,body))+'</b> in the same number of body lengths.'
 }
 const ground=mm=>mm>=1e6?meters(mm/1000):measureMM(mm);
 const equivalent=m=>m>=1e15?num(m/9460730472580800)+' ly':meters(m);
 const item=(key,mm)=>{
  const celestial=refs.find(q=>q.key===key);
  if(celestial)return {...celestial,celestial:true,mm:groundDistance(celestial.d,mm),a:celestial.angle*rad};
  const i=Number(key),r=remote.find(q=>q.key===key),place=r||sites[i].p;
  const dx=place.x-p.x,dz=place.z-p.z;
  const distance=r?hypot(dx,dz):p.distanceTo(place);
  return {key,name:r?.name||sites[i].name,short:r?.short||compact[i],mm:distance,d:credit(distance,mm),a:Math.atan2(dx,-dz),dx,dz,r,i}
 };
 function draw(canvas,view,mm,sel,big){
  const cosmic=view==='sky',groundView=view==='ground',leaf=view==='leaf';
  const range=leaf?37:groundView?242:Math.max(24000,Math.ceil((hypot(p.x,p.z)+13500)/5000)*5000);
  const cx=groundView||leaf?0:p.x,cz=groundView||leaf?0:p.z;
  const g=canvas.getContext('2d'),s=canvas.width/480,k=200/range;
  g.setTransform(s,0,0,s,canvas.width*.5,canvas.height*.5);
  g.clearRect(-240,-240,480,480);
  function circle(x,y,r,color,w=0){
   g.beginPath();g.arc(x,y,r,0,2*PI);
   if(!w){g.fillStyle=color;g.fill()}else{g.strokeStyle=color;g.lineWidth=w;g.stroke()}
  }
  function line(x,y,a,b,color,w=1){
   g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.lineWidth=w;g.strokeStyle=color;g.stroke()
  }
  const R=big?216:239;
  g.save();circle(0,0,R,cosmic?'#0c1829':'#14322b');g.clip();
  if(cosmic){
   sky??=stars();g.drawImage(sky,-240,-240,480,480);
   if(big)for(let j=4;j<=16;j+=4)circle(0,0,astroRadius(10**j),'#c8ecff1a',1);
   for(const q of refs)circle(0,0,astroRadius(q.d),q.color+'81',big?1.08:2.3)
  }else{
   // Only paint footprints at the relevant magnification.
   if(!leaf&&!groundView){
    g.save();g.scale(k,k);g.translate(-cx,-cz);
    g.fillStyle='#315340';g.fillRect(-20000,-20000,40000,40000);
    g.fillStyle='#b9ac8a72';g.fillRect(-7300,-8200,1800,6200);
    g.fillStyle='#9e987e5e';g.fillRect(carX-3500,carZ-2190,7000,4220);
    g.fillStyle='#64868a';g.fillRect(-11300,-16860,9800,7800);
    g.fillStyle='#405f67';g.fillRect(-11300,-16860,9800,3810);
    g.fillStyle='#c5b893';g.fillRect(-7800,-9060,2800,1760);
    g.fillStyle='#c37856';g.fillRect(carStartX,carZ-910,4450,1820);
    g.fillStyle='#a18c67';g.fillRect(-900,-3200,1800,1200);
    g.fillStyle='#dfb675';g.fillRect(3600,1010,12000,210);
    circle(3800,-5400,2350,'#5a8554');circle(3490,-5580,1660,'#68995d');g.restore()
   }else{
    for(const [x,z,w,h,a,c] of [[-15,-7,5,9,-.5],[16,-3,6,10,.6],[-10,19,8,10,1],[0,2,10,12,0,'#659755'],[12,17,9.5,9.5,0,'#b97148'],[-135,-105,43,43,0,'#557a99'],[58,-57,90,4,0,'#d9a545'],[65,48,28,9,0,'#ab9055']]){
     g.beginPath();g.ellipse(x*k,z*k,w*k,h*k,a,0,PI*2);g.fillStyle=c||'#356244';g.fill()
    }
   }
   for(let r of [50,100,150,200])circle(0,0,r,'#e9fdd645',big?1:2)
  }
  if(!cosmic)for(let j=0;j<8;j++){const a=j*PI/4;line(0,0,sin(a)*R,-cos(a)*R,'#dcf8fa22',big?.8:2)}
  for(let i=0;i<120;i++){
   const a=i*PI/60,r=R-((i%5)?4:10);
   line(sin(a)*r,cos(a)*r,sin(a)*R,cos(a)*R,'#f6ffe09a',big?1.2:2.3)
  }
  const px=cosmic?0:(p.x-cx)*k,pz=cosmic?0:(p.z-cz)*k;
  const inside=hypot(px,pz)<R-6;
  if(inside){
   g.save();g.translate(px,pz);g.rotate(current().yaw);
   const beam=g.createRadialGradient(0,0,0,0,0,112);
   beam.addColorStop(0,'#fff6be7d');beam.addColorStop(1,'#ffdeb300');
   g.beginPath();g.moveTo(0,0);g.arc(0,0,112,-2.22,-.92);g.fillStyle=beam;g.fill();g.restore()
  }
  // Keep small yard objects off the star chart unless explicitly picked.
  // They share nearly identical bearings and can obscure a planet label.
  const ids=cosmic?[...refs,...remote].map(x=>x.key):[];
  if(cosmic){
   if(yardOrder.includes(Number(sel)))ids.push(sel)
  }else ids.push(...(leaf?[0,1,2,3,4]:groundView?groundKeys:yardOrder).map(String));
  const list=ids.map(key=>{
   const q=item(key,mm),r=astroRadius(q.d);
   const x=cosmic?r*sin(q.a):(sites[q.i].p.x-cx)*k,z=cosmic?-r*cos(q.a):(sites[q.i].p.z-cz)*k;
   return {...q,x,z}
  }).filter(q=>hypot(q.x,q.z)<=R-5).sort((a,b)=>(b.key===sel)-(a.key===sel));
  const visible=[];
  for(const q of list){
   if(q.celestial||!visible.some(t=>hypot(q.x-t.x,q.z-t.z)<(big?15:30)))visible.push(q);
  }
  const focus=visible.find(q=>q.key===sel);
  if(inside&&focus){g.setLineDash([3,4]);line(px,pz,focus.x,focus.z,'#ffe195',big?1.65:3);g.setLineDash([])}
  const boxes=inside?[[px-11,pz-12,22,24]]:[];
  if(big)hits=[];
  for(const q of visible){
   const {x,z,key,celestial}=q,active=key===sel;
   const r=celestial?(big?13:21):q.r?(big?5.5:10):(big?4.4:8);
   q.rpx=r;boxes.push([x-r-2,z-r-2,r*2+4,r*2+4]);
   if(active)circle(x,z,r+(big?6:9),'#ffdd8f',big?1.6:3.3);
   if(celestial){
    if(key!=='sun')g.drawImage(orb(key),x-r,z-r,r*2,r*2);
    else{
     const flare=g.createRadialGradient(x,z,0,x,z,r*1.2);
     flare.addColorStop(0,'#fffce2');flare.addColorStop(.54,'#ffdf71');flare.addColorStop(.73,'#ffb438');flare.addColorStop(1,'#ff9c1800');
     circle(x,z,r*1.2,flare)
    }
   }else{
    g.save();g.translate(x,z);g.rotate(PI/4);
    g.fillStyle=active?skyColor:q.r?'#ffd881':'#a5e8ca';
    g.lineWidth=big?1.3:2;g.strokeStyle='#13291d';
    g.fillRect(-r,-r,2*r,2*r);g.strokeRect(-r,-r,2*r,2*r);g.restore()
   }
   if(big)hits.push({key,x,z})
  }
  if(inside){
   g.save();g.translate(px,pz);g.rotate(drive.yaw);const t=big?10:21;
   g.beginPath();g.moveTo(0,-t);g.lineTo(t*.74,t*.87);g.lineTo(0,t*.58);g.lineTo(-t*.74,t*.87);g.closePath();
   g.fillStyle='#fff';g.strokeStyle='#112524';g.lineWidth=big?2:4;g.stroke();g.fill();g.restore()
  }
  g.restore();
  circle(0,0,R,'#cee4cd57',1.1);
  if(!big)return;
  g.textAlign='center';g.textBaseline='middle';g.font='13px Plex, monospace';g.fillStyle='#c3d6d3';
  ['N','E','S','W'].forEach((t,i)=>g.fillText(t,229*sin(i*PI*.5),-229*cos(i*PI*.5)));
  // Prefer a short leader and avoid overwriting a point, the heading or a name.
  for(const q of visible){
   const {key,x,z,rpx}=q,active=key===sel;
   const title=q.short;
   const sub=q.r&&active?ground(q.mm):'';
   const small=innerWidth<540||innerHeight<740;
   g.font='700 '+(small?20:17)+'px Manrope,sans-serif';
   const font=g.font;
   const headWidth=g.measureText(title).width;
   const captionFont=(small?15:12)+'px Plex,monospace';
   g.font=captionFont;
   const w=max(headWidth,g.measureText(sub).width)+12,h=(small?25:21)+(sub?(small?19:16):0);
   g.font=font;
   const side=x>90?-1:1;
   const routes=[[side,0],[-side,0],[0,1],[0,-1],[side,1],[side,-1],[-side,-1],[-side,1]];
   let placed=false;
   for(const extra of [0,17,34]){
    for(const [a,b] of routes){
     const l=x+a*(rpx+w/2+6+extra)-w/2,t=z+b*(rpx+h/2+5+extra)-h/2;
     if(l<-235||t<-212||l+w>235||t+h>212||boxes.some(([u,v,c,d])=>l<u+c+1&&l+w>u-1&&t<v+d+2&&t+h>v-2))continue;
     boxes.push([l,t,w,h]);hits.push({key,l,t,w,h});
     const tint=active?skyColor:q.color|| (q.r?'#ffe2ab':'#c7f5d5');
     line(x+a*rpx,z+b*rpx,l+w/2,t+h/2,tint+'ad',1);
     g.fillStyle=active?'#ffdc8e':cosmic?'#091724ef':'#102b23eb';g.beginPath();if(g.roundRect)g.roundRect(l,t,w,h,5);else g.rect(l,t,w,h);g.fill();
     g.fillStyle=active?'#132519':tint;g.fillText(title,l+w/2,t+(sub?(small?13:11):h/2)+.7);
     if(sub){g.font=captionFont;g.fillStyle=active?'#203c36':'#e8eee7';g.fillText(sub,l+w/2,t+h-(small?11:9))}
     placed=true;break
    }
    if(placed)break
   }
  }
  $('mapKey').textContent=cosmic?'You’re at the center. Farther out means more body lengths. The gold diamonds are places on Earth.':(inside?'You’re at the arrow.':'Your position is outside this detail.')+'  North up  ·  Radius '+ground(range);
 }

 function clearArt(){
  if(!art)return;
  art.scene.traverse(node=>{node.geometry?.dispose();node.material?.dispose()});
  art=null
 }
 function preview(id){
  clearArt();
  if(!renderer){
   renderer=new T.WebGLRenderer({antialias:true,alpha:false});
   renderer.setSize(620,360,false);
  }
  art=farView(id);
  const c=renderer.domElement;
  c.setAttribute('aria-label','3D model of '+item(id,size).name+'. Drag to rotate or use the arrow keys.');
  c.tabIndex=0;
  $('farArt').prepend(c);
  let angle=0,grab=null;
  const paint=a=>{angle=a;art.turn(a);renderer.render(art.scene,art.camera)};
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);grab=e.clientX};
  c.onpointermove=e=>{if(grab===null)return;paint(angle+(e.clientX-grab)*.018);grab=e.clientX};
  c.onlostpointercapture=()=>grab=null;
  c.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){paint(angle+(e.key==='ArrowLeft'?-.23:.23));e.preventDefault()}};
  paint(0)
 }
 const humanRatio=(m,ref)=>{
  if(!m)return 'You’re here.';
  const k=m/ref.d,noun=ref.key==='moon'?'the Moon’s mean distance':ref.key==='mars'?'the minimum Earth–Mars distance':'the Earth–Sun distance';
  if(k<.001)return 'You’d need about '+num(1/k)+' trips like this to match '+noun+'.';
  if(k>=.985&&k<=1.015)return 'Almost exactly '+noun+'.';
  return (k<=1?num(k*100)+'% of ':num(k)+'× ')+noun+'.'
 };
 const bodies=n=>n>=1e12?num(n/1e12)+' trillion':n>=1e9?num(n/1e9)+' billion':n>=1e6?num(n/1e6)+' million':num(n);
 const note=(a,b)=>'<div class="chartRow"><span>'+a+'</span><b>'+b+'</b></div>';
 const menu=()=>'<div class="mapChoices">'+[['yard','Yard'],['ground','Grass'],['leaf','Leaf'],['sky','Star chart']].map(([key,v])=>'<button data-view="'+key+'">'+v+'</button>').join('')+'</div>';
 const order=[...remote.map(r=>r.key),...refs.map(r=>r.key),...yardOrder.map(String)];
 function paint(){
  const q=item(selection,size),actual=current();
  const other=size!==actual.size;
  const three=mode==='sky';
  $('atlasTitle').textContent='Distance atlas';
  updateComparison();
  $('bodyNote').textContent=(other?'Preview':'Your size')+' · '+bodyText(size);
  $('atlas').querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===mode));
  $('atlas').querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.size===size));
  $('mapReset').hidden=!other;
  $('atlas').classList.toggle('sky',three);
  draw($('starMap'),mode,size,selection,true);
  const stats=$('stats');
  const body=bodyText(size),d=ground(q.mm);
  const ratio=equivalent(q.d);
  const travel=timeStr(q.mm/groundSpeed(shapeFor(size),size));
  const at=other?'at '+body:'at your size';
  const bearing=(Math.round(q.a/rad)+360)%360;
  const artKey=stats.dataset.key;
  if(artKey!==q.key){
   clearArt();
   $('artwork').innerHTML=q.r?'<div id="farArt"><span>Drag to rotate</span></div>':q.celestial?'<div id="skyArt"></div>':'';
   if(q.r){
    try{preview(q.key)}catch(error){
     console.warn('The 3D preview could not be drawn.',error);
     $('artwork').textContent='3D preview unavailable. Distances still work.'
    }
   }
   if(q.celestial){
    if(q.key==='sun')$('skyArt').innerHTML='<i></i>';
    else $('skyArt').append(orb(q.key).cloneNode(false));
    const cv=$('skyArt').querySelector('canvas');if(cv)cv.getContext('2d').drawImage(orb(q.key),0,0)
   }
   stats.dataset.key=q.key
  }
  $('atlasCard').classList.toggle('hasArt',!!(q.celestial||q.r));
  const name=q.celestial?'Space reference':q.r?'Beyond the yard · 3D model':'Playable landmark';
  $('objectKind').textContent=name;
  const key=$('objectPick');key.value=selection;
  const benchmark=q.r?refs[q.r.ref]:refs[0];
  const explanation=q.celestial
   ?'Covering <b>'+d+'</b> '+at+' would take as many body lengths as a human trip to '+(q.key==='moon'||q.key==='sun'?'the ':'')+q.name+'.'
   :q.r?humanRatio(q.d,benchmark):q.mm>8000*size?'This marker is beyond the modeled view of '+ground(8000*size)+'.':'The marker falls within your modeled range. Terrain can block the view.';
  stats.innerHTML='<div class="astroValue"><small>'+(q.celestial?q.caption:'Distance from you · '+bearing+'°')+'</small><div>'+(q.celestial?q.span:d)+'</div></div>'+
   note(q.celestial?'Ground trip '+at:'Human equivalent',q.celestial?d:ratio)+
   note('Body lengths',bodies(q.mm/size))+
   (q.celestial?'':note('Direct ground time',travel))+
   '<p>'+explanation+'</p>'+
   (q.r?'<button class="chartLink" data-pick="'+benchmark.key+'">Compare with '+benchmark.name+' →</button>'
    :q.celestial?'<button class="chartLink" '+(q.key==='proxima'?'data-do="voyage"':'data-pick="'+({moon:'beacon',mars:'summit',sun:'island'}[q.key])+'"')+'>'+(q.key==='proxima'?'Try a space journey':'See the '+({moon:'lighthouse',mars:'peak',sun:'island'}[q.key]))+' →</button>'
    :'<div class="atlasActions"><button data-do="go'+q.i+'">'+(q.i===10?'Try crossing':'Visit')+'</button><button data-do="info'+q.i+'">Landmark details</button></div>');
  const caption=q.celestial?'A trip of '+d+' matches the human journey.':size===sizes.human?'Preview Cell to see '+d+' become '+equivalent(credit(q.mm,sizes.cell))+'.':d+' feels like '+ratio+'.';
  $('spotlight').innerHTML='<b>'+label(size)+' · '+body+'</b> '+caption;
  $('atlasHow').innerHTML='<summary>How to read this map</summary>'+
   '<p>North is up. Follow the white arrow to see your heading and the cone to see where you’re looking. Yard, Grass and Leaf use ordinary distances. Grass and Leaf zoom in on the patch around the penny.</p>'+
   '<p>In the star chart you’re at the center. A diamond’s direction points toward a landmark. Each body length you travel counts as one human height ('+bodyText(sizes.human)+') on the chart. Shrink the preview and watch the same places move outward. The colored rings mark distances from Earth. The illustrated planets and stars sit on those rings for comparison. Their positions don’t show where to look in the sky.</p>'+
   '<p>Each faint ring represents 10,000 times the distance of the previous one. The four colored rings mark the Moon’s average distance, the closest possible approach of Mars, the Sun and Proxima Centauri. To reduce clutter, the chart shows one selected garden landmark at a time. Use the destination menu to choose it. Previewing a size leaves your player unchanged.</p>'+
   '<p>Your distances use a straight path to each marker. Ground times assume steady movement with no obstacles or rest. The cell uses a hypothetical continuous film of water. The comparison shows how far you would travel. A real cell senses its surroundings differently.</p>'+
   '<p>A cell measuring '+bodyText(sizes.cell)+' needs '+num(304.8/sizes.cell)+' body lengths to cross one foot. A human covering the same number of body lengths would travel '+equivalent(credit(304.8,sizes.cell))+'. To match a human journey to Proxima Centauri, that cell would have to travel about '+ground(groundDistance(refs[3].d,sizes.cell))+'.</p>'+
   '<p>Distances from NASA · <a target="_blank" rel="noopener" href="https://cneos.jpl.nasa.gov/glossary/LD.html">Moon</a> · <a target="_blank" rel="noopener" href="https://www.nasa.gov/wp-content/uploads/2023/10/mars-transportation.pdf#page=3">Mars</a> · <a target="_blank" rel="noopener" href="https://cneos.jpl.nasa.gov/glossary/au.html">Sun</a> · <a target="_blank" rel="noopener" href="https://science.nasa.gov/asset/hubble/proxima-centauri/">Proxima</a></p>'
 }
 function choose(id){
  selection=id;
  if(!Number.isInteger(Number(id)))mode='sky';
  else if(mode!=='sky'){
   if(!groundKeys.includes(Number(id)))mode='yard';
   else if(mode==='yard'||mode==='leaf'&&+id>4)mode='ground'
  }
  paint()
 }
 function mount(moonTour=false,compare=false){
  size=moonTour?sizes.cell:compare?compareSize(current().size):current().size;
  selection=moonTour?'beacon':compare||tiny(size)?'moon':String(current().target>=0?current().target:12);
  mode=moonTour||compare||tiny(size)?'sky':'yard';
  $('contents').innerHTML='<div id="atlas"><div class="atlasHeader"><h2 id="atlasTitle"></h2>'+menu()+'</div>'+
   '<section class="mapSizes"><div class="atBody"><span id="bodyNote"></span><button id="mapReset">My size</button></div><div class="mapChoices">'+presets.map(([n,v])=>'<button data-size="'+v+'">'+n+'</button>').join('')+'</div></section>'+
   '<div class="mapGrid">'+comparisonTable()+'<div class="mapLeft"><canvas id="starMap" width="1000" height="1000" aria-label="Distance map. Choose a point or use the destination menu."></canvas><div id="mapKey"></div><div id="spotlight"></div></div>'+
   '<section id="atlasCard" class="atlasCard"><div class="astroKicker" id="objectKind"></div><div class="pickLine"><select aria-label="Map destination" id="objectPick">'+
   [['Beyond the yard',order.slice(0,4)],['Space references',order.slice(4,8)],['Garden',order.slice(8)]].map(([title,items])=>'<optgroup label="'+title+'">'+items.map(key=>'<option value="'+key+'">'+item(key,size).name+'</option>').join('')+'</optgroup>').join('')+
   '</select><button data-skip="-1" aria-label="Previous destination">‹</button><button data-skip="1" aria-label="Next destination">›</button></div><div id="artwork"></div><div id="stats" aria-live="polite"></div></section>'+
   '</div><details id="atlasHow"></details></div>';
  for(const c of $('atlas').querySelectorAll('[data-portrait]'))portrait(c,c.dataset.portrait);
  $('objectPick').onchange=e=>choose(e.target.value);
  $('atlas').onclick=e=>{
   const btn=e.target.closest('button');if(!btn)return;
   const d=btn.dataset;
   if(d.pick)return choose(d.pick);
   if(d.skip)return choose(order[(order.indexOf(selection)+Number(d.skip)+order.length)%order.length]);
   if(d.view){
    mode=d.view;
    if(mode==='sky')selection='moon';
    else if(mode==='yard')selection=String(current().target>=0?current().target:12);
    else selection='4'
   }else if(d.size)size=Number(d.size);
   else if(btn.id==='mapReset')size=current().size;
   else return;
   paint()
  };
  $('starMap').onclick=e=>{
   const rect=e.currentTarget.getBoundingClientRect(),x=(e.clientX-rect.left)*480/rect.width-240,z=(e.clientY-rect.top)*480/rect.height-240;
   const h=hits.find(q=>q.w&&x>=q.l&&x<=q.l+q.w&&z>=q.t&&z<=q.t+q.h)||hits.filter(q=>!q.w).map(q=>({...q,gap:hypot(q.x-x,q.z-z)})).sort((a,b)=>a.gap-b.gap)[0];
   if(h&&(h.w||h.gap<23))choose(h.key)
  };
  $('atlasHow').addEventListener('toggle',e=>{
   if(e.target.open)e.target.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  });
  paint()
 }
 let lastPaint=-Infinity;
 function mini(){
  const st=current(),cosmic=tiny(st.size),sel=String(st.target);
  quickCompare(st.size);
  const key=[p.x,p.y,p.z,drive.yaw,st.yaw,sel,st.size].join('|');
  if(key===last)return;
  const now=performance.now();
  if(now-lastPaint<44)return;
  lastPaint=now;
  last=key;
  const view=cosmic?'sky':st.size<100&&hypot(p.x,p.z)<195?'ground':'yard';
  draw($('radar'),view,st.size,sel,false);
  const text=cosmic?'Star chart':view==='yard'?'Yard map':'Grass map';
  if($('miniText').textContent!==text)$('miniText').textContent=text
 }
 return {mini,mount,clearArt}
}

