// Run with node test/contacts.test.mjs. Only texture painting is stubbed.
// Collision queries use the same high-resolution meshes as the browser.
import assert from 'node:assert/strict';
import * as T from '../dist/small-infinity/play/three.module.js';
import {makeHorizon} from '../dist/small-infinity/play/horizon.js';
import {buildGarden,floorAt} from '../dist/small-infinity/play/garden.js';
import {makeSolids} from '../dist/small-infinity/play/solids.js';
import {makeClimber} from '../dist/small-infinity/play/climb.js';
import {carX,carZ} from '../dist/small-infinity/play/land.js';

const image=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
const gradient=()=>({addColorStop(){}});
const ctx=new Proxy({
 getImageData:(x,y,w,h)=>image(w,h),createImageData:image,
 createLinearGradient:gradient,createRadialGradient:gradient,measureText:()=>({width:10})
},{get:(o,k)=>o[k]||(()=>{})});
global.document={createElement:()=>({getContext:()=>ctx})};
global.innerHeight=1080;
T.CubeCamera.prototype.update=()=>{};
const scene=new T.Scene(),garden=buildGarden(scene,null,{value:0});
const yard=makeHorizon(scene,garden.softness);
const figures=Object.fromEntries(yard.figures.map((g,i)=>[30+i,g]));
const world=makeSolids({...yard.surfaces,...garden.parts,24:yard.verge,...figures},yard.closeDetails);
const p=new T.Vector3();
function fly(dx,dy,dz,air){
 const hit=world.solve(p,p.x+dx,p.y+dy,p.z+dz,air,.125,.22,'fly',.5);
 p.copy(hit.position);return hit
}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.00001,actual+' != '+expected);

// Strike from ground level, hold against the visible face, then back out.
for(const [id,x,z] of [[5,54,57],[6,-10,-49],[7,-135,-59],[8,620,-1973],
 [9,3900,-4681],[9,3800,-3400],[11,carX-1360,carZ+854],[12,-6400,-7296],[13,9600,1164]]){
 for(const [size,r] of [[.5,.125],[.01,.005],[.001,.0005]]){
  const move=dz=>world.solve(p,p.x,p.y,p.z+dz,false,r,size*.44,size===.5?'fly':'cell',size);
  p.set(x,-5,z);
  assert.ok(!world.blocked(x,-5,z,r));
  let h;
  for(let i=0;i<2400;i++){
   h=move(z===-3400?-24:-.032);
   p.copy(h.position);
   if(h.wall!==-1)break
  }
  assert.equal(h.wall,id,'Contact at '+[x,z,size]);
  const edge=p.z;
  near(move(-.001).position.z,edge);
  assert.ok(move(.1).position.z>edge+.09,'Reverse at '+id)
 }
}
// A straight drop from above must hit the highest panel immediately.
for(let x=-2090;x<=2100;x+=48)for(let z=-542;z<=542;z+=41){
 const y=world.surface(carX+x,carZ+z);
 assert.ok(y>770);
 p.set(carX+x,y+2,carZ+z);
 assert.equal(fly(0,-24,0,true).air,false);
 near(p.y,y)
}
for(const x of [-700,0,1900]){
 const height=world.surface(carX+x,carZ+100);
 p.set(carX+x,height+.1,carZ+100);
 fly(0,-.08,0,true);
 assert.equal(fly(0,-.08,0,true).air,false);
 near(p.y,height);
 for(let i=0;i<300;i++){
  const step=fly(-.03,0,0,false);
  assert.equal(step.wall,-1);assert.equal(step.air,false);
  near(p.y,world.surface(p.x,p.z))
 }
 assert.ok(world.fits(p.x,p.y,p.z,.005,'cell',.01));
 assert.ok(world.fits(p.x,p.y,p.z,.125,'fly',.5));
 assert.ok(fly(0,.1,0,true).air&&p.y>world.surface(p.x,p.z))
}
// Glancing passes test the feet as well as the raised body.
let seed=45;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(const [d,range] of [[24,6],[.08,.02],[.5,.15]])for(let i=0;i<10000;i++){
 const x=carX-2050+random()*4150,z=carZ-550+random()*1100;
 p.set(x,world.surface(x,z)+.001+random()*range,z);
 const angle=random()*Math.PI*2,dy=d*(random()-.65);
 for(let j=0;j<3;j++){
  const hit=fly(d*Math.cos(angle),dy,d*Math.sin(angle),true);
  assert.ok(p.y>=world.surface(p.x,p.z)-.0001,'Panel penetration at '+p.toArray());
  if(!hit.air||hit.wall!==-1)break
 }
}
// Real openings remain navigable. A larger body needs adequate clearance.
for(const [x,z] of [[carX,carZ],[0,-2600]]){
 assert.equal(world.surface(x,z,-5),-5);
 assert.ok(world.fits(x,-5,z,.125,'fly',.5));
 assert.ok(!world.fits(x,-5,z,189,'human',1750))
}
p.set(carX,-5,carZ);
assert.equal(fly(0,250,0,true).wall,11);
assert.ok(p.y>174&&p.y<175);
assert.ok(fly(0,-20,0,true).position.y<155);
const grip=makeClimber({...yard.surfaces,4:garden.coin},floorAt);
for(const [id,x,z] of [[8,620,-1975],[9,3900,-4681],[11,carX-1360,carZ+854],[12,-6400,-7297],[13,9600,1163]]){
 grip.reset();p.set(x,-5,z);
 for(let i=0;i<15000&&p.y<60;i++){
  const step=grip.step(p,0,-.022,.022,.338);
  if(step===null)p.z-=.022;
  else assert.ok(step>0)
 }
 assert.equal(grip.id,id);assert.ok(p.y>=60)
}
console.log('Landmark contact, car surfaces, growth and climbing checks passed.');
