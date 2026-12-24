// Direction and velocity are in body coordinates. The camera never supplies thrust.
const {sin,cos,min,max,abs,exp,atan2}=Math;
const clamp=v=>min(1,max(-1,v));
function smooth(current,target,dt,attack,release){
 const decay=!target||current*target<0||abs(current)>abs(target);
 const next=target+(current-target)*exp(-dt/(decay?release:attack));
 return abs(next-target)<.001?target:next;
}
export function angleDiff(to,from){
 return atan2(sin(to-from),cos(to-from));
}

export class Steering {
 constructor(){
  this.yaw=0;
  this.stop();
 }
 stop(){
  this.turn=this.forward=this.lift=0;
  this.dx=this.dz=0;
 }
 get active(){return !!(this.turn||this.forward||this.lift)}
 step(dt,f,t,rise,air,pace=1){
  const throttle=clamp(f);
  // Very fast time compression still needs a short stopping distance.
  const damping=Math.min(4,Math.sqrt(pace));
  this.forward=smooth(this.forward,throttle<0?throttle*.58:throttle,dt,.084,.043/damping);
  this.turn=smooth(this.turn,clamp(t),dt,.076,.041);
  this.lift=smooth(this.lift,clamp(rise),dt,.073,.042/damping);
  const change=this.turn*(air?1.97:2.22)*dt;
  const bearing=this.yaw+change*.5;
  this.yaw+=change;
  this.dx=this.forward*sin(bearing);
  this.dz=-this.forward*cos(bearing);
 }
}
