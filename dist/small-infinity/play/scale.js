// All sizes and velocities use millimetres and seconds.
export const sizes=Object.freeze({human:1750,fly:.5,crawl:.338,cell:.01,micro:.001});
const ratio=sizes.human/sizes.micro;
const bound=t=>Math.max(0,Math.min(1,t));
export const toSlider=mm=>200*Math.log(mm/sizes.micro)/Math.log(ratio);
export const fromSlider=value=>sizes.micro*ratio**bound(value/200);
export const shapeFor=mm=>mm>1?'human':mm>.405?'fly':mm>.057?'crawl':'cell';
export const groundSpeed=(mode,mm)=>mm*(mode==='human'?1.4/1.75:5.4);
// Sarig & Ribak (2021), doi:10.1111/jen.12890, measured a related tiny
// parasitoid wasp. We use that analogue as a cruise estimate for the game.
export const flightSpeed=(mm,burst=false)=>(burst?500:300)*(mm/sizes.fly);
export const liftSpeed=mm=>165*(mm/sizes.fly);
export const rideDuration=(from,to)=>Math.max(1.2,18*Math.abs(Math.log(from/to))/Math.log(sizes.human/sizes.cell));
export function sizeDuring(from,to,time,duration){
 if(time>=duration)return to;
 // Almost constant speed in log space, gently eased at the two endpoints.
 const t=bound(time/duration),k=.08;
 const f=t<k?t*t/(2*k):t>1-k?1-k-(1-t)**2/(2*k):t-k/2;
 return from*Math.exp(Math.log(to/from)*f/(1-k))
}
const smooth=u=>bound(u)**2*(3-2*bound(u));
// Clearance is measured from the closest physical surface in mm. At
// the coin rim this matches the original precision curve exactly.
export const precisionAt=gap=>1-smooth((gap-9.525)/95.25);
export function flightPace(pace,gap,override){
 if(pace<=1||!Number.isFinite(gap))return pace;
 // Ease time compression out over the approach too. This keeps a fast
 // forward step from skipping the whole precision zone in one frame.
 const extra=pace-1,room=Math.max(0,(gap-10)/125);
 const safe=room/Math.hypot(room,extra);
 return 1+extra*(safe+(1-safe)*smooth(override))
}
export class Flight {
 constructor(){this.stop()}
 stop(){this.horizontal=0;this.vertical=0;this.lastF=0;this.lastV=0;this.accelerator=0;this.hRate=0;this.vRate=0}
 step(dt,f,v,boost=false){
  this.horizontal=f?(f*this.lastF>0?this.horizontal+dt:dt):0;
  this.vertical=v?(v*this.lastV>0?this.vertical+dt:dt):0;
  // Ramping the override independently prevents a jump when Shift is
  // pressed partway through a precision approach.
  this.accelerator=bound(this.accelerator+dt*(boost&&(f||v)?1.15:-3));
  // Keep a short deceleration tail at cruise. Direction reversals
  // always start with precision thrust rather than inheriting momentum.
  if(f*this.lastF<0)this.hRate=0;
  if(v*this.lastV<0)this.vRate=0;
  this.lastF=f;this.lastV=v;
 }
 rates(dt,size,precision){
  const ease=(old,next,held)=>old+(next-old)*(1-Math.exp(-dt/(held?.065:.042)));
  this.hRate=ease(this.hRate,this.forward(size,precision),this.lastF);
  this.vRate=ease(this.vRate,this.verticalRate(size,precision),this.lastV)
 }
 forward(size,precision=0){
  const t=this.horizontal,boost=smooth(this.accelerator);
  const fine=size*(5+9*smooth((t-.35)/.95));
  const cruise=flightSpeed(size)+(flightSpeed(size,true)-flightSpeed(size))*boost;
  const throttle=smooth((t-1.05)/2.2)*(1-precision);
  const power=throttle+(1-throttle)*boost*smooth((t-.15)/1.15);
  return fine+(cruise-fine)*power
 }
 verticalRate(size,precision=0){
  const t=this.vertical,boost=smooth(this.accelerator);
  const fine=size*(9+5*smooth((t-.45)/.9));
  return fine+(liftSpeed(size)-fine)*smooth((t-.85)/1.75)*(1-precision*(1-boost))
 }
}
