// Walk on the exterior of the solid models. A small support sphere rolls
// around corners. Its center can't pass through the material, and at least
// one contact must remain within leg reach on every substep.
import {Box3,Vector3,Quaternion} from './three.module.js';
import {surfaceIndex as contactIndex} from './landmark-geometry.js';
const V=()=>new Vector3(),Y=new Vector3(0,1,0);
const {min,max,abs,sqrt,hypot}=Math;
export function makeClimber(groups,land){
 const zones=Object.entries(groups).map(([key,group])=>({
  id:Number(key),group,bounds:new Box3().setFromObject(group),nearest:null
 }));
 const up=Y.clone(),basis=new Quaternion(),renderBasis=new Quaternion();
 const test=V(),hit=V(),wall=V(),center=V(),along=V(),heading=V(),next=V(),delta=new Quaternion();
 let contact=null,tilting=false,radius=0;
 // Engage small rolling steps early on long ground approaches.
 const approach={7:9,8:45,9:95,11:48,12:25,13:6};
 function reset(){
  contact=null;up.copy(Y);basis.identity();renderBasis.identity();tilting=false;
 }
 function floor(x,z,id){
  return id===4?land(x,z,-4.11):-5
 }
 function zoneFor(p,d,approaching=true){
  for(const z of zones){
   const b=z.bounds;
   const reach=d+(approaching&&abs(p.y+5)<.00001?(approach[z.id]||0):0);
   if(p.x>b.max.x+reach||p.x<b.min.x-reach||p.z>b.max.z+reach||p.z<b.min.z-reach||p.y>b.max.y+reach||p.y<b.min.y-reach)continue;
   if(!z.nearest)z.nearest=contactIndex(z.group);
   if(z.nearest(p,reach,hit)<=reach)return z
  }
 }
 function nearest(zone,c,limit){
  const dist=zone.nearest(c,limit,hit);
  const height=floor(c.x,c.z,zone.id),h=c.y-height;
  if(h<=limit&&h<dist){
   hit.set(c.x,height,c.z);return h
  }
  return dist
 }
 function rotate(normal){
  if(normal.y>.999999999)normal.copy(Y);
  if(normal.dot(up)<1-1e-14){
   delta.setFromUnitVectors(up,normal);
   basis.premultiply(delta).normalize();
   up.copy(normal);tilting=true
  }
 }
 // A null result delegates ordinary terrain to the existing ground solver.
 // Travel distance is the arc followed, including any vertical part.
 function step(p,dx,dz,span,body){
  const r=radius=body*.55;
  const zone=contact||zoneFor(p,span+2.2*r);
  if(!zone)return null;
  const t=min(span,r*.4),eps=r*.000001;
  along.set(dx,0,dz).applyQuaternion(basis).normalize();
  center.copy(p).addScaledVector(up,r);
  test.copy(center).addScaledVector(along,t);
  const d=nearest(zone,test,r*1.13);
  if(d===Infinity)return contact?0:null;
  const ground=floor(test.x,test.z,zone.id);
  if(!contact&&hit.y<=ground+eps&&abs(test.y-r-ground)<r*.45){
   // The floor supports this step. Keep it small when arriving at a wall.
   if(abs(ground-p.y)>eps)return null;
   p.copy(hit);return t
  }
  if(d<=eps)return contact?0:null;
  next.subVectors(test,hit).normalize();
  const dot=next.dot(up);
  if(dot<-.999995)return 0;
  if(d<r-eps&&dot<.999999){
   // At an inside corner find the first point touching both planes.
   // Keep the center outside BOTH before turning onto the new face.
   let lo=0,hi=t;
   wall.copy(next);
   for(let j=0;j<16;j++){
    const m=(lo+hi)*.5;
    test.copy(center).addScaledVector(along,m);
    const a=nearest(zone,test,r);
    if(a<r-eps*.01){
     hi=m;wall.subVectors(test,hit).normalize()
    }else lo=m
   }
   if(wall.dot(up)<-.999995)return 0;
   test.copy(center).addScaledVector(along,lo);
   next.copy(wall);
   p.copy(test).addScaledVector(next,-r);
  }else{
   p.copy(hit)
  }
  rotate(next);
  const flat=up.y===1&&abs(p.y-floor(p.x,p.z,zone.id))<eps*5;
  if(flat)p.y=floor(p.x,p.z,zone.id);
  contact=flat?null:zone;
  return t
 }
 function flatten(){
  // Re-express heading in the ordinary ground frame on dismount.
  if(contact||basis.w===1||up.y<.99999)return 0;
  heading.set(0,0,-1).applyQuaternion(basis);
  const a=Math.atan2(heading.x,-heading.z);
  renderBasis.multiply(delta.setFromAxisAngle(Y,a));
  basis.identity();return a
 }
 function moveView(dt){
  if(!tilting)return;
  renderBasis.slerp(basis,1-Math.exp(-min(.065,dt)*15));
  if(renderBasis.angleTo(basis)<.001){renderBasis.copy(basis);tilting=false}
 }
 function direction(yaw,view=false){
  heading.set(Math.sin(yaw),0,-Math.cos(yaw)).applyQuaternion(view?renderBasis:basis);
  return hypot(heading.x,heading.z)<.0001?yaw:Math.atan2(heading.x,-heading.z)
 }
 return {step,reset,flatten,moveView,direction,up,basis,renderBasis,
  get turning(){return tilting},get active(){return !!contact},
  get id(){return contact?.id},get radius(){return radius},
  get tilted(){return up.y<.999999||tilting}
 }
}
