import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { boot } from './harness.mjs';
import { carStartX, carEndX } from '../dist/small-infinity/play/land.js';

// Keep this list in sync with the checks below. Controls in a family use the
// same selectors and physical outcomes as the actual event handlers.
export const covered = [
  'bodyRange','humanEnd','cellEnd','fixZoom','journey','data-mode','data-place',
  'placesToggle','marker','readout','action','free','cross','sense',
  'pad','takeoff','rise','fall','roof','carRun'
];

let $, game, win, doc, tick, input, click, key, pointer;
before(async () => {
  ({ $, game, win, doc, tick, input, click, key, pointer } = await boot({width:390,height:844,touch:true}));
});
const near = (a,b,tolerance=1e-6) =>
  assert.ok(Math.abs(a-b)<=tolerance, 'Expected '+a+' to be within '+tolerance+' of '+b);
const modeButton = mode => '[data-mode="'+mode+'"]';
const placeButton = i => '[data-place="'+i+'"]';
const tap = code => { key(code); key(code,'keyup'); };
const hold = (code,duration) => {
  key(code);
  tick(duration);
  key(code,'keyup');
  tick(.5); // Allow momentum to decay.
};
const visit = i => {
  if((i<11||$('sizeToggle')) && $('placeList').hidden) click('#placesToggle');
  click(placeButton(i));
  tick(.1);
};
const mode = name => {click(modeButton(name));tick(.1)};
const position = () => game.p.toArray();
const assertHere = (xyz,description) => assert.deepEqual(position(),xyz,description);
const touch = (id,type,pointerId=1,x=50,y=50) =>
  pointer('#'+id,type,{pointerId,pointerType:'touch',clientX:x,clientY:y,buttons:type==='pointerup'?0:1});
function liftFinger(id,pointerId=1){
  touch(id,'pointerup',pointerId);
}
function joystick(){
  $('pad').getBoundingClientRect = () => ({
    x:0,y:0,left:0,top:0,width:100,height:100,right:100,bottom:100
  });
}

// Share the large world mesh across cases. Reset via the same user-facing
// controls every time so an earlier flight or a stuck key cannot carry over.
beforeEach(() => {
  if ($('panel').open) click('#closePanel');
  win.dispatchEvent(new win.Event('blur'));
  visit(12);
  if(game.mode!=='human'||game.size!==1750){
    // The tiny-body house arrival is beside the step. Move to the regular
    // flight approach before growing so the larger body always fits.
    click(modeButton('fly'));
    visit(12);
    click('#humanEnd');
    tick(.1);
  }
  assert.equal(game.mode,'human');
  assert.equal(game.size,1750);
  assert.equal(game.target,12);
  assert.equal(game.air,false);
});

test('The open organism selector names and illustrates all five choices beside Shrink to cell',()=>{
  const group=$('modes');
  assert.equal(group.getAttribute('role'),'group');
  assert.equal(group.getAttribute('aria-labelledby'),'organismLabel');
  assert.equal($('organismLabel').textContent.trim(),'Change organism');
  for(const control of [group,$('organismLabel'),$('journey')]){
    assert.ok($('bodyBox').contains(control));
    assert.equal(control.closest('[hidden],[inert]'),null);
  }
  assert.equal($('journeyText').textContent,'Shrink to cell');
  const choices=[...group.querySelectorAll('button[data-mode]')];
  assert.deepEqual(choices.map(button=>[button.dataset.mode,button.textContent.trim()]),[
    ['human','Human'],['fly','Fairyfly'],['crawl','Beetle'],['cell','Cell'],['micro','Bacterium']
  ]);
  for(const button of choices)assert.ok(button.querySelector('svg'),button.dataset.mode+' icon');
});

test('every body button and 0–4 shortcut snaps to its real size without a teleport',()=>{
  const start=position(), d=game.dist, equivalent=game.tripMeters;
  const choices=[
    ['fly',.5,'19.7 thou','Digit1'],
    ['crawl',.338,'13.3 thou','Digit2'],
    ['cell',.01,'393.7 µin','Digit3'],
    ['micro',.001,'39.4 µin','Digit4'],
    ['human',1750,'5.7 ft','Digit0']
  ];
  for(const useKey of [false,true])for(const [body,mm,label,code] of choices){
    if(useKey)tap(code);else click(modeButton(body));
    tick(.1);
    assert.equal(game.mode,body==='micro'?'cell':body);
    assert.equal(game.size,mm);
    assert.equal($('bodyNumber').textContent,label);
    assert.equal($('bodyRange').getAttribute('aria-valuetext'),label);
    const selected=doc.querySelectorAll('[data-mode][aria-pressed="true"]');
    assert.equal(selected.length,1);
    assert.equal(selected[0].dataset.mode,body);
    assertHere(start,'Same spot after '+label);
    assert.equal(game.target,12);
    assert.equal(game.dist,d);
    assert.equal(game.tripMeters,equivalent);
  }
  click('#cellEnd');tick(.1);
  assert.equal(game.mode,'cell');assert.equal(game.size,.001);
  assert.equal(doc.querySelector('[data-mode="micro"]').getAttribute('aria-pressed'),'true');
  assert.equal(doc.querySelector('[data-mode="cell"]').getAttribute('aria-pressed'),'false');
  assertHere(start,'Bacterial slider endpoint preserves location');
  assert.equal(game.target,12);assert.equal(game.dist,d);assert.equal(game.tripMeters,equivalent);
});

test('size slider, keyboard increments and fixed zoom preserve a comparison point',()=>{
  const start=position();
  click('#fixZoom');
  assert.equal(game.fixed,true);
  assert.equal($('fixZoom').getAttribute('aria-pressed'),'true');
  const reference=game.viewScale();
  input('#bodyRange',191);
  input('#bodyRange',191,'change');
  tick(.15);
  near(game.size,.001*Math.pow(1750000,191/200),.001);
  near(game.viewScale(),reference);
  tap('KeyZ');
  assert.equal(game.fixed,false);
  assert.equal($('fixZoom').getAttribute('aria-pressed'),'false');
  assert.ok(game.viewScale()<reference);
  const selected=game.size;
  tap('BracketLeft');assert.ok(game.size<selected);
  tap('BracketRight');near(game.size,selected,.001);
  const arrow=(code,shiftKey=false)=>$('bodyRange').dispatchEvent(
    new win.KeyboardEvent('keydown',{code,bubbles:true,cancelable:true,shiftKey})
  );
  arrow('ArrowLeft',true);near(+$('bodyRange').value,181,.01);
  arrow('ArrowUp');near(+$('bodyRange').value,182,.01);
  assert.equal(game.keys.size,0);
  tick(.2);assertHere(start);
  input('#bodyRange',0);assert.equal(game.size,.001);
  tap('BracketLeft');assert.equal(game.size,.001);
  click('#humanEnd');assert.equal(game.size,1750);
});

test('18-second shrink, pause, resume and grow stay in place and stop on physical input',()=>{
  const start=position(), d=game.dist;
  click('#journey');
  assert.equal($('journeyText').textContent,'Pause');
  tick(3,.2);const midway=game.size;
  assert.ok(midway>0.01 && midway<1750);
  tap('KeyK');tick(2,.2);
  assert.equal(game.size,midway);
  assert.equal($('journeyText').textContent,'Resume');
  click('#journey');tick(15.2,.25);
  assert.equal(game.trip,null);
  assert.equal(game.size,.01);
  assert.equal($('journeyText').textContent,'Grow to human');
  tap('KeyK');tick(18.3,.25);
  assert.equal(game.trip,null);
  assert.equal(game.size,1750);
  assert.equal($('journeyText').textContent,'Shrink to cell');
  assertHere(start);assert.equal(game.dist,d);
  click('#journey');tick(.3);hold('KeyS',.15);
  assert.equal(game.trip,null);
  assert.ok(game.dist>d);
});

test('keyboard steering turns in place, walks along the new heading and reverses',()=>{
  const start=position(),d=game.dist,credit=game.tripMeters;
  hold('KeyD',.74);
  near(game.drive.yaw,Math.PI/2,.09);assertHere(start);
  hold('KeyW',.5);
  const forward=game.p.x-start[0];
  assert.ok(forward>500 && forward<800);
  assert.ok(Math.abs(game.p.z-start[2])<70);
  assert.equal(game.drive.active,false);
  near(game.tripMeters-credit,(game.dist-d)/1000,.0001);
  hold('KeyS',.3);assert.ok(game.p.x-start[0]<forward);
  const pivot=position();
  hold('KeyA',.74);near(game.drive.yaw,0,.05);assertHere(pivot);
  hold('ArrowLeft',.45);assert.ok(game.drive.yaw<-.7);
  hold('ArrowRight',.45);near(game.drive.yaw,0,.05);assertHere(pivot);
  hold('ArrowDown',.2);assert.ok(game.p.z>pivot[2]);
  hold('ArrowUp',.3);assert.ok(game.p.z<pivot[2]);
  assert.match($('tripUnit').textContent,/^(ft|in|mi)$/);
});

test('touch joystick has a dead zone, turns before moving, and releases cleanly',()=>{
  joystick();
  const start=position();
  touch('pad','pointerdown',1,51,49);tick(.2);assertHere(start);
  touch('pad','pointermove',1,90,50);tick(.6);
  assert.ok(game.drive.yaw>.8);
  assertHere(start,'Turning must not strafe');
  touch('pad','pointermove',1,50,4);tick(.35);
  assert.ok(game.p.x>start[0]+200);
  const advanced=game.p.x;
  touch('pad','pointermove',1,50,98);tick(.35);
  assert.ok(game.p.x<advanced);
  liftFinger('pad');tick(.55);
  assert.equal(game.moveZ,0);assert.equal(game.moveX,0);
  const stopped=position();
  tick(.4);assertHere(stopped);
});

test('simultaneous steering and lift support independent release, cancel and page blur',()=>{
  joystick();mode('fly');
  const y=game.p.y;
  touch('pad','pointerdown',1,50,5);
  touch('rise','pointerdown',2);tick(.4);
  assert.equal(game.air,true);assert.ok(game.p.y>y+.3);
  assert.ok(game.moveZ>.7);assert.ok(game.moveY>0);
  liftFinger('rise',2);tick(.2);
  assert.equal(game.moveY,0);assert.ok(game.moveZ>.7);
  touch('pad','pointercancel',1);
  tick(.5);
  assert.equal(game.moveZ,0);
  const stop=position();tick(.3);assertHere(stop);
  touch('pad','pointerdown',3,50,95);touch('rise','pointerdown',4);key('KeyA');tick(.12);
  win.dispatchEvent(new win.Event('blur'));
  assert.equal(game.moveZ,0);assert.equal(game.moveY,0);
  assert.equal(game.keys.size,0);
  const paused=position();tick(.35);assertHere(paused);
  liftFinger('pad',3);liftFinger('rise',4);
});

test('takeoff, hovering, touch descent and both keyboard descent controls land on the ground',()=>{
  mode('fly');const start=position();
  assert.equal($('flightPanel').hidden,false);
  assert.equal($('takeoff').hidden,false);
  click('#takeoff');tick(1.1);
  assert.equal(game.air,true);
  assert.equal($('takeoff').hidden,true);
  assert.equal($('gait').textContent,'Hovering');
  assert.ok(game.p.y>start[1]);
  const hover=position();tick(.35);assertHere(hover);
  touch('fall','pointerdown',5);tick(.85);liftFinger('fall',5);tick(.45);
  near(game.p.y,start[1],.001);assert.equal(game.air,false);
  for(const down of ['KeyC','ControlLeft']){
    hold('Space',.25);assert.ok(game.p.y>start[1]);
    hold(down,.55);assert.equal(game.air,false);near(game.p.y,start[1],.001);
  }
  mode('crawl');assert.equal($('flightPanel').hidden,true);
  const z=game.p.y;hold('Space',.3);near(game.p.y,z);
  assert.equal(game.air,false);
});

test('Landmarks, P and Escape manage the menu, and every destination targets the correct object',()=>{
  const d=game.dist;
  click('#placesToggle');
  assert.equal($('placesToggle').getAttribute('aria-expanded'),'true');
  assert.equal($('placeList').hidden,false);
  tap('Escape');
  assert.equal($('placeList').hidden,true);
  assert.equal($('panel').open,false);
  tap('KeyP');
  assert.equal($('placeList').hidden,false);
  assert.equal(doc.querySelectorAll('[data-place]').length,game.sites.length);
  for(const i of [6,7,5,4,8,9,0,1,2,3,11,12,13,10]){
    visit(i);
    assert.equal(game.target,i);
    assert.equal($('placeList').hidden,true);
    assert.equal($('placesToggle').getAttribute('aria-expanded'),'false');
    assert.equal(doc.querySelector('[data-place].chosen').dataset.place,String(i));
    assert.ok(!$('readout').hidden);
    assert.equal(game.dist,d,'Landmark jump counted as travel');
  }
});

test('object interactions, E, and discovery persistence use the object actually within reach',()=>{
  const found=new Set();
  for(const i of [0,1,2,3,4,5,6,7,11,12,13,8,9]){
    if(i===8) mode('fly');
    visit(i);
    if(i===8||i===9) hold('KeyW',2.4);
    assert.equal(game.inReach,i,game.sites[i].name);
    assert.equal($('action').hidden,false);
    assert.ok($('action').textContent.includes(game.sites[i].act));
    if(i===12)tap('KeyE');else click('#action');
    assert.ok(game.found.has(i));
    found.add(i);
    const saved=JSON.parse(win.localStorage.getItem('smallInfinityExplored'));
    assert.ok(saved.includes(i),game.sites[i].name);
    assert.equal(new Set(saved).size,saved.length);
    assert.equal($('message').hidden,false);
  }
  const count=game.found.size;
  click('#action');
  assert.equal(game.found.size,count);
  assert.ok(count>=found.size);
});

test('readout and visible landmark marker open details for the current target',()=>{
  click('#readout');
  assert.equal($('panel').dataset.page,'info');
  assert.match($('contents').textContent,/House/);
  click('#closePanel');
  const [width,height]=[win.innerWidth,win.innerHeight];
  const resize=(w,h)=>{
    win.innerWidth=globalThis.innerWidth=w;
    win.innerHeight=globalThis.innerHeight=h;
    win.dispatchEvent(new win.Event('resize'));
  };
  try{
    // Phones suppress pins in portrait, so exercise the visible tablet-sized marker.
    resize(1024,768);
    mode('fly');visit(6);
    assert.equal($('marker').hidden,false);
    assert.equal($('mName').textContent,'Pencil');
    click('#marker');
    assert.equal($('panel').open,true);
    assert.equal($('panel').dataset.page,'info');
    assert.match($('contents').textContent,/Pencil/);
    click('#closePanel');
  }finally{resize(width,height)}
});

test('the penny stays in place through body switches, and each scale has its own comparison',()=>{
  visit(4);
  const start=position(), d=game.dist;
  assert.match($('readout').textContent,/Inspect/);
  mode('fly');
  assert.match($('readout').textContent,/38\.1 bodies across/);
  assert.match($('readout').textContent,/218\.8 ft/);
  mode('cell');
  assert.match($('readout').textContent,/1,905 bodies across/);
  assert.match($('readout').textContent,/2\.1 mi/);
  assertHere(start);assert.equal(game.target,4);assert.equal(game.dist,d);
  mode('fly');visit(4);
  assert.equal(game.air,true);
  const p=game.p.clone();
  key('KeyW');tick(.25);key('KeyW','keyup');
  const delta=p.distanceTo(game.p);
  assert.ok(delta>0&&delta<1,'A brief flight input must allow fine movement at the rim');
});

test('a fly can back out after shrinking against the pencil and the oak',()=>{
  mode('fly');
  for(const id of [6,9]){
    visit(id);hold('KeyW',3.3);
    const start=position();
    assert.equal(game.inReach,id);
    mode('cell');mode('fly');
    assertHere(start,'Changing size beside '+game.sites[id].name);
    hold('KeyS',.4);
    assert.ok(game.p.z>start[2]+.1,'Reverse beside '+game.sites[id].name);
    assert.equal(game.air,false);
    assert.ok(game.p.y>=-5.001);
  }
  visit(6);hold('KeyW',3.3);
  const z=game.p.z,d=game.dist;
  tap('KeyB');tick(.15);
  assert.ok(game.p.z>z);
  assert.equal(game.dist,d);
  tap('KeyR');tick(.12);
  assert.equal(game.target,0);
  assert.equal(game.dist,d);
});

test('a blocked increase in size offers an explicit move-clear action and preserves the trip',()=>{
  mode('fly');visit(8);
  const start=position(),d=game.dist;
  click('#humanEnd');tick(.2);
  assert.equal(game.mode,'fly');
  assertHere(start);
  assert.equal($('free').hidden,false);
  assert.match($('free').textContent,/table.*Human/i);
  click('#free');tick(.15);
  assert.equal(game.mode,'human');
  assert.equal(game.target,8);
  assert.equal($('free').hidden,true);
  assert.notDeepEqual(position(),start);
  assert.equal(game.dist,d);
  hold('KeyS',.25);assert.ok(game.dist>d);
});

test('the step shortcut, climbing, and Back to path carry the beetle across real vertical geometry',()=>{
  mode('crawl');const start=position();
  assert.match($('action').textContent,/first step/i);
  click('#action');tick(.16);
  assert.equal(game.onStepVisit,true);
  assert.match($('readout').textContent,/443\.8 bodies high/);
  const y=game.p.y;hold('KeyW',2.25);
  assert.equal(game.grip.active,true);
  assert.equal(game.grip.id,12);
  assert.ok(game.p.y>y+.3);
  assert.match($('readout').textContent,/Climbing/);
  assert.match($('action').textContent,/Back to path/);
  const walked=game.dist;tap('KeyE');tick(.12);
  assert.equal(game.onStepVisit,false);
  assert.equal(game.grip.active,false);
  assertHere(start);assert.equal(game.dist,walked);
});

test('light sensing responds to turns, and resetting the crossing leads to a playable beacon',()=>{
  tap('KeyT');tick(.12);
  assert.equal(game.lesson,true);
  assert.equal(game.target,10);
  assert.equal(game.mode,'crawl');
  const start=position();
  assert.equal($('lab').hidden,false);
  click('#sense');tick(.3);
  assert.equal(game.sensing,true);
  assert.equal($('signal').hidden,false);
  const first=$('signalValue').textContent;
  assert.match(first,/^\d+%$/);
  hold('KeyD',.95);
  assert.notEqual($('signalValue').textContent,first);
  tap('KeyL');tick(.1);
  assert.equal($('signal').hidden,true);
  assert.equal($('atlasDock').hidden,false);
  click('#cross');tick(.1);assertHere(start);
  mode('fly');
  click('#takeoff');tick(1.2);
  hold('KeyW',1.2);hold('KeyC',.65);
  assert.equal(game.inReach,10);
  assert.match($('action').textContent,/Light the beacon/);
  click('#action');tick(.1);
  assert.equal(game.crossed,true);
  assert.equal(game.found.has(10),true);
  assert.match($('readout').textContent,/Crossing complete/);
  click('#cross');tick(.1);
  assert.equal(game.crossed,false);assertHere(start);
});

test('arriving at the car at cellular scale leaves the player free to turn',()=>{
  mode('cell');visit(11);
  const begin=position();
  assert.equal(game.mode,'cell');
  assert.match($('readout').textContent,/Car/);
  hold('KeyD',.45);
  assert.ok(game.drive.yaw>.65);
  assertHere(begin);
});

test('Above roof, touch descent, walking and body changes never penetrate the roof',()=>{
  mode('fly');visit(11);
  assert.equal($('carTools').hidden,false);
  assert.equal($('roof').hidden,false);
  click('#roof');tick(.12);
  assert.doesNotMatch($('readout').textContent,/Hold C/);
  assert.match($('readout').textContent,/land/i);
  const roof=game.surface(game.p.x,game.p.z);
  assert.ok(roof>1350);
  near(game.p.y,roof+3);
  assert.equal(game.air,true);
  touch('fall','pointerdown',4);tick(1.25);liftFinger('fall',4);tick(.5);
  assert.equal(game.air,false);
  assert.match($('readout').textContent,/On car roof/);
  near(game.p.y,roof,.0001);
  mode('cell');near(game.p.y,roof,.0001);
  mode('fly');hold('KeyW',.3);
  near(game.p.y,game.surface(game.p.x,game.p.z),.0001);
  assert.equal(game.air,false);
});

test('car flight starts, stops, cancels on steering and finishes at the far bumper',()=>{
  visit(11);click('#carRun');tick(.15);
  assert.equal(game.air,true);assert.equal(game.mode,'fly');
  assert.equal(game.run.time,0);
  assert.doesNotMatch($('readout').textContent,/Hold W/);
  near(game.p.x,carStartX);
  assert.equal($('roof').hidden,true);
  assert.match($('carRun').textContent,/End flight/);
  click('#carRun');tick(.12);assert.equal(game.run,null);
  click('#carRun');hold('KeyA',.25);assert.equal(game.run,null);
  click('#carRun');tick(.2);
  key('KeyW');tick(4,.25);
  assert.ok(game.actualSpeed>285&&game.actualSpeed<=301);
  key('ShiftLeft');tick(1.3,.2);
  assert.ok(game.actualSpeed>440);
  key('ShiftLeft','keyup');key('KeyW','keyup');
  click('#carRun');click('#carRun');tick(.1);
  const d=game.dist;
  joystick();touch('pad','pointerdown',6,52,4);
  tick(18,.25);liftFinger('pad',6);
  assert.equal(game.run,null);
  near(game.p.x,carEndX,.01);
  near(game.dist-d,carEndX-carStartX,.01);
  assert.match($('message').textContent,/14\.6 ft in (16|17|18)/);
  assert.equal(game.drive.active,false);
});


test('extra fingers and stale release events never steal active controls',()=>{
  joystick();mode('fly');
  touch('pad','pointerdown',1,50,5);
  touch('rise','pointerdown',2);
  touch('pad','pointerdown',3,52,92);
  touch('fall','pointerdown',4);
  assert.ok(game.moveZ>.7 && game.moveY>0);
  liftFinger('pad',3);liftFinger('fall',4);
  assert.ok(game.moveZ>.7 && game.moveY>0);
  touch('pad','lostpointercapture',1);
  touch('rise','pointercancel',2);
  assert.equal(game.moveZ,0);assert.equal(game.moveY,0);
  touch('pad','pointerdown',5,50,97);
  touch('pad','pointerup',1);
  assert.ok(game.moveZ<-.7);
  liftFinger('pad',5);
  assert.equal(game.moveZ,0);
});

test('rotation, app switching and returning from the page cache stop active movement',()=>{
  joystick();mode('fly');
  for(const event of ['orientationchange','visibilitychange','pagehide','pageshow']){
    touch('pad','pointerdown',7,50,5);
    touch('rise','pointerdown',8);key('KeyD');tick(.25);
    const start=position();
    (event==='visibilitychange'?doc:win).dispatchEvent(new win.Event(event));
    touch('pad','pointermove',7,91,10);
    tick(.4);assertHere(start,'Continued after '+event);
    assert.equal(game.drive.active,false);
    assert.equal(game.keys.size,0);
    assert.equal(game.moveY,0);
    assert.equal(game.moveX,0);
    assert.equal(game.moveZ,0);
    liftFinger('pad',7);liftFinger('rise',8);
  }
});


test('using the stick while looking around does not redirect forward movement',()=>{
  joystick();mode('fly');
  const [x,,z]=position(),bearing=game.drive.yaw;
  touch('pad','pointerdown',1,50,6);tick(.1);
  touch('world','pointerdown',2,115,400);
  touch('world','pointermove',2,270,345);
  tick(.25);
  assert.ok(Math.abs(game.yaw-bearing)>.25);
  near(game.drive.yaw,bearing);
  near(game.p.x,x);
  assert.ok(game.p.z<z);
  touch('world','pointercancel',2);
  assert.equal(game.look,null);
  assert.ok(game.moveZ>.7);
  liftFinger('pad',1);tick(.5);
  assert.equal(game.drive.active,false);
});

test('trip credit accumulates at the size actually used for each leg',()=>{
  const d0=game.dist,credit=game.tripMeters;
  hold('ArrowDown',.35);
  const dHuman=game.dist-d0;
  assert.ok(dHuman>0);
  near(game.tripMeters-credit,dHuman/1000,.0001);
  mode('fly');hold('KeyW',.35);
  const dFly=game.dist-d0-dHuman;
  assert.ok(dFly>.1);
  const end=game.tripMeters;
  near(end-credit,dHuman/1000+dFly*1.75/.5,.0001);
  mode('cell');near(game.tripMeters,end);
  hold('KeyW',.3);
  const dCell=game.dist-d0-dHuman-dFly;
  assert.ok(dCell>.001);near(game.tripMeters-end,dCell*1.75/.01,.0001);
});

test('Left and right Shift provide the same flight boost',()=>{
  visit(11);
  const boosted=[];
  for(const code of ['ShiftLeft','ShiftRight']){
    click('#carRun');tick(.2);key('KeyW');tick(4,.25);
    const cruise=game.actualSpeed;key(code);tick(1.3,.2);
    assert.ok(game.actualSpeed>cruise+100);
    boosted.push(game.actualSpeed);
    key(code,'keyup');key('KeyW','keyup');click('#carRun');tick(.3);
  }
  near(boosted[0],boosted[1],1)
});
