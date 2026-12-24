// World lengths are in millimeters.
const {max,abs,hypot}=Math;
// Park off the approach to the porch. The mesh, map, landmarks and
// flight course all use this same center in world millimeters.
export const carX=-13000,carZ=2300;
export const carStartX=carX-2225,carEndX=carX+2225;
export const yard=[[carX,carZ],[-6400,-13000],[9600,1100]];
// Resolve contacts after resizing, changing gait or descending. Never add
// a corrective displacement to either of the journey counters.
export function restore(p,r,air,surface,blocked){
 const clear=(x,y,z)=>!blocked(x,y,z,r);
 if(clear(p.x,p.y,p.z))return true;
 // At an upper boundary, lift to a real support instead of treating
 // the body as buried by its own collision margin.
 const top=surface(p.x,p.z,p.y+2*r+.0001);
 if(top>=p.y&&clear(p.x,top,p.z)){p.y=top;return true}
 for(const d of [r*.5,r+.0001,2*r+.001,4*r+.01,1,2,4,8,16,40,90,200,500,1100,2500,6000]){
  for(let i=0;i<32;i++){
   const theta=i*Math.PI/16,x=p.x+Math.sin(theta)*d,z=p.z+Math.cos(theta)*d;
   const floor=surface(x,z,p.y+2*r+.001),y=air?max(floor,p.y):floor;
   if(!air&&d<2*r&&abs(y-p.y)>2*r)continue;
   if(hypot(x,z)<=20000&&clear(x,y,z)){p.x=x;p.z=z;p.y=y;return true}
  }
 }
 return false;
}
