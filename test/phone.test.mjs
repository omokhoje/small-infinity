import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import {boot} from './harness.mjs';
export const covered = ['exitGame','sizeToggle','menuToggle','journey','placesToggle','data-mode','speedPicker','world','pad','rise','fall'];

let $,win,doc,g,click,tick,key,input,pointer;
let changeLayout;
before(async()=>{
 ({$,win,doc,game:g,click,tick,key,input,pointer}=await boot({width:390,height:680,touch:true,reduced:true,nativePopover:false}));
 const compact={matches:true,addEventListener:(e,cb)=>{changeLayout=value=>{compact.matches=value;cb()}}};
 const other=globalThis.matchMedia;
 globalThis.matchMedia=q=>q.includes('max-width: 1000px')?compact:other(q);
 await import('../dist/small-infinity/play/phone.js');
});
function expectJourney(label){
 assert.ok($('bodyBox').hidden);expectMenu(false);
 assert.equal(doc.querySelectorAll('#journey').length,1);
 assert.ok($('phonePrompts').contains($('journey')));
 assert.equal($('journey').closest('[hidden],[inert]'),null);
 assert.equal($('journeyText').textContent,label)
}
test('Shrink, pause, resume and grow are available directly on the first phone screen',async()=>{
 const start=g.p.toArray();
 const tapJourney=()=>{
  pointer('#journey','pointerdown');pointer('#journey','pointerup');click('#journey')
 };
 expectJourney('Shrink to cell');
 tapJourney();tick(1,.2);expectJourney('Pause');
 assert.ok(g.size<1750&&g.size>.01);
 const paused=g.size;
 tapJourney();tick(1,.2);expectJourney('Resume');assert.equal(g.size,paused);
 tapJourney();tick(17.2,.25);await Promise.resolve();
 expectJourney('Grow to human');assert.equal(g.size,.01);
 assert.match($('sizeToggle').textContent,/Cell/);
 tapJourney();tick(18.2,.25);await Promise.resolve();
 expectJourney('Shrink to cell');assert.equal(g.size,1750);
 assert.deepEqual(g.p.toArray(),start);
});
test('The touch toolbar offers size, landmarks, view, takeoff and a separate flight stick',async()=>{
 assert.ok(doc.documentElement.classList.contains('touch-play'));
 assert.match($('sizeToggle').textContent,/Change body/);
 assert.match($('sizeToggle').textContent,/Human/);
 assert.ok($('sizeToggle').textContent.includes($('bodyNumber').textContent));
 assert.ok($('bodyBox').hidden);
 click('#sizeToggle');assert.equal($('sizeToggle').getAttribute('aria-expanded'),'true');
 assert.ok($('bodyBox').contains($('journey')));
 assert.equal($('modes').getAttribute('aria-labelledby'),'organismLabel');
 assert.equal($('organismLabel').textContent.trim(),'Change organism');
 assert.equal($('modes').closest('[hidden],[inert]'),null);
 assert.equal($('modes').querySelectorAll('button[data-mode]').length,5);
 click('[data-mode="fly"]');tick(.18);await Promise.resolve();
 assert.ok($('bodyBox').hidden);assert.match($('sizeToggle').textContent,/Fairyfly/);
 for(const id of ['takeoff','rise','fall'])assert.equal($(id).hidden,false,id);
 click('#sizeToggle');click('#cellEnd');tick(.18);await Promise.resolve();
 assert.match($('sizeToggle').textContent,/Bacterium/);assert.ok($('rise').hidden);
 assert.equal(doc.querySelector('[data-mode="micro"]').getAttribute('aria-pressed'),'true');
 click('#sizeToggle');click('[data-mode="cell"]');tick(.1);await Promise.resolve();
 assert.equal(g.size,.01);assert.match($('sizeToggle').textContent,/Cell/);
 click('#sizeToggle');click('[data-mode="micro"]');tick(.1);await Promise.resolve();
 assert.equal(g.mode,'cell');assert.equal(g.size,.001);
 assert.match($('sizeToggle').textContent,/Bacterium/);
 assert.equal(doc.querySelector('[data-mode="micro"]').getAttribute('aria-pressed'),'true');
 expectJourney('Grow to human');
 click('#sizeToggle');click('#humanEnd');tick(.18);await Promise.resolve();
 assert.equal(g.mode,'human');assert.ok($('fall').hidden);
});
function expectMenu(open){
 assert.equal($('menuToggle').getAttribute('aria-expanded'),String(open));
 assert.equal($('phoneMenu').hidden,!open);
}
function tapMenu(){
 pointer('#menuToggle','pointerdown');pointer('#menuToggle','pointerup');
 click('#menuToggle');expectMenu(true);
}
test('One collapsible phone menu groups secondary actions and keeps movement, map and camera accessible',()=>{
 expectMenu(false);
 assert.equal($('menuToggle').getAttribute('aria-controls'),'phoneMenu');
 for(const id of ['places','guide','rate','cosmicKey','out','normal','upLook','sound','helpBtn','carTools']){
  assert.ok($('phoneMenu').contains($(id)),id+' should be in the menu');
 }
 for(const id of ['map','meter','change','exitGame','sizeToggle','journey','pad','phoneFlight']){
  assert.ok($('hud').contains($(id))&&!$('phoneMenu').contains($(id)),id+' must stay outside the menu');
 }
 click('#sizeToggle');assert.ok(!$('bodyBox').hidden);
 tapMenu();assert.ok($('bodyBox').hidden);
 const sound=g.sound;
 click('#sound');expectMenu(true);assert.equal(g.sound,!sound);
 click('#sound');expectMenu(true);assert.equal(g.sound,sound);
 click('#menuToggle');expectMenu(false);
 tapMenu();key('Escape');expectMenu(false);assert.ok(!$('panel').open);
 tapMenu();
 const down=new win.Event('pointerdown',{bubbles:true,cancelable:true});
 $('world').dispatchEvent(down);
 expectMenu(false);assert.ok(down.defaultPrevented);assert.equal(g.look,null);
});
test('Phone menu routes to the correct panel and closes behind it',()=>{
 for(const [button,page] of [['guide','explore'],['helpBtn','help'],['cosmicKey','map']]){
  tapMenu();click('#'+button);expectMenu(false);
  assert.ok($('panel').open);assert.equal($('panel').dataset.page,page);
  click('#closePanel');expectMenu(false);
 }
});
test('Landmark keyboard shortcuts work when the list lives inside Menu',()=>{
 key('KeyP');expectMenu(true);assert.ok(!$('placeList').hidden);
 key('KeyP');expectMenu(false);assert.ok($('placeList').hidden);
});
test('Size drawer and landmark list dismiss cleanly, preserving camera control',async()=>{
 tapMenu();click('#placesToggle');expectMenu(true);assert.ok(!$('placeList').hidden);
 click('#sizeToggle');expectMenu(false);assert.ok($('placeList').hidden);
 key('Escape');assert.ok($('bodyBox').hidden);assert.ok(!$('panel').open);
 click('#sizeToggle');
 const down=new win.Event('pointerdown',{bubbles:true,cancelable:true});
 $('world').dispatchEvent(down);
 assert.ok(down.defaultPrevented);assert.ok($('bodyBox').hidden);assert.equal(g.look,null);
 for(const i of [4,12]){
  tapMenu();click('#placesToggle');click('[data-place="'+i+'"]');tick(.1);
  assert.equal(g.target,i);expectMenu(false);assert.ok($('placeList').hidden);
 }
 click('#sizeToggle');assert.ok(!$('journey').closest('[hidden]'));
 click('#journey');tick(.6);assert.ok(g.trip);assert.ok($('bodyBox').hidden);
 await Promise.resolve();assert.ok($('phonePrompts').contains($('journey')));
 click('#journey');assert.ok(g.trip.paused);assert.ok(!$('journey').closest('[hidden]'));
 click('#sizeToggle');assert.ok($('bodyBox').contains($('journey')));click('#humanEnd');
});
test('No native popover — travel speed still opens, applies, dismisses and respects Escape',async()=>{
 assert.ok($('speedPicker').hidden);
 const openSpeed=async()=>{
  tapMenu();click('#rate');await Promise.resolve();expectMenu(false);assert.ok(g.picker.open);
 };
 await openSpeed();
 click('[data-speed="2"]');assert.equal(g.pace,2);assert.ok(!g.picker.open);
 await openSpeed();input('#speedValue',6.3);click('#applySpeed');assert.equal(g.pace,6.3);
 await openSpeed();key('Escape');assert.ok(!g.picker.open);assert.equal($('panel').open,false);
 await openSpeed();pointer('#world','pointerdown');assert.ok(!g.picker.open);pointer('#world','pointercancel');
});
test('Phone to desktop transitions preserve event handlers and unique controls',()=>{
 for(let i=0;i<3;i++){
  tapMenu();click('#placesToggle');
  changeLayout(false);assert.equal($('sizeToggle'),null);assert.ok(!$('bodyBox').hidden);
  assert.equal($('menuToggle'),null);assert.equal($('phoneMenu'),null);assert.ok($('placeList').hidden);
  assert.ok($('toolset').contains($('rate')));assert.ok($('atlasDock').contains($('cosmicKey')));
  assert.ok($('leftControls').contains($('places')));assert.ok($('rightControls').contains($('carTools')));
  for(const id of ['sound','helpBtn','guide'])assert.ok($(id).closest('header nav'),id);
  assert.ok($('mobile').contains($('pad')));assert.ok($('bodyBox').contains($('journey')));
  assert.equal($('modes').closest('[hidden],[inert]'),null);
  changeLayout(true);assert.ok($('phoneSticks').contains($('pad')));
  expectJourney('Shrink to cell');
  assert.match($('sizeToggle').textContent,/Change body/);
  assert.ok($('phoneFlight').contains($('takeoff')));assert.ok($('phoneMenu').contains($('rate')));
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
test('Look up and ahead work with reduced motion through the phone menu',()=>{
 g.goto(12);tick(.1);const p=g.pitch;
 tapMenu();click('#upLook');expectMenu(false);tick(.02);assert.ok(g.lookingUp);assert.equal(g.pan,null);
 tapMenu();click('#upLook');expectMenu(false);tick(.02);assert.ok(!g.lookingUp);assert.ok(Math.abs(g.pitch-p)<1e-7)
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
