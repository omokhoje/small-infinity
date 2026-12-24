import {Box3,Vector3} from './three.module.js';
import {contactIndex} from './contact.js';
import {sites,dew,bug} from './garden.js';
import {people} from './person.js';

const {min,max,hypot,PI,sin}=Math;
const clamp=(v,a,b)=>max(a,min(v,b));
const hit=new Vector3(),other=new Vector3();
const zones=[],cache=new WeakMap();

// Flight and crawling use the same static triangles in world millimeters.
// Only build the tree for a solid when a query first reaches its bounds.
export function surfaceIndex(group){
 let index=cache.get(group);
 if(!index){index=contactIndex(group);cache.set(group,index)}
 return index
}
export function setupLandmarks(surfaces){
 zones.length=0;
 for(const [id,group] of Object.entries(surfaces)){
  group.updateWorldMatrix(true,true);
  zones[id]={group,bounds:new Box3().setFromObject(group)}
 }
}

// Small, deformable features use envelopes for their silhouette. A disc's
// normal need not be vertical (the daisy tips toward the player).
const normal=new Vector3(-.19,.69,.70).normalize(),up=new Vector3(0,1,0);
function disc(p,c,n,r,lo,hi){
 const x=p.x-c.x,y=p.y-c.y,z=p.z-c.z;
 const h=x*n.x+y*n.y+z*n.z;
 const a=x-n.x*h,b=y-n.y*h,d=z-n.z*h;
 const k=r/max(r,hypot(a,b,d)),t=clamp(h,lo,hi);
 hit.set(c.x+a*k+n.x*t,c.y+b*k+n.y*t,c.z+d*k+n.z*t)
}
function oval(p,c,offset,r,h){
 const x=p.x-c.x,y=p.y-c.y-offset,z=p.z-c.z;
 const k=1/max(1,hypot(x/r,y/h,z/r));
 hit.set(c.x+x*k,c.y+offset+y*k,c.z+z*k)
}
// Sample the same curved centerlines as the tubes in buildGarden.
// Each short segment is a capsule, with the flower base resting in soil.
function stem(c,height,lean,bend,r,steps){
 const chain=[];
 for(let j=0;j<steps;j++){
  const a=j/steps,b=(j+1)/steps;
  const start=new Vector3(bend*sin(PI*a),-height*a,lean*a);
  const line=new Vector3(bend*sin(PI*b),-height*b,lean*b).sub(start);
  chain.push({start,line,inv:1/line.lengthSq()})
 }
 return p=>{
  let best=hypot(hit.x-p.x,hit.y-p.y,hit.z-p.z);
  for(const {start,line,inv} of chain){
   other.subVectors(p,c).sub(start);
   other.addScaledVector(line,-clamp(other.dot(line)*inv,0,1));
   const d=other.length();
   if(d-r<best){
    hit.copy(p).addScaledVector(other,r/max(r,d)-1);
    best=max(0,d-r)
   }
  }
 }
}
const flower=sites[2].p.clone().addScaledVector(up,-.6);
const base=flower.clone().addScaledVector(normal,-.76);
const daisyStem=stem(base,base.y+6,-1.9,1.8,.4,10);
const seedStem=stem(sites[3].p,7.12,.93,.36,.14,8);
function gardenFocus(i,p){
 const c=sites[i].p;
 switch(i){
  case 0:oval(p,dew,0,1,.88);break;
  case 1:oval(p,bug,.91,2.91,1.65);break;
  case 2:
   disc(p,flower,normal,7,-.28,.45);
   daisyStem(p);
   break;
  case 3:
   oval(p,c,2,5,2);
   seedStem(p);
   break;
  case 4:disc(p,c,up,9.525,-1.52,0);break
 }
 return hypot(hit.x-p.x,hit.y-p.y,hit.z-p.z)
}

// Distance to the nearest solid surface, not the landmark's map pin.
// Pass a finite limit in the flight loop. No hit leaves out untouched.
export function landmarkFocus(i,p,out,limit=Infinity){
 if(limit<0)return Infinity;
 let distance;
 if(i>=0&&i<=4){
  const c=sites[i].p;
  if(hypot(p.x-c.x,p.y-c.y,p.z-c.z)>limit+15)return Infinity;
  distance=gardenFocus(i,p)
 }else{
  const zone=zones[i];
  if(!zone||zone.bounds.distanceToPoint(p)>limit)return Infinity;
  distance=surfaceIndex(zone.group)(p,limit,hit)
 }
 if(!Number.isFinite(distance)||distance>limit)return Infinity;
 if(out){out.x=hit.x;out.y=hit.y;out.z=hit.z}
 return distance
}

// Standing people aren't map pins. Include their shoes and torso in the
// approach assist without changing which landmark the player is tracking.
const poses=Object.values(people).map(([x,z,a])=>({x,z,c:Math.cos(a),s:Math.sin(a)}));
export function standInDistance(p,limit=Infinity){
 let best=Infinity;
 const h=p.y+5;
 if(h>1750+limit||h< -limit)return best;
 for(const pose of poses){
  const x=p.x-pose.x,z=p.z-pose.z;
  if(x>370+limit||x< -370-limit||z>370+limit||z< -370-limit)continue;
  const u=pose.c*x-pose.s*z,w=pose.s*x+pose.c*z;
  best=min(best,
   hypot(max(0,Math.abs(u)-300),max(0,Math.abs(w)-150),max(0,850-h,h-1420)),
   max(0,hypot(u,w,h-clamp(h,1490,1630))-120));
  for(let sign=-1;sign<=1;sign+=2){
   const along=clamp(h,100,895);
   best=min(best,
    hypot(max(0,Math.abs(u-sign*144)-77),max(0,Math.abs(w-sign*44-49)-148),max(0,-h,h-100)),
    max(0,hypot(u-sign*(144-50*along/895),w-sign*44-9,h-along)-63-.04*along))
  }
 }
 return best>limit?Infinity:best
}
