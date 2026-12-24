import {before, test} from 'node:test';
import assert from 'node:assert/strict';
import {boot} from './harness.mjs';

export const covered = ['introNext','introSkip','introMap','resumeIntro','replayIntro','data-do'];
const preference='smallInfinityIntroV1';
const checkpoint=()=>JSON.parse(win.localStorage.getItem('smallInfinityIntroProgress'));
let $,doc,win,g,click,key,tick,pointer,doorstep;
before(async()=>{
  ({$,doc,win,game:g,click,key,tick,pointer}=await boot({width:390,height:844,touch:true,firstVisit:true}));
  await import('../dist/small-infinity/play/phone.js');
  doorstep=g.p.toArray();
});

function tap(selector){
  const button=doc.querySelector(selector);
  assert.ok(button&&!button.closest('[hidden]'),'Visible control '+selector);
  pointer(button,'pointerdown');pointer(button,'pointerup');click(button);
}
function step(expected,label){
  assert.ok($('intro').open);
  assert.equal($('intro').dataset.step,expected);
  assert.match($('introNext').textContent,label);
  assert.equal($('introMap').hidden,expected!=='moon');
  assert.deepEqual(g.p.toArray(),doorstep);
  assert.equal(g.target,12);
  return $('intro').textContent.replace(/\s+/g,' ');
}
function replay(){
  if($('panel').open)click('#closePanel');
  if($('intro').open)click('#introSkip');
  tap('#menuToggle');tap('#guide');tap('[data-do="intro"]');
  assert.ok(!$('panel').open&&$('phoneMenu').hidden);
  assert.deepEqual([g.mode,g.size,g.first,g.trip],['human',1750,false,null]);
  step('house',/shrink to cell/i);
}
function finishShrink(){
  tap('#introNext');tick(18.2,.25);
  assert.equal(g.mode,'cell');
  assert.equal(g.size,.01);
  step('cell',/compare with the moon/i);
  tap('#introNext');step('moon',/explore as a cell/i);
}

test('A first visit starts at the house and reserves keyboard input for the introduction',()=>{
  assert.equal($('intro').tagName,'DIALOG');
  assert.deepEqual([g.mode,g.size,g.first,g.trip],['human',1750,false,null]);
  assert.match(step('house',/shrink to cell/i),/house|step|porch/i);
  assert.match($('introSkip').textContent,/skip intro/i);
  key('KeyW');tick(.3);key('KeyW','keyup');
  for(const code of ['Digit3','KeyG','KeyP','KeyJ','KeyM','KeyV']){
    key(code);key(code,'keyup');
  }
  step('house',/shrink to cell/i);
  assert.deepEqual([g.size,g.first,g.dist,g.tripMeters],[1750,false,0,0]);
  assert.ok(!$('panel').open&&!$('spacePanel').open&&$('phoneMenu').hidden);
  tap('#introSkip');
  assert.ok(!$('intro').open);
  assert.equal(win.localStorage.getItem(preference),'done');
  assert.equal(checkpoint(),null);
  key('KeyW');tick(.18);key('KeyW','keyup');tick(.35);
  assert.ok(g.dist>0,'Walking resumes immediately after skipping');
});

test('The guided shrink pauses in place and relates cell body lengths to a Moon trip',()=>{
  replay();
  const trip=[g.dist,g.tripMeters];
  win.localStorage.removeItem(preference);
  tap('#introNext');tick(2,.2);
  step('shrink',/pause/i);
  assert.ok(g.size<1750&&g.size>.01);
  tap('#introNext');
  const frozen=g.size;
  tick(.75);assert.equal(g.size,frozen);
  step('shrink',/resume/i);
  tap('#introNext');tick(16.2,.25);
  const cell=step('cell',/compare with the moon/i);
  assert.deepEqual([g.mode,g.size,g.trip],['cell',.01,null]);
  assert.match(cell,/60,000 cell lengths/);
  assert.match(cell,/65\.2 mi/);
  tap('#introNext');
  const moon=step('moon',/explore as a cell/i);
  assert.match(cell+' '+moon,/175,000/);
  assert.match(moon,/body lengths/i);
  assert.match(moon,/1\.4 mi/);
  assert.match(moon,/238,855\.1 mi/);
  assert.match(moon,/Moon/i);
  tap('#introNext');tick(.05);
  assert.ok(!$('intro').open&&!$('panel').open);
  assert.equal(win.localStorage.getItem(preference),'done');
  assert.deepEqual(g.p.toArray(),doorstep);
  assert.deepEqual([g.dist,g.tripMeters],trip);
  assert.equal(g.size,.01);
  assert.equal($('journeyText').textContent,'Grow to human');
  assert.equal(checkpoint(),null);
  tap('#menuToggle');
  assert.ok($('resumeIntro').closest('[hidden]'));
  assert.equal($('replayIntro').closest('[hidden]'),null);
  tap('#menuToggle');
});

test('The final map opens the lighthouse comparison at cell scale, leaving the player at the house',()=>{
  replay();
  win.localStorage.removeItem(preference);
  finishShrink();
  tap('#introMap');
  assert.ok(!$('intro').open&&$('panel').open);
  assert.equal($('panel').dataset.page,'map');
  assert.equal($('objectPick').value,'beacon');
  assert.equal(doc.querySelector('#atlas [data-size][aria-pressed=true]').dataset.size,'0.01');
  assert.equal(win.localStorage.getItem(preference),'done');
  assert.equal(checkpoint().step,'moon');
  tap('#panel [data-do="resumeIntro"]');
  assert.ok(!$('panel').open);
  step('moon',/explore as a cell/i);
  tap('#introMap');
  click('#closePanel');tick(.05);
  assert.equal(g.size,.01);
  assert.deepEqual(g.p.toArray(),doorstep);
  assert.equal(checkpoint().step,'moon');
  tap('#menuToggle');tap('#resumeIntro');
  assert.ok($('phoneMenu').hidden);
  step('moon',/explore as a cell/i);
  tap('#introNext');
  assert.equal(checkpoint(),null);
});

test('Save & exit and Escape stop a guided shrink at the current size without opening Help',()=>{
  for(const exit of ['skip','escape']){
    replay();
    win.localStorage.removeItem(preference);
    tap('#introNext');tick(1,.2);
    const size=g.size;
    assert.match($('introSkip').textContent,/save & exit/i);
    if(exit==='skip')tap('#introSkip');
    else key('Escape','keydown',{target:$('introNext')});
    tick(.5);
    assert.ok(!$('intro').open&&!$('panel').open);
    assert.equal(g.trip,null);
    assert.equal(g.size,size);
    assert.deepEqual(g.p.toArray(),doorstep);
    assert.equal(win.localStorage.getItem(preference),'done');
    assert.equal(checkpoint().step,'shrink');
    assert.ok(Math.abs(checkpoint().time-1)<1e-6);
  }
});

test('Replay resets a different landmark and supports K to start, pause and resume',()=>{
  tap('#menuToggle');tap('#guide');tap('[data-do="tour2"]');tick(.2);
  assert.equal(g.target,4);
  const trip=[g.dist,g.tripMeters];
  replay();
  const shortcut=()=>{key('KeyK');key('KeyK','keyup');tick(.2)};
  shortcut();step('shrink',/pause/i);
  shortcut();step('shrink',/resume/i);
  const size=g.size;
  tick(.5);assert.equal(g.size,size);
  shortcut();assert.ok(g.size<size);
  tap('#introSkip');
  assert.deepEqual([g.dist,g.tripMeters],trip);
});

test('Menu resumes the saved shrink at the house after a detour and can restart from human height',()=>{
  tap('#menuToggle');
  for(const id of ['resumeIntro','replayIntro'])assert.ok($('phoneMenu').contains($(id)));
  tap('#replayIntro');
  assert.ok($('phoneMenu').hidden);
  step('house',/shrink to cell/i);
  assert.equal(checkpoint(),null);
  assert.match($('introSkip').textContent,/skip intro/i);
  assert.deepEqual([g.mode,g.size,g.trip],['human',1750,null]);
  tap('#introNext');tick(5.375,.25);
  const saved={time:g.trip.t,size:g.size,count:$('introCount').textContent};
  tap('#introSkip');
  assert.equal(checkpoint().step,'shrink');
  assert.ok(Math.abs(checkpoint().time-saved.time)<1e-6);
  tap('#menuToggle');tap('#guide');tap('[data-do="tour2"]');
  tick(30,1);assert.equal(g.target,4);
  const trip=[g.dist,g.tripMeters];
  tap('#menuToggle');tap('#resumeIntro');
  assert.ok($('phoneMenu').hidden&&!$('panel').open);
  step('shrink',/pause/i);
  assert.ok(Math.abs(g.trip.t-saved.time)<1e-6);
  assert.ok(Math.abs(g.size-saved.size)<1e-6);
  assert.equal($('introCount').textContent,saved.count);
  tick(.25);assert.ok(g.size<saved.size);
  assert.deepEqual([g.dist,g.tripMeters],trip);
  tap('#introSkip');tap('#menuToggle');tap('#replayIntro');
  step('house',/shrink to cell/i);
  assert.equal(checkpoint(),null);
  assert.match($('introSkip').textContent,/skip intro/i);
  assert.deepEqual([g.mode,g.size,g.trip],['human',1750,null]);
  tap('#introSkip');
});

test('The cell and Moon explanations can be left and resumed independently',()=>{
  replay();
  tap('#introNext');tick(18.1,.25);
  for(const [name,label] of [['cell',/compare with the moon/i],['moon',/explore as a cell/i]]){
    step(name,label);
    tap('#introSkip');
    assert.equal(checkpoint().step,name);
    tap('#sizeToggle');tap('[data-mode="human"]');tick(.1);
    assert.equal(g.mode,'human');
    tap('#menuToggle');tap('#resumeIntro');
    step(name,label);
    assert.deepEqual([g.mode,g.size,g.trip],['cell',.01,null]);
    tap('#introNext');
  }
  assert.ok(!$('intro').open);
  assert.equal(checkpoint(),null);
});
