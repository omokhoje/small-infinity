import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import {boot} from './harness.mjs';
export const covered = ['exitGame','sizeToggle','journey','placesToggle','data-mode','speedPicker','world','pad','rise','fall'];

let $,win,doc,g,click,tick,key,input,pointer;
let changeLayout;
before(async()=>{
 ({$,win,doc,game:g,click,tick,key,input,pointer}=await boot({width:390,height:680,touch:true,reduced:true,nativePopover:false}));
 const compact={matches:true,addEventListener:(e,cb)=>{changeLayout=value=>{compact.matches=value;cb()}}};
 const other=globalThis.matchMedia;
 globalThis.matchMedia=q=>q.includes('max-width: 1000px')?compact:other(q);
 await import('../dist/small-infinity/play/phone.js');
});
test('The touch toolbar offers size, landmarks, view, takeoff and a separate flight stick',async()=>{
 assert.ok(doc.documentElement.classList.contains('touch-play'));
 assert.match($('sizeToggle').textContent,/Human/);
 assert.ok($('bodyBox').hidden);
 click('#sizeToggle');assert.equal($('sizeToggle').getAttribute('aria-expanded'),'true');
 click('[data-mode="fly"]');tick(.18);await Promise.resolve();
 assert.ok($('bodyBox').hidden);assert.match($('sizeToggle').textContent,/Fairyfly/);
 for(const id of ['takeoff','rise','fall'])assert.equal($(id).hidden,false,id);
 click('#sizeToggle');click('#cellEnd');tick(.18);await Promise.resolve();
 assert.match($('sizeToggle').textContent,/Bacterium/);assert.ok($('rise').hidden);
 click('#sizeToggle');click('#humanEnd');tick(.18);await Promise.resolve();
 assert.equal(g.mode,'human');assert.ok($('fall').hidden);
});
test('Size drawer and landmark list dismiss cleanly, preserving camera control',()=>{
 click('#placesToggle');click('#sizeToggle');assert.ok($('placeList').hidden);
 key('Escape');assert.ok($('bodyBox').hidden);assert.ok(!$('panel').open);
 click('#sizeToggle');
 const down=new win.Event('pointerdown',{bubbles:true,cancelable:true});
 $('world').dispatchEvent(down);
 assert.ok(down.defaultPrevented);assert.ok($('bodyBox').hidden);assert.equal(g.look,null);
 click('#sizeToggle');click('#journey');tick(.6);assert.ok(g.trip);assert.ok($('bodyBox').hidden);
 click('#journey');assert.ok(g.trip.paused);click('#sizeToggle');click('#humanEnd');
});
test('No native popover — travel speed still opens, applies, dismisses and respects Escape',async()=>{
 assert.ok($('speedPicker').hidden);
 click('#rate');await Promise.resolve();assert.ok(g.picker.open);
 click('[data-speed="2"]');assert.equal(g.pace,2);assert.ok(!g.picker.open);
 click('#rate');await Promise.resolve();input('#speedValue',6.3);click('#applySpeed');assert.equal(g.pace,6.3);
 click('#rate');await Promise.resolve();key('Escape');assert.ok(!g.picker.open);assert.equal($('panel').open,false);
 click('#rate');await Promise.resolve();pointer('#world','pointerdown');assert.ok(!g.picker.open);pointer('#world','pointercancel');
});
test('Phone to desktop transitions preserve event handlers and unique controls',()=>{
 for(let i=0;i<3;i++){
  changeLayout(false);assert.equal($('sizeToggle'),null);assert.ok(!$('bodyBox').hidden);
  assert.ok($('mobile').contains($('pad')));assert.ok($('bodyBox').contains($('journey')));
  changeLayout(true);assert.ok($('phoneSticks').contains($('pad')));
  assert.ok($('phoneFlight').contains($('takeoff')));assert.ok($('bottom').contains($('rate')));
  const ids=[...doc.querySelectorAll('[id]')].map(e=>e.id);
  assert.equal(ids.length,new Set(ids).size);
  click('#sizeToggle');click('[data-mode="crawl"]');tick(.1);assert.equal(g.mode,'crawl');
  click('#sizeToggle');click('#humanEnd');tick(.1);assert.equal(g.mode,'human')
 }
});
test('Exit game remains a direct, same-tab home link on phones and desktops',()=>{
 for(const compact of [true,false,true]){
  changeLayout(compact);
  const exit=$('exitGame');
  assert.ok(exit?.matches('#hud header a[href]'));
  assert.match(exit.textContent,/Exit game/);
  assert.equal(exit.href,'https://omokhoje.com/');
  assert.equal(exit.target||'_self','_self');
  assert.equal(exit.closest('[hidden],[inert]'),null);
  exit.focus();assert.equal(doc.activeElement,exit);
  assert.equal(key('Enter','keydown',{target:exit}).defaultPrevented,false);
  key('Enter','keyup',{target:exit});
  if(compact){
   pointer(exit,'pointerdown');pointer(exit,'pointerup');
   assert.equal(g.look,null)
  }
  // Observe the final click after the game's listeners, before jsdom navigates.
  let allowed=false;
  win.addEventListener('click',e=>{allowed=!e.defaultPrevented;e.preventDefault()},{once:true});
  click(exit);assert.ok(allowed)
 }
});
test('Look up and ahead work with reduced motion and direct taps',()=>{
 g.goto(12);tick(.1);const p=g.pitch;
 click('#upLook');tick(.02);assert.ok(g.lookingUp);assert.equal(g.pan,null);
 click('#upLook');tick(.02);assert.ok(!g.lookingUp);assert.ok(Math.abs(g.pitch-p)<1e-7)
});
test('A lost WebGL context releases inputs and shows the recovery screen',()=>{
 key('KeyW');tick(.05);const lost=new win.Event('webglcontextlost',{cancelable:true});
 $('world').dispatchEvent(lost);
 assert.ok(lost.defaultPrevented);assert.equal(g.keys.size,0);assert.ok(!$('load').hidden);
 assert.match($('load').textContent,/Restoring/)
});

test('Restored WebGL context restarts the game once to rebuild GPU resources',()=>{
 const original=globalThis.location;let reloads=0;
 try{
  globalThis.location={reload:()=>reloads++};
  $('world').dispatchEvent(new win.Event('webglcontextrestored'));
  assert.equal(reloads,1)
 }finally{
  if(original===undefined)delete globalThis.location;
  else globalThis.location=original
 }
});
