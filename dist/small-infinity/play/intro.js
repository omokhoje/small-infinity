// The guide follows the real journey. A single size and clock drive the
// camera, the garden, the distance counter and the eventual atlas handoff.
import {sizes,rideDuration} from './scale.js';
import {num,measureMM,meters} from './units.js';
import {destinations,groundDistance,credit} from './voyage.js';
import {orb} from './orbs.js';

const key='smallInfinityIntroV1';
const $=id=>document.getElementById(id);
const arrow='M3 10H17M11 4l6 6-6 6';
const pause='M7 4v12m6-12v12';
export function makeIntro({resetAtHouse,toggleJourney,endJourney,showMap}){
 const dialog=$('intro'),next=$('introNext'),meter=$('introMeter');
 const nextLabel=next.querySelector('span');
 let gap,step,action;
 const set=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value};
 function button(label,path=arrow){
  if(action===label)return;
  action=label;nextLabel.textContent=label;$('introArrow').setAttribute('d',path)
 }
 function scene(name,stage,title,copy,cta){
  step=dialog.dataset.step=name;
  set('introStage',stage);set('introTitle',title);set('introText',copy);
  meter.hidden=step!=='shrink';
  $('introMap').hidden=$('introRoutes').hidden=step!=='moon';
  $('introTime').hidden=step!=='house'&&step!=='shrink';
  $('introSkip').hidden=step==='moon';
  button(cta);
  dialog.scrollTop=0
 }
 function start(replay=true){
  if(dialog.open)return;
  gap=resetAtHouse(replay);
  scene('house','01 / 03  ·  The house','How far is the porch?',
   'The first step is just '+measureMM(gap)+' away. Keep your eyes on it as you shrink to the size of a single cell.','Shrink to cell');
  set('introTime',Math.ceil(rideDuration(sizes.human,sizes.cell))+' s');
  dialog.showModal();
  next.focus({preventScroll:true})
 }
 function finish(map=false){
  if(!dialog.open)return;
  endJourney();
  try{localStorage.setItem(key,'done')}catch{}
  dialog.close();
  if(map)showMap();
  else $('world').focus({preventScroll:true})
 }
 function update(size,trip){
  if(!dialog.open||step!=='shrink')return;
  if(!trip){
   if(size!==sizes.cell){finish();return}
   const equivalent=meters(credit(gap,size));
   scene('cell','02 / 03  ·  A single cell','Like walking '+equivalent,
    'It takes '+num(sizes.human/size)+' of these cells to match your height. The '+measureMM(gap)+' to the step spans '+num(gap/size)+' cell lengths. Imagine covering that many human heights.','Compare with the Moon');
   return
  }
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
   'A cell traveling to the lighthouse covers about as many body lengths as a human traveling from Earth to the Moon.','Explore as a cell')
 }
 next.onclick=()=>{
  if(step==='moon')return finish();
  if(step==='cell')return moon();
  if(step==='house')scene('shrink','01 / 03  ·  Shrinking','Same spot, smaller body',
   'Watch how many body lengths it takes to cross the same '+measureMM(gap)+' gap.','Shrink');
  const {size,trip}=toggleJourney();
  update(size,trip)
 };
 $('introSkip').onclick=()=>finish();
 $('introMap').onclick=()=>finish(true);
 dialog.oncancel=e=>{e.preventDefault();finish()};
 window.addEventListener('keydown',e=>{
  if(!dialog.open||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.code==='Escape'||e.key==='Escape'){e.preventDefault();finish();e.stopImmediatePropagation()}
  else if(e.code==='KeyK'&&(step==='house'||step==='shrink')){
   e.preventDefault();if(!e.repeat)next.click()
  }
 },true);
 function firstVisit(){
  try{if(localStorage.getItem(key)==='done')return}catch{}
  start(false)
 }
 return {start,firstVisit,update}
}
