// One world, in mm. No camera changes are ever written to the player's position.
// A landmark camera's distance and the point it aims at are expressed in body
// lengths from the player, so the same framing works in both directions.
export function landmarkPose(p,offset,yaw,pitch,boom,aspect,scale){
 const d=boom*Math.max(1,.94/aspect)*scale;
 const aim=p.clone();
 if(offset)aim.addScaledVector(offset,scale);
 const k=Math.max(-1.52,Math.min(.49,pitch));
 const position=aim.clone();
 position.x-=Math.sin(yaw)*Math.cos(k)*d;
 position.z+=Math.cos(yaw)*Math.cos(k)*d;
 position.y=Math.max(-4.99999,position.y-Math.sin(k)*d);
 return {position,angle:Math.atan2(aim.y-position.y,d*Math.cos(k))}
}
// A fixed perspective lens for every eye. The size-dependent reach is a
// comparison convention: 8,000 body lengths is 14 km at human scale.
// For a tiny body the geometric far plane clips whole objects, including
// emissive surfaces. The last part of the view blends with the horizon.
export const horizonLengths=8000;
export const sightRange=mm=>horizonLengths*mm;
export const worldFar=80000;
export const humanFactor=scale=>Math.min(1,Math.max(0,Math.log(scale)/Math.log(3500)));
export const eyeHeight=scale=>.177+.274*humanFactor(scale)+.073*Math.min(1,Math.max(0,Math.log(1/scale)/Math.log(50)));
export const boomOffset=scale=>.194-.04*humanFactor(scale);
export const smooth=t=>t*t*(3-2*t);
export function scaleBlend(from,to,fraction){
 const t=Math.min(1,Math.max(0,fraction));
 return from*(to/from)**smooth(t);
}
