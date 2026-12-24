import {num} from './units.js';

// Multipliers span five decades. Interpolate in log space so equal ratios
// take equal steps, even if the user retargets a ramp while moving.
export class TravelClock {
 constructor(){this.reset()}
 reset(){this.value=1;this.origin=0;this.goal=1;this.elapsed=0;this.duration=0}
 step(dt,target){
  if(target!==this.goal){
   this.origin=Math.log(this.value);
   this.goal=target;this.elapsed=0;
   const diff=Math.abs(Math.log(target)-this.origin);
   this.duration=Math.min(2.2,.52+.19*diff)/(target<this.value?1.6:1)
  }
  if(this.value!==target){
   this.elapsed+=dt;
   const t=Math.min(1,this.elapsed/this.duration);
   this.value=t===1?target:Math.exp(this.origin+(Math.log(target)-this.origin)*t*t*(3-2*t));
  }
  return this.value
 }
}
export function makeSpeedPicker({read,change}){
 const $=id=>document.getElementById(id);
 const sheet=$('speedPicker'),btn=$('rate'),range=$('speedScale'),value=$('speedValue');
 const clamp=n=>Math.max(.1,Math.min(10000,Math.round(n*10)/10));
 const buttons=[...sheet.querySelectorAll('[data-speed]')];
 // Older iPhones support dialog but may not implement HTML popovers.
 // Keep the keyboard, range and preset buttons in the same form in both cases.
 const native=typeof sheet.showPopover==='function'&&typeof sheet.hidePopover==='function';
 const open=()=>native?sheet.matches(':popover-open'):!sheet.hidden;
 function close(){
  if(!open())return;
  if(native)sheet.hidePopover();
  else{sheet.hidden=true;btn.setAttribute('aria-expanded','false')}
 }
 if(!native){
  sheet.hidden=true;sheet.removeAttribute('popover');btn.removeAttribute('popovertarget');
  sheet.classList.add('fallback');
  btn.addEventListener('click',e=>{
   if(open()){close();return}
   // The flight test can reject the click in its own handler.
   queueMicrotask(()=>{if(!e.defaultPrevented){sheet.hidden=false;btn.setAttribute('aria-expanded','true');refresh()}})
  });
  document.addEventListener('pointerdown',e=>{
   if(!sheet.contains(e.target)&&!btn.contains(e.target))close();
  },true);
  window.addEventListener('keydown',e=>{
   if(open()&&e.key==='Escape'){e.stopImmediatePropagation();close();btn.focus({preventScroll:true})}
  },true)
 }
 function position(){
  if(!open())return;
  const box=btn.getBoundingClientRect();
  sheet.style.right=Math.max(10,Math.min(innerWidth-sheet.offsetWidth-10,innerWidth-box.right))+'px';
  sheet.style.top=Math.max(10,Math.min(innerHeight-sheet.offsetHeight-10,box.bottom+8))+'px'
 }
 function refresh(){
  value.value=read();
  range.value=Math.round(1000*Math.log10(read()));
  range.setAttribute('aria-valuetext',num(read())+' times normal speed');
  buttons.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.speed===read()));
  position()
 }
 function set(v){change(clamp(v));refresh()}
 sheet.addEventListener('toggle',e=>{
  const open=e.newState==='open';btn.setAttribute('aria-expanded',open);
  if(open)refresh()
 });
 window.addEventListener('resize',position);
 range.oninput=()=>set(10**(range.value/1000));
 buttons.forEach(b=>b.onclick=()=>{set(+b.dataset.speed);close()});
 sheet.onsubmit=e=>{
  e.preventDefault();if(!Number.isFinite(value.valueAsNumber)||!value.checkValidity())return;
  set(value.valueAsNumber);close();
  $('world').focus({preventScroll:true})
 };
 $('speedClose').onclick=close;
 return {close,get open(){return open()}}
}
