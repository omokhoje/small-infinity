// Behavioral tests. Use the public selectors and DOM events for all actions.
// Share one 3D scene, returning to the house via player controls between cases.
import {test,before,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {boot} from './harness.mjs';

export const covered = [
  'guide', 'helpBtn', 'map', 'cosmicKey', 'meter', 'closePanel', 'placesToggle',
  'cross', 'sense', 'readout', 'scaleSlider', 'starMap', 'mapReset', 'objectPick',
  'atlasHow', 'launch', 'restart', 'routeRange', 'tryMile', 'flySwitch', 'whyScale',
  'launchPing', 'useGarden', 'returnGarden', 'backFly', 'data-tab', 'data-do',
  'data-place', 'data-preset', 'data-view', 'data-size', 'data-pick', 'data-skip',
  'data-body', 'data-to', 'data-rate'
];
let $, doc, win, game, click, input, key, tick, pointer;
before(async () => {
  ({$,doc,win,game,click,input,key,tick,pointer} = await boot());
});

const all = selector => Array.from(doc.querySelectorAll(selector));
// Make newly added dynamic controls visible in the regression report.
const choices = (parent, field, expected) => {
  const actual=all(parent+' [data-'+field+']').map(el=>el.dataset[field]).sort();
  assert.deepEqual(actual,expected.map(String).sort(),'Update '+field+' controls and test each new option');
};
const find = selector => {
  const node = doc.querySelector(selector);
  assert.ok(node, 'Missing control ' + selector);
  return node;
};
const press = selector => {
  const el = find(selector);
  assert.ok(!el.closest('[hidden]'), 'Hidden control ' + selector);
  assert.ok(!el.disabled, 'Disabled control ' + selector);
  click(el);
};
const action = id => press('[data-do="' + id + '"]');
const place = idx => {
  if (find('[data-place="' + idx + '"]').closest('#placeList[hidden]')) press('#placesToggle');
  press('[data-place="' + idx + '"]');
};
const title = () => find('#contents h2').textContent;
const page = expected => {
  assert.ok($('panel').open);
  assert.equal($('panel').dataset.page,expected);
  assert.equal(find('#tabs .sel').dataset.tab, expected === 'info' ? 'guide' : expected);
};
const tab = name => {
  press('[data-tab="' + name + '"]');
  page(name);
};
const openPlaces = () => {
  if (!$('panel').open) press('#guide');
  tab('guide');
};
const info = i => {
  openPlaces();
  action('info' + i);
  page('info');
  assert.equal(title(), game.sites[i].name);
};
const tapKey = code => { key(code); key(code,'keyup'); };
const frame = () => tick(.05);
function snapshot(){
  return [game.mode, game.size, ...game.p.toArray(), game.dist, game.tripMeters];
}
function walk(){
  key('KeyW');
  tick(.24);
  key('KeyW','keyup');
  tick(.06);
}
beforeEach(() => {
  if ($('spacePanel').open) press('#returnGarden');
  if ($('panel').open) press('#closePanel');
  place(12);
  press('#humanEnd');
  if (game.size !== 1750 && !$('free').hidden) press('#free');
  place(12);
  if(game.first) press('#change');
  frame();
  assert.deepEqual([game.target,game.mode,game.size,game.first],[12,'human',1750,false]);
});

test('Explore tabs, close, keyboard shortcuts and modal input isolation', () => {
  press('#guide');
  page('explore');
  choices('#tabs','tab',['explore','guide','map','scale','help']);
  const start=snapshot();
  for (const name of ['guide','map','scale','help','explore']) tab(name);
  for (const code of ['KeyW','Digit3','KeyK','KeyV','KeyJ']) tapKey(code);
  frame();
  assert.deepEqual(snapshot(),start);
  assert.equal(game.first,false);
  assert.equal(game.trip,null);
  assert.equal($('spacePanel').open,false);
  press('#closePanel');
  assert.equal($('panel').open,false);
  for (const [code,which] of [['KeyG','explore'],['KeyM','map'],['KeyX','scale'],['KeyH','help'],['Escape','help']]){
    tapKey(code);
    page(which);
    press('#closePanel');
  }
  press('#guide');
  $('panel').dispatchEvent(new win.MouseEvent('click',{bubbles:true,clientX:-20,clientY:-20}));
  assert.equal($('panel').open,false,'tapping outside the dialog closes it');
});

test('All eight Explore chapters load the correct experience and advance the guided step', () => {
  const runChapter = i => {
    if (!$('panel').open) press('#guide');
    else tab('explore');
    assert.equal(all('#tour button.chapter').length,8);
    assert.equal(find('#tour [aria-current="step"]').dataset.do,'tour'+i);
    action('tour'+i);
    frame();
    assert.equal($('panel').open,i===1);
  };
  runChapter(0);
  assert.equal(game.trip.to,.01);
  assert.equal(game.target,12);
  assert.match($('journeyText').textContent,/Pause/);
  runChapter(1);
  page('map');
  assert.equal($('objectPick').value,'beacon');
  assert.equal(find('#atlas [data-size][aria-pressed=true]').dataset.size,'0.01');
  runChapter(2);
  assert.deepEqual([game.target,game.mode,game.first],[4,'human',false]);
  assert.equal(game.groundView.i,4);
  runChapter(3);
  assert.deepEqual([game.target,game.mode,game.lesson],[10,'crawl',true]);
  runChapter(4);
  assert.deepEqual([game.target,game.mode,game.air],[11,'fly',true]);
  assert.equal(game.run.time,0);
  runChapter(5);
  assert.deepEqual([game.mode,game.sensing,$('signal').hidden],['cell',true,false]);
  assert.match($('signalValue').textContent,/^\d+%$/);
  press('#sense');
  assert.equal(game.sensing,false);
  runChapter(6);
  assert.deepEqual([game.target,game.mode,game.onStepVisit,game.pace],[12,'crawl',true,10]);
  runChapter(7);
  assert.ok($('spacePanel').open);
  assert.match($('observer').textContent,/Beetle/);
  press('#returnGarden');
  press('#guide');
  assert.equal(find('#tour [aria-current="step"]').dataset.do,'tour0');
});

test('The landmark drawer and all field guide entries visit the same 14 landmarks without earning travel',()=>{
  assert.equal(game.sites.length,14);
  assert.ok($('placeList').hidden);
  tapKey('KeyP');
  assert.equal($('placesToggle').getAttribute('aria-expanded'),'true');
  tapKey('Escape');
  assert.ok($('placeList').hidden);
  assert.ok(!$('panel').open);
  const start=[game.dist,game.tripMeters];
  openPlaces();
  assert.equal(all('#contents .place').length,game.sites.length);
  press('#closePanel');
  assert.equal(all('#places [data-place]').length,game.sites.length);
  for (let i=0;i<game.sites.length;i++){
    place(i);
    assert.equal(game.target,i);
    assert.equal($('placesToggle').getAttribute('aria-expanded'),'false');
    assert.equal(find('#places .chosen').dataset.place,String(i));
    const spot=game.p.toArray();
    info(i);
    assert.match($('contents').textContent,/Direct distance/);
    action('go'+i);
    assert.equal($('panel').open,false);
    assert.equal(game.target,i);
    assert.deepEqual(game.p.toArray(),spot);
  }
  assert.deepEqual([game.dist,game.tripMeters],start);
  openPlaces();
  action('go0');
  assert.equal(game.target,0);
});

test('Every scenic landmark supports Overview and a return to body view',()=>{
  for (const i of [5,6,7,8,9,11,12,13]){
    info(i);
    action('overview'+i);
    assert.ok(!$('panel').open);
    assert.equal(game.frame,i);
    assert.ok(game.wide>0);
    const start=snapshot();
    frame();
    assert.ok(!$('readout').hidden);
    press(i%2?'#readout':'#normal');
    assert.equal(game.wide,0);
    assert.equal(game.frame,-1);
    assert.deepEqual(snapshot(),start);
  }
});

test('Tracking, clearing tracking, camera settings and interacting through landmark details',()=>{
  const start=snapshot();
  info(9);
  action('track9');
  assert.equal(game.target,9);
  assert.deepEqual(snapshot(),start);
  info(9);
  assert.match(find('[data-do="track9"]').textContent,/Stop tracking/);
  action('track9');
  assert.equal(game.target,-1);
  place(12);
  frame();
  press('#readout');
  page('info');
  assert.equal(title(),'House');
  action('act');
  assert.ok(!$('panel').open);
  assert.ok(game.found.has(12));
  assert.ok(JSON.parse(win.localStorage.getItem('smallInfinityExplored')).includes(12));
  info(12);
  assert.match($('contents').textContent,/Discovered/);
  tab('help');
  action('unpin');
  assert.equal(game.target,-1);
  for(const expected of [true,false]){
    press('#helpBtn');
    action('view');
    assert.equal(game.first,expected);
    assert.equal($('panel').open,false);
  }
});

test('Help starts the crossing, toggles the sensor, resets the experiment and returns to the leaf',()=>{
  press('#helpBtn');
  page('help');
  action('go10');
  frame();
  assert.equal(game.lesson,true);
  assert.equal(game.mode,'crawl');
  assert.match($('readout').textContent,/Climb over/);
  const start=game.p.toArray();
  press('#sense');
  assert.ok(game.sensing && !$('signal').hidden && $('atlasDock').hidden);
  press('#sense');
  assert.ok(!game.sensing && $('signal').hidden && !$('atlasDock').hidden);
  walk();
  assert.notDeepEqual(game.p.toArray(),start);
  press('#cross');
  assert.deepEqual(game.p.toArray(),start);
  press('#helpBtn');
  action('go0');
  assert.equal(game.target,0);
  assert.equal(game.lesson,false);
});


test('Scale shows the live trip, all presets and custom distances without modifying the garden',()=>{
  walk();
  assert.ok(game.dist>0 && game.tripMeters>0);
  const start=snapshot();
  press('#meter');
  page('scale');
  assert.equal(find('#presets .sel').dataset.preset,'0');
  const actual=$('result').textContent;
  const presets=[['1','1 in'],['2','49.2 ft'],['3','1.4 mi'],['4','1 mi'],['5','24,900.9 mi']];
  assert.equal(all('#presets [data-preset]').length,6);
  for (const [i,distance] of presets){
    press('[data-preset="'+i+'"]');
    assert.equal(find('#presets .sel').dataset.preset,i);
    assert.equal($('scaleSlider').getAttribute('aria-valuetext'),distance+' corresponds to '+distance);
  }
  input('#scaleSlider','0');
  assert.equal(all('#presets .sel').length,0);
  assert.equal($('scaleSlider').getAttribute('aria-valuetext'),'3.3 ft corresponds to 3.3 ft');
  for(const title of ['Human','Fairyfly','Beetle','Cell','Bacterium'])assert.ok($('durations').textContent.includes(title));
  assert.equal(all('#durations .pair').length,11);
  press('[data-preset="0"]');
  assert.equal($('result').textContent,actual);
  assert.deepEqual(snapshot(),start);
  tab('help');
  action('zero');
  assert.equal(game.dist,0);
  assert.equal(game.tripMeters,0);
  openPlaces();
  action('scale');
  page('scale');
  press('[data-preset="0"]');
  assert.equal($('scaleSlider').getAttribute('aria-valuetext'),'0 ft corresponds to 0 ft');
  action('light');
  assert.ok(game.sensing && !$('panel').open);
  press('#change');
  press('#meter');
  action('go10');
  assert.equal(game.lesson,true);
});

const selected = (name,value) => {
  assert.equal(find('#atlas [data-'+name+'][aria-pressed=true]').dataset[name],String(value));
  assert.equal(all('#atlas [data-'+name+'][aria-pressed=true]').length,1);
};
const picked = value => {
  assert.equal($('objectPick').value,value);
  assert.equal($('stats').dataset.key,value);
};
test('Atlas switches between all four map extents and five preview sizes without moving the player',()=>{
  const start=snapshot();
  press('#map');
  page('map');
  choices('#atlas','view',['ground','leaf','sky','yard']);
  choices('#atlas','size',[1750,.5,.338,.01,.001]);
  choices('.spaceCompare','pick',['moon','mars','sun','proxima']);
  choices('#atlas','skip',[-1,1]);
  selected('view','yard');
  picked('12');
  for(const [view,object] of [['ground','4'],['leaf','4'],['sky','moon'],['yard','12']]){
    press('[data-view="'+view+'"]');
    selected('view',view);
    picked(object);
    assert.ok($('mapKey').textContent.length>0);
  }
  const byBody=new Set();
  for(const size of ['0.5','0.338','0.01','0.001','1750']){
    press('[data-size="'+size+'"]');
    selected('size',size);
    assert.equal($('mapReset').hidden,size==='1750');
    byBody.add($('spotlight').textContent);
    assert.deepEqual(snapshot(),start);
  }
  assert.equal(byBody.size,5);
  press('[data-size="0.5"]');
  press('#mapReset');
  selected('size',1750);
  assert.match($('bodyNote').textContent,/Your size/);
  press('#atlasHow summary');
  assert.equal($('atlasHow').open,true);
  press('#atlasHow summary');
  assert.equal($('atlasHow').open,false);
  press('#closePanel');
  assert.deepEqual(snapshot(),start);
});

test('Atlas destination menu, next, previous, map hit testing, landmark details and Visit',()=>{
  press('#map');
  const choices=all('#objectPick option');
  assert.equal(choices.length,22);
  for(const option of choices){
    input('#objectPick',option.value,'change');
    picked(option.value);
    assert.ok($('stats').textContent.includes('Body lengths'));
    assert.ok($('objectKind').textContent);
  }
  press('[data-skip="1"]');
  picked(choices[0].value);
  press('[data-skip="-1"]');
  picked(choices.at(-1).value);
  press('[data-view="sky"]');
  picked('moon');
  // A CSS-scaled canvas at non-zero page coordinates. Tap the Sun, then
  // far outside the map. The second tap must leave the selection alone.
  const c=$('starMap');
  c.getBoundingClientRect=()=>({left:10,top:40,width:240,height:240});
  const tap=(clientX,clientY)=>c.dispatchEvent(new win.MouseEvent('click',{bubbles:true,clientX,clientY}));
  tap(148,223);
  picked('sun');
  tap(11,41);
  picked('sun');
  press('[data-view="ground"]');
  press('#stats [data-do="info4"]');
  page('info');
  assert.equal(title(),game.sites[4].name);
  tab('map');
  input('#objectPick','6','change');
  press('#stats [data-do="go6"]');
  assert.ok(!$('panel').open);
  assert.equal(game.target,6);
});

test('Space comparison rows, rotating world previews, cross-links and Proxima journey',t=>{
  const render=t.mock.method(globalThis.MockScreen.prototype,'render');
  press('#cosmicKey');
  page('map');
  selected('size',.01);
  selected('view','sky');
  assert.equal($('compareKind').textContent,'Cell trip');
  assert.equal($('match-moon').textContent,'1.4 mi');
  const original=$('match-mars').textContent;
  press('[data-size="0.5"]');
  assert.equal($('compareKind').textContent,'Fly trip');
  assert.notEqual($('match-mars').textContent,original);
  for (const [destination,landmark] of [['moon','beacon'],['mars','summit'],['sun','island']]){
    press('.spaceCompare [data-pick="'+destination+'"]');
    picked(destination);
    assert.equal($('match-'+destination).parentElement.getAttribute('aria-pressed'),'true');
    press('#stats .chartLink');
    picked(landmark);
    const canvas=find('#farArt canvas');
    assert.match(canvas.getAttribute('aria-label'),/3D model/);
    const draw=render.mock.calls.at(-1);
    assert.equal(draw.this.domElement,canvas);
    const model=draw.arguments[0].children.find(obj=>obj.isGroup);
    assert.equal(model.rotation.y,0);
    for (const key of ['ArrowLeft','ArrowRight']){
      const event=new win.KeyboardEvent('keydown',{key,code:key,bubbles:true,cancelable:true});
      canvas.dispatchEvent(event);
      assert.ok(event.defaultPrevented,'model consumes rotation keys');
      if(key==='ArrowLeft')assert.ok(model.rotation.y<0);
    }
    assert.equal(model.rotation.y,0);
    const touch=(event,clientX)=>pointer(canvas,event,{pointerId:17,clientX});
    touch('pointerdown',40);
    touch('pointermove',110);
    const angle=model.rotation.y;
    assert.ok(angle>0);
    touch('pointerup',110);
    touch('pointermove',200);
    assert.equal(model.rotation.y,angle,'releasing a drag stops rotation');
    press('#stats .chartLink');
    picked(destination);
  }
  press('.spaceCompare [data-pick="proxima"]');
  picked('proxima');
  press('[data-do="voyage"]');
  assert.ok(!$('panel').open && $('spacePanel').open);
  assert.equal($('destination').textContent,'Proxima Centauri');
  press('#backFly');
  assert.ok(!$('spacePanel').open);
});


const selectSpace = (data,value) => {
  const form='#spacePanel [data-'+data;
  press(form+'="'+value+'"]');
  const pressed=all(form+'][aria-pressed="true"]');
  assert.equal(pressed.length,1);
  assert.equal(pressed[0].dataset[data],String(value));
};
const openSpace = () => {
  tapKey('KeyJ');
  assert.ok($('spacePanel').open);
  assert.ok(!$('panel').open);
};
test('Space journeys follow the current garden body. All travelers and destinations are independently selectable',()=>{
  const sizes=[['human','Human'],['fly','Fairyfly'],['crawl','Beetle'],['cell','Cell'],['micro','Bacterium']];
  for (const [body,name] of sizes){
    if(body==='micro')press('#cellEnd');
    else press('[data-mode="'+body+'"]');
    openSpace();
    assert.equal(find('#crewTabs [aria-pressed=true]').dataset.body,body);
    assert.ok($('observer').textContent.startsWith(name));
    assert.equal($('flySwitch').hidden,body!=='fly');
    press('#returnGarden');
  }
  const start=snapshot();
  openSpace();
  choices('#worldTabs','to',[0,1,2]);
  choices('#crewTabs','body',sizes.map(([key])=>key));
  choices('#speeds','rate',[0,1,2]);
  const routes=new Set();
  for(const [to,destination] of ['Moon','Mars','Proxima Centauri'].entries()){
    selectSpace('to',to);
    assert.equal($('destination').textContent,destination);
    assert.equal(JSON.parse(win.localStorage.getItem('voyages')).index,to);
    assert.equal($('percent').textContent,'0%');
    for(const [body,name] of sizes){
      selectSpace('body',body);
      assert.ok($('observer').textContent.startsWith(name));
      assert.equal($('asBody').textContent,name+' travels');
      assert.equal($('flySwitch').hidden,body!=='fly');
      routes.add($('groundRoute').textContent);
      assert.deepEqual(snapshot(),start);
    }
  }
  assert.equal(routes.size,15);
  selectSpace('to',0);
  selectSpace('body','fly');
  assert.match($('observer').textContent,/flying/);
  const duration=$('days').textContent;
  press('#flySwitch');
  assert.match($('observer').textContent,/walking/);
  assert.notEqual($('days').textContent,duration);
  press('#flySwitch');
  assert.equal($('days').textContent,duration);
  press('#tryMile');
  assert.match($('previewGround').textContent,/^1 mi /);
  const part=$('percent').textContent;
  const mile=$('previewGround').textContent;
  selectSpace('body','cell');
  assert.notEqual($('percent').textContent,part);
  assert.equal($('previewGround').textContent,mile);
  assert.equal($('groundRoute').textContent,'1.4 mi');
  press('#backFly');
  assert.ok(!$('spacePanel').open);
  assert.deepEqual(snapshot(),start);
});

test('Space preview supports rates, scrub, launch, pause, resume, arrival, replay, reset and a real-time light pulse',()=>{
  const start=snapshot();
  openSpace();
  selectSpace('to',0);
  selectSpace('body','cell');
  selectSpace('rate',0);
  frame();
  assert.match($('clockInfo').textContent,/Real time/);
  selectSpace('rate',1);
  frame();
  assert.match($('clockInfo').textContent,/1 day/);
  selectSpace('rate',2);
  input('#routeRange',50000);
  assert.equal($('percent').textContent,'50%');
  assert.ok($('routeRange').getAttribute('aria-valuetext').includes('50%'));
  assert.equal($('launch').textContent,'Continue');
  press('#launch');
  tick(1);
  assert.equal($('launch').textContent,'Pause');
  assert.ok(+$('routeRange').value>50000);
  press('#launch');
  frame();
  const held=$('routeRange').value;
  tick(.6);
  assert.equal($('routeRange').value,held);
  assert.equal($('launch').textContent,'Continue');
  input('#routeRange',99900);
  press('#launch');
  tick(.35);
  assert.equal($('percent').textContent,'Arrived');
  assert.ok($('launchPing').disabled);
  assert.equal($('launch').textContent,'Replay');
  press('#launch');
  tick(.5);
  assert.ok(+$('routeRange').value>0 && +$('routeRange').value<5000);
  press('#restart');
  assert.equal($('routeRange').value,'0');
  assert.equal($('launch').textContent,'Play preview');
  press('#whyScale summary');
  assert.ok($('whyScale').open);
  assert.ok(!$('launchPing').disabled);
  press('#launchPing');
  tick(.4);
  assert.match($('pingTime').textContent,/Signal arrives/);
  tick(1.2);
  assert.match($('pingTime').textContent,/Received after 1\.3 s/);
  press('#whyScale summary');
  assert.ok(!$('whyScale').open);
  press('#returnGarden');
  assert.deepEqual(snapshot(),start);
});

test('Saved garden travel earns credit only for real movement and survives a meter reset',()=>{
  walk();
  openSpace();
  selectSpace('to',0);
  assert.ok(!$('useGarden').disabled);
  press('#useGarden');
  const log=$('logbook').textContent;
  const travel=$('previewSpace').textContent;
  const before=JSON.parse(win.localStorage.getItem('voyages')).earned;
  assert.ok(before>0);
  press('#tryMile');
  assert.notEqual($('previewSpace').textContent,travel);
  press('#returnGarden');
  press('#helpBtn');
  action('zero');
  place(13);
  openSpace();
  press('#useGarden');
  assert.equal($('logbook').textContent,log);
  assert.equal($('previewSpace').textContent,travel);
  assert.equal(JSON.parse(win.localStorage.getItem('voyages')).earned,before);
  press('#backFly');
});

