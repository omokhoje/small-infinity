// Follow camera. All distances are kept relative to the live lens so a
// camera spring can't leave the player behind when they change scale.
import {angleDiff} from './steering.js';
const {min,max,abs,exp}=Math;
export function makeRig(){
 let last=0,theta=0,alpha=0,arm=0,height=0,dirty=true,moving=false,profile='';
 const ease=(a,b,k,dt,tolerance)=>{
  const v=b+(a-b)*exp(-k*dt);
  if(abs(v-b)<tolerance)return b;
  moving=true;return v
 };
 function frame(key,yaw,pitch,zoom,feet,lens,scripted,human){
  const now=performance.now();
  const fresh=dirty||profile!==key||!last;
  const dt=max(.001,min(.072,(now-last)*.001));
  last=now;moving=false;profile=key;dirty=false;
  if(fresh||scripted){theta=yaw;alpha=pitch;arm=zoom;height=feet}
  else{
   theta=ease(theta,theta+angleDiff(yaw,theta),29,dt,.0002);
   alpha=ease(alpha,pitch,29,dt,.0002);
   arm=ease(arm,zoom,19,dt,.0005);
   height=human&&abs(feet-height)<.16*lens?ease(height,feet,19,dt,.00004*lens):feet
  }
  return {yaw:theta,pitch:alpha,zoom:arm,feet:height,dt,fresh:fresh||scripted}
 }
 let length=0,tilt=0;
 function incline(climbing,dt,fresh){
  const target=Number(climbing);
  tilt=fresh?target:ease(tilt,target,17,dt,.001);
  return tilt
 }
 function limit(desired,dt,fresh){
  if(fresh||length===0)length=desired;
  else length=ease(length,desired,desired<length?22:6.8,dt,.0007);
  return length
 }
 return {frame,limit,incline,get moving(){return moving},reset(){dirty=true},rotate(a){theta+=a}}
}
