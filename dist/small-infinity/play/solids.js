import {Box3,Vector3,Matrix4} from './three.module.js';
import {surfaceIndex} from './landmark-geometry.js';
import {soilAt} from './garden.js';

const {min,max,abs,hypot}=Math;
const v=()=>new Vector3(),down=new Vector3(0,-1,0),up=new Vector3(0,1,0);
const skin=1e-7; // mm, a ten-thousandth of the smallest playable body
const terrain=(x,z)=>max(abs(x),abs(z))<48?soilAt(x,z):-5;

// All bodies use one world-space mesh index. A surface can have several
// layers (e.g. tread, wheel arch and roof), each accessible from outside.
// The player's reference point is the bottom of its feet, even in flight.
export function makeSolids(groups,patches=[]){
 const zones=[],animated=[];
 const normal=v(),probe=v(),hit=v(),local=v(),axis=v(),contact=v(),motion=v(),start=v(),end=v();
 for(const [key,group] of Object.entries(groups)){
  const id=Number(key);
  group.updateWorldMatrix(true,true);
  const box=new Box3().setFromObject(group),zone={id,group,box};
  zones.push(zone);
  if(id===0||id===1||id===3){
   // Keep the same triangle index while the seed, beetle and drop move.
   zone.index=surfaceIndex(group);
   zone.rest=group.matrixWorld.clone();zone.original=box.clone();
   zone.toRest=new Matrix4();zone.toWorld=new Matrix4();
   animated.push(zone)
  }
 }
 // The patches are transformed copies of a single detailed mesh. One
 // shared index avoids keeping nine copies of the triangles in memory.
 if(patches.length){
  const group=patches[0];
  group.updateWorldMatrix(true,true);
  for(const g of patches){
   g.updateWorldMatrix(true,true);
   const toRest=g.matrixWorld.clone().invert().premultiply(group.matrixWorld);
   zones.push({id:25,group,box:new Box3().setFromObject(g),toRest,toWorld:toRest.clone().invert()})
  }
 }
 function update(){
  for(const a of animated){
   a.group.updateWorldMatrix(true,false);
   a.toRest.copy(a.group.matrixWorld).invert().premultiply(a.rest);
   a.toWorld.copy(a.toRest).invert();
   a.box.copy(a.original).applyMatrix4(a.toWorld)
  }
 }
 const index=a=>a.index||(a.index=surfaceIndex(a.group));
 function castOne(a,p,u,d,n){
  const shape=index(a);
  if(!shape.cast)return Infinity;
  if(!a.toRest)return shape.cast(p,u,d,n);
  local.copy(p).applyMatrix4(a.toRest);
  axis.copy(p).addScaledVector(u,d).applyMatrix4(a.toRest).sub(local);
  const length=axis.length();
  if(length<1e-10)return Infinity;
  const dist=shape.cast(local,axis.multiplyScalar(1/length),length,n);
  if(n&&dist<Infinity)n.transformDirection(a.toWorld);
  return dist*d/length
 }
 function surface(x,z,hi=1e6){
  let top=terrain(x,z);
  hi+=skin;
  for(const a of zones){
   const {min:l,max:h}=a.box;
   if(x<l.x-skin||x>h.x+skin||z<l.z-skin||z>h.z+skin||h.y<top||l.y>hi)continue;
   if(a.toRest){
    const from=min(hi,h.y+skin);
    if(from<=top)continue;
    const d=castOne(a,probe.set(x,from,z),down,from-top);
    top=max(top,from-d)
   }else{
    const shape=index(a);
    if(shape.height)top=shape.height(x,z,top,hi)
   }
  }
  return top
 }
 let touched=-1;
 function cast(p,u,length,out){
  let nearest=Infinity;
  const x=p.x+u.x*length,y=p.y+u.y*length,z=p.z+u.z*length;
  const xmin=min(x,p.x)-skin,xmax=max(x,p.x)+skin,ymin=min(y,p.y)-skin,ymax=max(y,p.y)+skin,zmin=min(z,p.z)-skin,zmax=max(z,p.z)+skin;
  for(const a of zones){
   const {min:l,max:h}=a.box;
   if(xmax<l.x||xmin>h.x||ymax<l.y||ymin>h.y||zmax<l.z||zmin>h.z)continue;
   const d=castOne(a,p,u,min(nearest,length),out?contact:null);
   if(d<nearest){
    nearest=d;touched=a.id;if(out)out.copy(contact)
   }
  }
  return nearest
 }
 // Reject only motion INTO a wall. A resting foot on a slope, a reverse
 // step and an ascent parallel to a wall must always be free to move.
 function overlap(c,r,dir,allowSlope){
  for(const a of zones){
   const {min:l,max:h}=a.box;
   if(c.x+r<l.x||c.x-r>h.x||c.y+r<l.y||c.y-r>h.y||c.z+r<l.z||c.z-r>h.z)continue;
   const dist=a.toRest?index(a)(local.copy(c).applyMatrix4(a.toRest),r*1.6,hit):index(a)(c,r,hit);
   if(!Number.isFinite(dist))continue;
   if(a.toRest)hit.applyMatrix4(a.toWorld);
   normal.subVectors(c,hit);
   const gap=normal.length();
   if(gap>=r-skin||allowSlope&&normal.y>gap*(a.id===25?0:.54))continue;
   if(dir&&gap>skin&&dir.dot(normal)>=-gap*.00001)continue;
   touched=a.id;return true
  }
  return false
 }
 function blocked(x,y,z,r){
  return overlap(probe.set(x,y+r,z),r,null,true)
 }
 function fits(x,y,z,r,mode,size){
  // A table or the chassis can be thinner than the gaps between body
  // samples. Check the whole vertical interval before accepting a resize.
  const height=mode==='human'?size:2*r;
  if(cast(probe.set(x,y+skin*3,z),up,height)<Infinity)return false;
  if(mode!=='human')return !blocked(x,y,z,r);
  return !overlap(probe.set(x,y+size*.115+r,z),r,null,false)
   &&!overlap(probe.set(x,y+size*.39,z),r,null,false)
   &&!overlap(probe.set(x,y+size*.56,z),r,null,false)
   &&!overlap(probe.set(x,y+size*.73,z),r,null,false)
   &&!overlap(probe.set(x,y+size*.91,z),r*.8,null,false)
 }
 const vertical=v(),result={position:v(),air:false,wall:-1,edge:false};
 // Sweep each segment first, including fast-forward and low-frame-rate
 // motion. End-cap tests retain a body-sized clearance at corners and slits.
 function sweep(p,finish,offset,r,walking,nose=0,foot=true){
  start.set(p.x,p.y+offset,p.z);
  end.set(finish.x,finish.y+offset,finish.z);
  if(walking){
   // Horizontal sweep at the higher tread, never through the riser.
   start.y=end.y=max(start.y,end.y)
  }
  motion.subVectors(end,start);
  const d=motion.length();
  if(d<1e-10)return 1;
  motion.multiplyScalar(1/d);
  // The fly's head extends in front of the thorax. Preserve lateral
  // clearance without lifting its feet off a sloping landing surface.
  const extension=nose*hypot(motion.x,motion.z);
  const wall=cast(start,motion,d+3*(r+extension),normal);
  if(wall<Infinity&&!(normal.y>.54&&wall>=d-skin)){
   const incidence=max(1/3,-normal.dot(motion));
   const margin=r+(abs(normal.y)<.54?extension:0);
   if(wall<d+margin/incidence)return max(0,min(1,(wall-margin/incidence-skin)/d))
  }
  if(!overlap(end,r,motion,foot))return 1;
  // At a grazing hit, locate the first point with enough clearance.
  let lo=0,hi=1,id=touched;
  for(let j=0;j<12;j++){
   const k=(lo+hi)*.5;
   if(overlap(probe.copy(start).lerp(end,k),r,motion,foot)){hi=k;id=touched}
   else lo=k
  }
  touched=id;return lo
 }
 function solve(p,x,y,z,air,r,step,mode,size){
  result.edge=false;result.wall=-1;result.air=air;
  const out=result.position.set(x,y,z),fly=mode==='fly';
  const ground=surface(x,z,p.y+(air?0:step));
  const drop=p.y-ground>step+skin;
  if(!air){
   if(!drop)out.y=ground;
   else if(fly)result.air=true;
   else result.edge=true
  }else if(y<=ground+skin&&y<=p.y){
   out.y=ground;result.air=false
  }
  const horizontal=x!==p.x||z!==p.z;
  // Straight descents use the full column at the foot point. A sloping
  // hood or glass panel may touch the body sphere before the feet land.
  if(air&&!horizontal&&y<=p.y)return result;
  // A diagonal flight can meet the roof even if the end is beyond it.
  // The foot ray takes precedence over the body at a landing.
  if(air&&horizontal){
   start.copy(p);start.y+=skin;
   motion.set(x-p.x,y-p.y,z-p.z);
   const d=motion.length(),t=cast(start,motion.normalize(),d,normal);
   if(t<Infinity){
    if(normal.y>.54){
     // Shallow lift into an upslope can touch with the feet even when
     // the body clears it. Continue rising from the actual contact.
     out.copy(start).addScaledVector(motion,t);
     out.y=max(out.y,surface(out.x,out.z,out.y+skin));
     if(y>p.y){out.y=max(out.y,y);result.air=true}
     else result.air=false
    }else{
     // A low sill or a steep lip can intersect only the foot ray.
     out.copy(start).addScaledVector(motion,max(0,t-2*skin));
     result.air=true;result.wall=touched
    }
   }
  }
  let f=1,id=-1;
  const check=(height,radius)=>{
   const k=sweep(p,out,height,radius,!air,fly?r:0,mode!=='human');
   if(k<f){f=k;id=touched}
  };
  if(mode==='human'){
   // Knees clear a standard stair. Torso and head cannot cross an eave.
   check(step+r,r);check(size*.39,r);check(size*.56,r);check(size*.73,r);check(size*.91,r*.8)
  }else check(r,r);
  if(f<1){
   out.lerpVectors(p,out,f);result.wall=id;result.edge=false;
   if(air){
    result.air=true;
    // Keep vertical control at a wall, including W + Space and W + C.
    if(horizontal&&abs(y-out.y)>skin){
     const target=vertical.set(out.x,y,out.z);
     const alt=max(y,surface(out.x,out.z,out.y));
     target.y=alt;
     const amount=sweep(out,target,r,r,false);
     out.y+=(alt-out.y)*amount;
     if(abs(out.y-surface(out.x,out.z,out.y))<=skin&&y<=p.y)result.air=false
    }
   }else{
    const floor=surface(out.x,out.z,p.y+step);
    if(abs(floor-p.y)<=step+skin)out.y=floor;
    else out.copy(p);
    result.air=false
   }
  }else if(result.edge)out.copy(p);
  else if(air&&!result.air)out.y=surface(out.x,out.z,out.y+skin);
  return result
 }
 return {surface,blocked,fits,solve,cast,update}
}
