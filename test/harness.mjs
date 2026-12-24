// Execute the shipped game in a deterministic DOM. The only fake services are
// the screen, audio hardware, clock and native browser APIs missing from jsdom.
import { JSDOM, VirtualConsole } from 'jsdom';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL('../dist/small-infinity/play/', import.meta.url);
const noop=()=>{};
const pixels=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)});
function context(canvas){
 const gradient=()=>({addColorStop:noop});
 return new Proxy({canvas,createLinearGradient:gradient,createRadialGradient:gradient,createConicGradient:gradient,
  measureText:s=>({width:s.length*7}),createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
  createPattern:()=>({setTransform:noop})},{get:(o,k)=>o[k]??noop});
}
class Screen {
 coordinateSystem=2000;xr={enabled:false};getActiveCubeFace(){return 0}getActiveMipmapLevel(){return 0}
 constructor({canvas}={}){this.domElement=canvas??document.createElement('canvas');this.ratio=1}
 setPixelRatio(r){this.ratio=r}
 setSize(w,h){this.domElement.width=w*this.ratio;this.domElement.height=h*this.ratio}
 getDrawingBufferSize(out){return out.set(this.domElement.width,this.domElement.height)}
 setRenderTarget(t){this.target=t}
 getRenderTarget(){return this.target}
 render(scene,camera){scene.updateMatrixWorld();camera.updateMatrixWorld()}
}
class SilentDevice{
 constructor(){this.currentTime=0;this.sampleRate=8000;this.state='suspended';this.destination={}}
 async suspend(){this.state='suspended'}
 async resume(){this.state='running'}
 createBuffer(n,len){return {getChannelData:()=>new Float32Array(len)}}
}
for(const type of ['Oscillator','Gain','BiquadFilter','BufferSource','Delay','PeriodicWave','StereoPanner']){
 SilentDevice.prototype['create'+type]=()=>{const param=()=>({setValueAtTime:noop,setTargetAtTime:noop,
   exponentialRampToValueAtTime:noop,linearRampToValueAtTime:noop,cancelScheduledValues:noop});
  return {connect:o=>o,start:noop,stop:noop,disconnect:noop,setPeriodicWave:noop,frequency:param(),Q:param(),
    gain:param(),delayTime:param(),pan:param()}};
}
// Do not add debugging entry points to the production build.
const vars='p mode size target trip run wide frame first lesson pace onStepVisit sensing groundView dist tripMeters air found inReach sites drive grip fixed fixedReference keys moveX moveY moveZ blockType zoom marked surface voyages actualSpeed crossed lookingUp pan yaw pitch basePitch baseYaw hud goto face camera cameraHeading viewAnchor scaleEase fixedReference look stick rested stepShortcut light autoLift activeUntil follow settling freeUntil players flight rig picker travel sound audio mix world scene shadow clearBlock lastBlock drive viewScale toggleView lookHigh cameraUI faceLandmark cancelPan resetKeys contextAction moveClock lastMotion'.split(' ');
function instrument(url,ctx,next){
 const mod=next(url,ctx);
 if(!url.startsWith(root.href)||!/(game|atlas)\.js$/.test(url))return mod;
 let code=Buffer.from(mod.source).toString().replaceAll('new T.WebGLRenderer(', 'new globalThis.MockScreen(');
 if(url.endsWith('/game.js'))code+='\nexport const state={'+[...new Set(vars)].map(k=>'get '+k+'(){return '+k+'},set '+k+'(v){'+k+'=v}').join(',')+'};\n';
 return {...mod,source:code};
}
export async function boot({width=1366,height=900,touch=false,reduced=false,audio=true,nativePopover=true,firstVisit=false,introProgress=null}={}){
 const errors=[];
 const vc=new VirtualConsole();
 vc.on('jsdomError',e=>errors.push(e.detail||e));
 const {window:win}=new JSDOM(readFileSync(new URL('index.html',root),'utf8'),{pretendToBeVisual:true,url:'https://omokhoje.com/small-infinity/play/',virtualConsole:vc});
 const doc=win.document,$=id=>doc.getElementById(id);
 // Most tests start in free play, as on a return visit.
 if(!firstVisit)win.localStorage.setItem('smallInfinityIntroV1','done');
 if(introProgress)win.localStorage.setItem('smallInfinityIntroProgress',JSON.stringify(introProgress));
 let now=10000,serial=0;
 const raf=new Map(),timers=new Map();
 const media=q=>({matches:q.includes('reduced-motion')?reduced:
  q.split(',').some(clause=>(!clause.includes('coarse')||touch)&&(!clause.includes('max-width')||width<=Number(clause.match(/max-width:\s*(\d+)/)?.[1]))&&(!clause.includes('max-height')||height<=Number(clause.match(/max-height:\s*(\d+)/)?.[1]))),
  media:q,addEventListener:noop,removeEventListener:noop,addListener:noop});
 Object.assign(win,{innerWidth:width,innerHeight:height,matchMedia:media,requestAnimationFrame:fn=>(raf.set(++serial,fn),serial),cancelAnimationFrame:id=>raf.delete(id)});
 if(audio)win.AudioContext=SilentDevice;
 Object.assign(globalThis,{window:win,document:doc,localStorage:win.localStorage,innerWidth:width,innerHeight:height,devicePixelRatio:1,
  performance:{now:()=>now},getComputedStyle:win.getComputedStyle.bind(win),matchMedia:media,addEventListener:win.addEventListener.bind(win),
  requestAnimationFrame:win.requestAnimationFrame,cancelAnimationFrame:win.cancelAnimationFrame,MockScreen:Screen,
  Path2D:class {addPath(){}},Image:win.Image,HTMLElement:win.HTMLElement,MutationObserver:win.MutationObserver,Event:win.Event,Element:win.Element,HTMLInputElement:win.HTMLInputElement,
  setTimeout:(fn,dt=0)=>(timers.set(++serial,[now+dt,fn]),serial),clearTimeout:id=>timers.delete(id),setInterval:noop});
 const h=win.HTMLElement.prototype;
 h.scrollIntoView=noop;h.scrollTo=noop;h.scrollBy=noop;h.setPointerCapture=function(id){this.__capture=id};
 h.hasPointerCapture=function(id){return this.__capture===id};h.releasePointerCapture=function(){this.__capture=null};
 win.HTMLCanvasElement.prototype.getContext=function(){return this.ctx??=context(this)};
 const dp=win.HTMLDialogElement.prototype;
 dp.showModal=function(){this.open=true};
 dp.close=function(){if(this.open){this.open=false;this.dispatchEvent(new win.Event('close'))}};
 const matches=h.matches;
 h.matches=function(q){return q===':popover-open'?!!this.__opened:matches.call(this,q)};
 const toggle=(el,open)=>{el.__opened=open;el.dispatchEvent(Object.assign(new win.Event('toggle'),{newState:open?'open':'closed'}))};
 if(nativePopover){h.showPopover=function(){toggle(this,true)};h.hidePopover=function(){toggle(this,false)}}
 doc.addEventListener('click',e=>{const b=e.target.closest('[popovertarget]');if(b&&!e.defaultPrevented){const el=$(b.getAttribute('popovertarget'));toggle(el,!el.__opened)}});
 doc.fullscreenEnabled=true;
 const full=el=>{doc.fullscreenElement=el;doc.dispatchEvent(new win.Event('fullscreenchange'))};
 doc.documentElement.requestFullscreen=async()=>full(doc.documentElement);doc.exitFullscreen=async()=>full(null);
 const hook=registerHooks({load:instrument});
 const {state:game}=await import(new URL('game.js',root));hook.deregister();
 function check(){if(errors.length)throw errors.shift()}
 const el=s=>{const e=typeof s==='string'?doc.querySelector(s):s;assert.ok(e,'Missing control '+s);return e};
 const click=s=>{const e=el(s);assert.ok(!e.disabled,'Disabled control '+s);e.click();check();return e};
 function input(s,v,type='input'){const e=el(s);e.value=String(v);e.dispatchEvent(new win.Event(type,{bubbles:true}));check();return e}
 function key(code,type='keydown',opt={}){
  const e=new win.KeyboardEvent(type,{key:code,code,bubbles:true,cancelable:true,...opt});
  (opt.target??doc.body).dispatchEvent(e);check();return e
 }
 function pointer(s,type,props={}){
  const e=el(s),event=Object.assign(new win.Event(type,{bubbles:true,cancelable:true}),{pointerId:1,pointerType:'touch',clientX:0,clientY:0,...props});
  const manual=!Object.getOwnPropertyDescriptor(h,'on'+type)&&Object.hasOwn(e,'on'+type);
  e.dispatchEvent(event);if(manual)e['on'+type]?.(event);
  if((type==='pointerup'||type==='pointercancel')&&e.hasPointerCapture(event.pointerId)){
   e.releasePointerCapture(event.pointerId);pointer(e,'lostpointercapture',props)
  }
  check();return event
 }
 function tick(seconds=.016,frame=1/12){
  const count=Math.max(1,Math.ceil(seconds/frame));const start=now;
  for(let i=1;i<=count;i++){
   now=start+1000*seconds*i/count;
   for(const [id,[time,cb]] of timers)if(time<=now){timers.delete(id);cb()}
   const queue=[...raf.values()];raf.clear();for(const fn of queue)fn(now);check()
  }
 }
 check();return {$,win,doc,game,click,input,key,tick,pointer,check,el};
}
