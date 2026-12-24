// The guide follows the real journey. A single size and clock drive the
// camera, the garden, the distance counter and the eventual atlas handoff.
import {sizes,rideDuration} from './scale.js';
import {num,measureMM,meters} from './units.js';
import {destinations,groundDistance,credit} from './voyage.js';
import {orb} from './orbs.js';

// Keep the existing first-visit preference separate from an unfinished run.
const key='smallInfinityIntroV1',progressKey='smallInfinityIntroProgress';
const duration=rideDuration(sizes.human,sizes.cell);
function readProgress(){
 try{
  const p=JSON.parse(localStorage.getItem(progressKey));
  if(p?.step==='cell'||p?.step==='moon')return {step:p.step,time:duration};
  if(p?.step==='shrink'&&Number.isFinite(p.time)&&p.time>=0&&p.time<duration)return p
 }catch{}
 return null
}
const $=id=>document.getElementById(id);
const arrow='M3 10H17M11 4l6 6-6 6';
const pause='M7 4v12m6-12v12';
export function makeIntro({resetAtHouse,toggleJourney,endJourney,showMap,onSaved}){
 const dialog=$('intro'),next=$('introNext'),meter=$('introMeter');
 const nextLabel=next.querySelector('span');
 let gap,step,action,elapsed=0;
 let saved=readProgress();
 function syncControls(){
  $('resumeIntro').hidden=!saved;
  if(!saved)return;
  const label=saved.step==='shrink'?Math.ceil(duration-saved.time)+' s left':saved.step==='cell'?'A single cell':'The Moon';
  $('resumeIntro').title='Resume intro at the house · '+label
 }
 function store(value){
  // In-memory resume still works when a browser blocks local storage.
  saved=value;
  syncControls();
  try{
   if(saved)localStorage.setItem(progressKey,JSON.stringify(saved));
   else localStorage.removeItem(progressKey)
  }catch{}
 }
 function checkpoint(){
  if(!dialog.open||step==='house')return;
  store({step,time:step==='shrink'?elapsed:duration})
 }
 window.addEventListener('pagehide',checkpoint);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint()});
 syncControls();
 const set=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value};
 function button(label,path=arrow){
  if(action===label&&$('introArrow').getAttribute('d')===path)return;
  action=label;nextLabel.textContent=label;$('introArrow').setAttribute('d',path)
 }
 function scene(name,stage,title,copy,cta){
  step=dialog.dataset.step=name;
  set('introStage',stage);set('introTitle',title);set('introText',copy);
  meter.hidden=step!=='shrink';
  $('introMap').hidden=$('introRoutes').hidden=step!=='moon';
  $('introTime').hidden=step!=='house'&&step!=='shrink';
  set('introSkip',step==='house'?'Skip intro':'Save & exit');
  button(cta);
  dialog.scrollTop=0
 }
 function show(){
  dialog.showModal();
  next.focus({preventScroll:true})
 }
 function start(replay=true){
  if(dialog.open)return;
  gap=resetAtHouse(replay);
  if(saved)store(null);
  scene('house','01 / 03  ·  The house','How far is the porch?',
   'The first step is just '+measureMM(gap)+' away. Keep your eyes on it as you shrink to the size of a single cell.','Shrink to cell');
  set('introTime',Math.ceil(duration)+' s');
  show()
 }
 function shrink(){
  scene('shrink','01 / 03  ·  Shrinking','Same spot, smaller body',
   'Watch how many body lengths it takes to cross the same '+measureMM(gap)+' gap.','Pause');
 }
 function resume(){
  if(dialog.open||!saved)return;
  const {step:destination,time}=saved;
  gap=resetAtHouse(true);
  shrink();show();
  const {size,trip}=toggleJourney(time);
  update(size,trip);
  if(destination==='moon')moon()
 }
 $('resumeIntro').onclick=resume;
 $('replayIntro').onclick=()=>start();
 function finish(exit='save'){
  if(!dialog.open)return;
  if(exit==='complete')store(null);
  else checkpoint();
  endJourney();
  try{localStorage.setItem(key,'done')}catch{}
  dialog.close();
  if(exit==='map')showMap();
  else {
   $('world').focus({preventScroll:true});
   if(saved)onSaved()
  }
 }
 function update(size,trip){
  if(!dialog.open||step!=='shrink')return;
  if(!trip){
   if(size!==sizes.cell){finish();return}
   const equivalent=meters(credit(gap,size));
   scene('cell','02 / 03  ·  A single cell','Like walking '+equivalent,
    'It takes '+num(sizes.human/size)+' of these cells to match your height. The '+measureMM(gap)+' to the step spans '+num(gap/size)+' cell lengths. Imagine covering that many human heights.','Compare with the Moon');
   checkpoint();
   return
  }
  elapsed=trip.t;
  // Limit synchronous writes during animation. A deliberate exit, page
  // change or pause always saves the precise frame immediately.
  if(!saved||saved.step!==step||Math.abs(saved.time-elapsed)>=1)checkpoint();
  button(trip.paused?'Resume':'Pause',trip.paused?arrow:pause);
  set('introCount',num(gap/size));
  set('introSize',measureMM(size));
  set('introTime',Math.ceil(trip.duration-trip.t)+' s');
  meter.style.setProperty('--progress',100*trip.t/trip.duration+'%')
 }
 function moon(){
  const ref=destinations[0];
  set('introLocal',measureMM(groundDistance(ref.d,sizes.cell)));
  set('introLunar',ref.span);
  $('introMoon').getContext('2d').drawImage(orb('moon'),0,0,100,100);
  scene('moon','03 / 03  ·  Space','The Moon in your garden',
   'A cell traveling to the lighthouse covers about as many body lengths as a human traveling from Earth to the Moon.','Explore as a cell');
  checkpoint()
 }
 next.onclick=()=>{
  if(step==='moon')return finish('complete');
  if(step==='cell')return moon();
  if(step==='house')shrink();
  const {size,trip}=toggleJourney();
  update(size,trip);
  if(trip?.paused)checkpoint()
 };
 $('introSkip').onclick=()=>finish();
 $('introMap').onclick=()=>finish('map');
 dialog.oncancel=e=>{e.preventDefault();finish()};
 window.addEventListener('keydown',e=>{
  if(!dialog.open||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.code==='Escape'||e.key==='Escape'){e.preventDefault();finish();e.stopImmediatePropagation()}
  else if(e.code==='KeyK'&&(step==='house'||step==='shrink')){
   e.preventDefault();if(!e.repeat)next.click()
  }
 },true);
 function firstVisit(){
  if(saved)return;
  try{if(localStorage.getItem(key)==='done')return}catch{}
  start(false)
 }
 return {start,resume,canResume:()=>!!saved,firstVisit,update}
}
