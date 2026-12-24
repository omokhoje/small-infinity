import {test,before,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {boot} from './harness.mjs';
export const covered=['world','change','upLook','out','normal','rate','data-speed','speedPicker','speedClose',
 'applySpeed','speedScale','speedValue','sound','toggleMix','musicLevel','effectsLevel','data-level','full'];
let $,g,win,doc,click,input,key,tick,pointer;
before(async()=>{({$,game:g,win,doc,click,input,key,tick,pointer}=await boot())});
const tap=code=>{key(code);key(code,'keyup')};
const almost=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' does not match '+b);
const angle=(a,b)=>almost(Math.atan2(Math.sin(a-b),Math.cos(a-b)),0);
const returnToHouse=()=>{
 if($('panel').open)click('#closePanel');
 if(g.picker.open)click('#speedClose');
 if(g.wide)click('#normal');
 g.goto(12);click('#humanEnd');assert.equal(g.mode,'human');if(g.first)click('#change');tick(1);
};
beforeEach(returnToHouse);

test('House regression — walk forward, look up, look ahead and restore the same pose',()=>{
 for(const duration of [0,.23,.39,1.25]){
  returnToHouse();
  if(duration){key('KeyW');tick(duration);key('KeyW','keyup');tick(.65)}
  if($('upLook').textContent==='Face house'){click('#upLook');tick(1)}
  const origin=g.p.clone(),meter=g.dist,pitch=g.pitch,yaw=g.yaw;
  const initial=g.camera.quaternion.clone();
  assert.equal($('upLook').textContent,'Look up');
  click('#upLook');tick(1.6);assert.ok(g.lookingUp);
  assert.ok(g.pitch>pitch+.2);assert.ok(initial.angleTo(g.camera.quaternion)>.15);
  assert.equal($('upLook').textContent,'Look ahead');
  click('#upLook');tick(1.6);
  assert.equal(g.lookingUp,false);assert.equal(g.pan,null);
  assert.equal($('upLook').textContent,'Look up');
  almost(g.pitch,pitch);angle(g.yaw,yaw);almost(initial.angleTo(g.camera.quaternion),0,.002);
  assert.deepEqual(g.p,origin);assert.equal(g.dist,meter)
 }
});
test('Look ahead reverses an unfinished pan and works repeatedly in eye and body views',()=>{
 for(const first of [false,true]){
  if(g.first!==first)click('#change');
  tick(.7);const pitch=g.pitch,yaw=g.yaw;
  for(const t of [.18,.6,1.7]){
   tap('KeyU');tick(t);assert.ok(g.lookingUp);
   click('#upLook');tick(1.7);assert.ok(!g.lookingUp);
   almost(g.pitch,pitch);angle(g.yaw,yaw);assert.equal(g.first,first)
  }
 }
});
test('Scenic look returns at the oak, table, fence, car and house',()=>{
 for(const i of [8,9,13,11,12]){
  g.goto(i);tick(1);
  if($('upLook').textContent.startsWith('Face')){click('#upLook');tick(.8)}
  assert.equal($('upLook').textContent,'Look up','Landmark '+i);
  const pitch=g.pitch,yaw=g.yaw;click('#upLook');tick(1.55);
  assert.equal($('upLook').textContent,'Look ahead');
  tap('KeyU');tick(1.55);almost(g.pitch,pitch);angle(g.yaw,yaw);
  assert.equal(g.lookingUp,false)
 }
});
function checkVerticalLook(){
 const gaze=()=>g.camera.getWorldDirection(g.p.clone());
 const forward=gaze(),heading=Math.atan2(forward.x,-forward.z);
 const origin=g.p.clone(),bearing=g.drive.yaw,pose=g.camera.quaternion.clone();
 assert.equal($('upLook').textContent,'Look up');
 click('#upLook');
 for(const dt of [.24,.32,.72]){
  tick(dt);
  const dir=gaze();angle(Math.atan2(dir.x,-dir.z),heading)
 }
 assert.equal($('upLook').textContent,'Look ahead');
 assert.ok(Math.asin(gaze().y)>Math.asin(forward.y)+.25,'Look up must raise the rendered gaze');
 tap('KeyU');
 for(const dt of [.28,.3,.7]){
  tick(dt);
  const dir=gaze();angle(Math.atan2(dir.x,-dir.z),heading)
 }
 assert.equal($('upLook').textContent,'Look up');
 almost(g.camera.quaternion.angleTo(pose),0,.002);
 angle(g.drive.yaw,bearing);assert.deepEqual(g.p,origin)
}
test('At the tire, Face car turns the fly and Look up and Look ahead only tilt the camera',()=>{
 click('[data-mode="fly"]');tick(1);
 const hold=(code,seconds)=>{key(code);tick(seconds);key(code,'keyup');tick(.7)};
 for(const first of [false,true]){
  g.goto(11);tick(1);if(g.first!==first)click('#change');tick(.5);
  hold('KeyA',.8);hold('KeyW',2);hold('KeyA',1.2);
  assert.ok(g.air);assert.equal($('upLook').textContent,'Face car');
  const away=g.cameraHeading;
  click('#upLook');tick(1.3);
  assert.ok(Math.abs(Math.sin((g.cameraHeading-away)/2))>.3);
  checkVerticalLook()
 }
});
test('The car roof and tire contact leave the vertical look control available',()=>{
 click('[data-mode="fly"]');g.goto(11);tick(1);
 key('KeyW');tick(2);key('KeyW','keyup');tick(1);
 assert.equal(g.inReach,11);
 key('KeyA');tick(.95);key('KeyA','keyup');tick(1);
 checkVerticalLook();
 click('#roof');tick(1);assert.ok(g.air);checkVerticalLook()
});
test('Look up raises a human gaze above the car and keeps a fly facing the fence',()=>{
 g.goto(11);tick(1);checkVerticalLook();
 click('[data-mode="fly"]');g.goto(13);tick(1);checkVerticalLook()
});
test('Walk, swipe, centering and view changes can interrupt automatic looking',()=>{
 click('#upLook');tick(.4);key('KeyW');tick(.28);key('KeyW','keyup');tick(.44);assert.equal(g.lookingUp,false);
 const bearing=g.drive.yaw,angle0=g.yaw;pointer('#world','pointerdown',{clientX:50,clientY:180});
 pointer('#world','pointermove',{clientX:175,clientY:86});pointer('#world','pointerup',{clientX:175,clientY:86});
 tick(.45);assert.notEqual(g.yaw,angle0);angle(g.drive.yaw,bearing);
 tap('KeyQ');tick(1.5);angle(g.yaw,bearing);almost(g.pitch,-.079);
 click('#change');tick(.3);assert.ok(g.first);assert.equal($('cameraMode').textContent,'First person');
 tap('KeyV');tick(.3);assert.equal(g.first,false);assert.equal($('cameraMode').textContent,'Third person');
 const z=g.zoom;
 $('world').dispatchEvent(new win.WheelEvent('wheel',{deltaY:100,cancelable:true}));
 assert.ok(g.zoom>z);click('#out');tick(1);assert.ok(g.wide);assert.ok(!$('normal').hidden);
 click('#normal');tick(2);assert.equal(g.wide,0);
 tap('KeyO');tick(1);assert.ok(g.wide);tap('KeyV');tick(2);assert.equal(g.wide,0);
});
test('Inspection toggles for a penny and camera controls leave special views',()=>{
 g.goto(4);tick(.5);assert.equal($('upLook').textContent,'Inspect');
 click('#upLook');tick(.85);assert.ok(g.groundView.close);
 assert.equal($('upLook').textContent,'Back to body');click('#upLook');tick(.9);
 assert.ok(!g.groundView.close);tap('KeyU');tick(.85);click('#change');tick(.9);assert.ok(!g.groundView.close);
 click('#fixZoom');tick(.1);assert.ok(g.fixed);click('#change');tick(.1);assert.ok(!g.fixed)
});
test('Every speed preset, continuous scale, direct entry, close and keyboard reopen',()=>{
 const choices=[...doc.querySelectorAll('[data-speed]')];
 assert.deepEqual(choices.map(e=>+e.dataset.speed),[.1,.5,1,2,10,100,1000,10000]);
 for(const b of choices){
  click('#rate');assert.equal($('rate').getAttribute('aria-expanded'),'true');assert.ok(g.picker.open);
  click(b);assert.equal(g.pace,+b.dataset.speed);assert.equal(g.picker.open,false)
 }
 tap('KeyF');assert.ok(g.picker.open);input('#speedScale',-1000);assert.equal(g.pace,.1);
 input('#speedScale',2500);assert.equal(g.pace,316.2);input('#speedScale',4000);assert.equal(g.pace,10000);
 for(const v of [0,10001,'']){input('#speedValue',v);click('#paceCustom button');assert.equal(g.pace,10000);assert.ok(g.picker.open)}
 input('#speedValue','1.7');click('#paceCustom button');assert.equal(g.pace,1.7);assert.ok(!g.picker.open);
 click('#rate');click('#speedClose');assert.ok(!g.picker.open);
 click('#rate');click('[data-speed="1"]');assert.equal(g.pace,1)
});
test('Audio controls update, remember both levels and mute without a sound device',()=>{
 if(g.sound)click('#sound');assert.equal(g.sound,false);click('#sound');assert.ok(g.sound);
 click('#helpBtn');input('#musicLevel',12);input('#effectsLevel',44);assert.equal(g.mix.music,12);assert.equal(g.mix.effects,44);
 assert.equal($('musicValue').textContent,'12%');assert.equal($('effectsValue').textContent,'44%');
 click('#toggleMix');assert.ok(!g.sound);assert.equal(JSON.parse(win.localStorage.getItem('smallInfinityAudio')).muted,true);
 click('#toggleMix');assert.equal(g.sound,true);click('#closePanel');click('#helpBtn');assert.equal($('musicLevel').value,'12');
 click('#closePanel');click('#sound');assert.equal($('sound').getAttribute('aria-pressed'),'false')
});
test('Full screen toggles use native state and return to the same view',()=>{
 click('#full');assert.equal(doc.fullscreenElement,doc.documentElement);assert.equal($('full').title,'Exit full screen');
 click('#full');assert.equal(doc.fullscreenElement,null);assert.equal($('full').title,'Full screen')
});
test('WebKit full screen state controls the same button when standard APIs are missing',()=>{
 const root=doc.documentElement,request=root.requestFullscreen,exit=doc.exitFullscreen;
 const change=element=>{doc.webkitFullscreenElement=element;doc.dispatchEvent(new win.Event('webkitfullscreenchange'))};
 try{
  delete root.requestFullscreen;delete doc.exitFullscreen;
  root.webkitRequestFullscreen=function(){assert.equal(this,root);change(root)};
  doc.webkitExitFullscreen=function(){assert.equal(this,doc);change(null)};
  click('#full');assert.equal(doc.webkitFullscreenElement,root);assert.equal($('full').title,'Exit full screen');
  click('#full');assert.equal(doc.webkitFullscreenElement,null);assert.equal($('full').title,'Full screen');
 }finally{
  root.requestFullscreen=request;doc.exitFullscreen=exit;
  delete root.webkitRequestFullscreen;delete doc.webkitExitFullscreen;delete doc.webkitFullscreenElement
 }
});
