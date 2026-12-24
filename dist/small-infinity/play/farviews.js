// Hand-built atlas miniatures. Dimensions are normalized independently so each
// landmark fills its own picture. Only the map uses their real distances.
import * as T from './three.module.js';
const {PI,sin,cos,pow,abs,max,min,hypot}=Math, tau=2*PI;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), yAxis=V(0,1);
const col=c=>new T.Color(c);
export function farView(id){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,620/360,.1,200);
 const tower=id==='tower',beacon=id==='beacon',alpine=id==='summit',volcano=id==='island';
 const anchor=tower?4.75:beacon?4.9:alpine?4.32:3.58;
 camera.position.set(0,anchor+(volcano?4.42:3.6),24);
 camera.lookAt(0,anchor,0);
 let seed=774623;
 function rand(lo=0,hi=1){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return lo+(hi-lo)*seed/4294967296;
 }
 const root=new T.Group();scene.add(root);
 const hemi=new T.HemisphereLight(0xfff1f0,0x92adcc,1.65),key=new T.DirectionalLight(0xffdfae,2.15);
 key.position.set(7,5,2);scene.add(hemi,key);
 const fill=new T.DirectionalLight(0xfbc67a,1.5);fill.position.set(4,2,-6);scene.add(fill);
 scene.background=col(0xf4b493);
 // Keep the gradient, sun, cloud streaks and most distant ridges behind the turntable.
 const sky=new T.SphereGeometry(144,156,120),pos=sky.attributes.position,colors=[];
 const sun=V(.305,volcano?-.009:.016,-1).normalize();
 for(let i=0;i<pos.count;i++){
  const v=V().fromBufferAttribute(pos,i).normalize(),r=v.distanceTo(sun);
  const paint=col(0xffbe86).lerp(col(0x86a3b7),T.MathUtils.smoothstep(v.y,-.065,.094))
   .lerp(col(0x1c495c),T.MathUtils.smoothstep(v.y,.021,.164))
   .lerp(col(0xffd18b),.88*Math.exp(-r*r*20)).lerp(col(0xffe6a4),Math.exp(-r*r*188));
  colors.push(paint.r,paint.g,paint.b);
 }
 sky.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const dome=new T.Mesh(sky,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide}));
 dome.position.copy(camera.position);scene.add(dome);
 const orb=new T.Mesh(new T.CircleGeometry(3.6,56),new T.MeshBasicMaterial({color:0xfff5ca}));
 orb.position.copy(sun).multiplyScalar(100).add(camera.position);scene.add(orb);
 // Static triangles are batched into a lit mesh and an unlit one per group.
 const lit={p:[],c:[]},flat={p:[],c:[]};
 function tri(a,b,c,paint,out=lit){
  const tint=paint.isColor?paint:col(paint);
  for(const pt of [a,b,c]){out.p.push(pt.x,pt.y,pt.z);out.c.push(tint.r,tint.g,tint.b)}
 }
 function flush(group){
  for(const geometry of [lit,flat]){
   if(!geometry.p.length)continue;
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(geometry.p,3));
   g.setAttribute('color',new T.Float32BufferAttribute(geometry.c,3));
   if(geometry===lit)g.computeVertexNormals();
   const Mat=geometry===lit?T.MeshLambertMaterial:T.MeshBasicMaterial;
   group.add(new T.Mesh(g,new Mat({vertexColors:true,side:T.DoubleSide})));
   geometry.p=[];geometry.c=[];
  }
 }
 const cube=new T.BoxGeometry(),stone=new T.IcosahedronGeometry(1),round=new T.DodecahedronGeometry(1);
 function model(geo,x,y,z,w,h,d,paint,yaw=0,out=lit,rotation=null){
  const q=rotation||new T.Quaternion().setFromAxisAngle(yAxis,yaw),p=geo.attributes.position;
  const points=Array.from({length:p.count},(_,i)=>V(p.getX(i)*w,p.getY(i)*h,p.getZ(i)*d).applyQuaternion(q).add(V(x,y,z)));
  const at=i=>points[geo.index?geo.index.getX(i):i];
  for(let i=0;i<(geo.index?.count||p.count);i+=3)tri(at(i),at(i+1),at(i+2),paint,out);
 }
 const box=(...arg)=>model(cube,...arg),rock=(...arg)=>model(stone,...arg);
 function rod(a,b,width,paint,out=lit){
  const d=b.clone().sub(a),p=a.clone().lerp(b,.5);
  model(cube,p.x,p.y,p.z,width,d.length(),width,paint,0,out,new T.Quaternion().setFromUnitVectors(yAxis,d.normalize()));
 }
 function point(a,r,y,x=0,z=0){return V(x+sin(a)*r,y,z+cos(a)*r)}
 function drum(y,h,r,top,paint,n=24,x=0,z=0,out=lit){
  const cap=V(x,y+h,z);
  for(let i=0;i<n;i++){
   const a=i*tau/n,b=(i+1)*tau/n;
   const l=point(a,r,y,x,z),m=point(b,r,y,x,z),t=point(b,top,y+h,x,z),u=point(a,top,y+h,x,z);
   tri(l,m,t,paint,out);if(top>0){tri(t,u,l,paint,out);tri(u,t,cap,paint,out)}
  }
 }
 for(let i=0;i<33;i++){
  const x=rand(-42,42),y=rand(8,17),w=rand(1.8,9);
  rock(x,y,-62,w,rand(.07,.35),.35,rand()<.5?0xffd3a5:0xf7c7a3,0,flat);
 }
 for(let l=0;l<3;l++){
  const z=-53+l*12;
  let a=V(-42,3,z);
  for(let x=-41;x<=42;x++){
   const b=V(x,(volcano?-.8:3.5)+1.16*sin(.14*x+l*4)+.59*cos(.54*x+l)+rand(-.46,.48)-l*.91,z);
   const c=[0xe3a799,0xba8f90,0x867f8c][l];
   tri(a,b,V(x,-6,z),c,flat);tri(V(x,-6,z),V(x-1,-6,z),a,c,flat);a=b;
  }
 }
 for(let j=0;j<6;j++){
  const x=-10+j*.96,y=(volcano?8.22:10.3)+sin(j*.64)*.53+rand(-.3,.3),r=rand(.13,.33);
  for(let s of [-1,1])tri(V(x,y,-7),V(x+s*r,y+r*.56,-7),V(x+s*r*.4,y+r*.12,-7),0x4a5160,flat);
 }
 flush(scene);
 // A triangulated relief with irregular rings and a palette based on elevation.
 function mound(rings,sectors,palette){
  const grid=Array.from({length:rings+1},(_,j)=>Array.from({length:sectors},(_,i)=>{
   const r=j/rings;
   return palette.point((i+(j?rand(-.25,.25):0))*tau/sectors,r);
  }));
  function face(a,b,c){
   const p=a.clone().add(b).add(c).multiplyScalar(1/3);
   tri(a,b,c,col(palette.color(p)).multiplyScalar(rand(.84,1.07)));
  }
  for(let j=1;j<=rings;j++)for(let i=0;i<sectors;i++){
   const k=(i+1)%sectors,u=grid[j-1],v=grid[j];
   face(u[i],v[i],v[k]);if(j>1)face(v[k],u[k],u[i]);
  }
 }
 function pine(x,y,z,h){
  drum(y,h*.32,h*.043,h*.03,0x494546,5,x,z);
  for(let j=0;j<3;j++)drum(y+h*(.16+j*.216),h*.43,h*(.23-j*.037),0,[0x17494a,0x22635c,0x497664][j],7,x,z);
 }
 function cottage(x,y,z,s){
  box(x,y+.35*s,z,s*1.2,.7*s,.92*s,0xffdd9e);
  for(let side of [-1,1]){
   const l=V(x-.7*s,y+.67*s,z+side*.6*s),r=V(x+.7*s,y+.67*s,z+side*.6*s);
   const a=V(x-.7*s,y+1.04*s,z),b=V(x+.7*s,y+1.04*s,z);
   tri(l,r,a,0xb24738);tri(r,b,a,0xb24738);
   tri(V(x+.598*s*side,y+1*s,z),V(x+.598*s*side,y+.69*s,z-.46*s),V(x+.598*s*side,y+.69*s,z+.46*s),0xffdd9e);
  }
  for(const off of [-.39,.39])box(x+off*s,y+.38*s,z+.47*s,.21*s,.25*s,.04*s,0x294357);
  box(x,y+.21*s,z+.47*s,.24*s,.43*s,.035*s,0x8e4433);
  box(x+.33*s,y+.97*s,z-.15*s,.15*s,.41*s,.15*s,0xb7674e);
 }
 const navy=0x284659,blue=0x247498,cream=0xffebc3,red=0xe54f37,brass=0xffbd6b;
 function rail(r,y,h,n){
  for(let i=0;i<n;i++){
   const a=i*tau/n;
   rod(point(a,r,y),point(a,r,y+h),.031,navy);
   rod(point(a,r,y+h),point((i+1)*tau/n,r,y+h),.044,navy);
  }
 }
 if(!tower){
  // Ocean glints sit on a plane, independent of the relief.
  box(0,-.055,-19,108,.1,74,0x327485,0,flat);
  for(let i=0;i<1100;i++){
   const x=rand(-20,20),z=rand(-32,14),glint=abs(x-7.1+.28*z)<rand(0,2.3);
   rock(x,0,z,rand(.06,1.24),.0065,rand(.038,.128),
    glint?(rand()>.35?0xffce87:0xe9a884):[0x408f9c,0x255f73,0x5298a2,0x68aaab][i%4],0,flat);
  }
 }
 if(beacon||volcano){
  const x=volcano?9.2:-9.6,z=volcano?-.34:-4.28;
  box(x,.1,z,1.46,.18,.4,navy);
  rod(V(x,.11,z),V(x,2.16,z),.038,navy);
  tri(V(x-.05,2.1,z),V(x-.71,.43,z),V(x-.05,.4,z),cream,flat);
  tri(V(x+.05,1.76,z),V(x+.65,.48,z),V(x+.05,.4,z),red,flat);
  tri(V(x,2.17,z),V(x+.41,2.04,z),V(x,1.96,z),red,flat);
 }
 flush(scene);
 if(tower||beacon){
  mound(8,53,{
   point(a,r){
    const q=1+.11*sin(3*a)+.065*cos(5*a);
    const d=(tower?27:6)*q*r;
    return V(sin(a)*d,tower?min(.6,1.5*r)*cos(a*5)+.08*r:1.06-max(0,r-.57)*3.64+r*rand(-.28,.25),cos(a)*d*.76);
   },
   color(p){return tower?[0x7a9651,0x8a9d58,0x9dac61][Math.floor(rand(0,3))]:p.y>.88?0x819453:p.y>.65?0x8a785e:0x596474}
  });
  if(tower){
   for(let j=0;j<60;j++){
    const a=j*2.4,r=rand(6.2,15);
    if(cos(a)>.64&&r>8)continue;
    const x=sin(a)*r,z=cos(a)*r;
    if(j%6)pine(x,-.4,z,rand(1.4,r>8?4.55:2.66));else cottage(x,-.2,z,1.65);
   }
   cottage(-3.75,.18,1,1.37);cottage(4.26,-.1,-.81,1.62);
   drum(-.23,6,.35,.31,blue);
   for(let j=0;j<6;j++){
    const a=.46+j*PI/3;
    const leg=(a,h)=>point(a,1.9-h*.088,h);
    const p=leg(a,0);box(p.x,0,p.z,.52,.54,.52,0xc8b491);
    rod(leg(a,.14),leg(a,5.98),.18,cream);
    for(const h of [0,2.57]){
     rod(leg(a,h+.34),leg(a+PI/3,h+2.91),.063,navy);
     rod(leg(a+PI/3,h+.34),leg(a,h+2.91),.063,navy);
     rod(leg(a,h+2.91),leg(a+PI/3,h+2.91),.096,blue);
    }
   }
   drum(5.03,.92,.34,2.01,blue);
   drum(5.95,2.36,2,2,cream);
   drum(6.36,1.37,2.014,2.014,blue);
   drum(5.89,.12,2.23,2.23,navy);
   rail(2.18,6.01,.45,22);
   drum(8.29,.16,2.13,2.13,blue);
   drum(8.45,.84,2.14,.21,navy);
   drum(9.29,.26,.22,.22,cream);
   drum(9.55,.13,.28,0,navy);
   for(let i=0;i<4;i++){
    const a=i*PI/2;
    model(round,2.02*sin(a),6.93,2.02*cos(a),.32,.31,.068,cream,a);
    tri(point(a-.151,2.055,7.03),point(a+.151,2.055,7.03),point(a,2.07,7.57),cream);
   }
  }else{
   cottage(-2.53,1,0,1.4);pine(2.24,.88,-1,2.1);pine(2.87,.7,-1.22,1.72);
   for(let i=0;i<26;i++){
    const x=rand(-8,8),z=rand(-4,4);
    if(hypot(x,z)>4.2)rock(x,.06,z,rand(.24,1.04),rand(.2,.63),rand(.22,.71),0x555967,rand(0,3));
   }
   drum(.75,.59,1.51,1.29,navy);
   for(let i=0;i<5;i++)drum(1.34+i*1.175,1.175,1.25-i*.108,1.142-i*.108,i%2?red:cream);
   box(0,1.91,1.185,.55,1.16,.14,navy);
   for(let i=0;i<3;i++)for(let j=0;j<4;j++){
    const a=j*PI/2+(i-1)*.51;
    const r=1.24-(i+1)*.15;
    box(r*sin(a),3.19+1.52*i,r*cos(a),.28,.52,.12,navy,a);
   }
   drum(7.21,.33,.78,1.13,cream);
   drum(7.54,.14,1.18,1.18,navy);rail(1.11,7.68,.49,16);
   drum(7.68,.21,.73,.73,red);
   drum(7.89,1,.625,.625,0xffdc81,12,0,0,flat);
   for(let i=0;i<8;i++)rod(point(i*PI/4,.647,7.89),point(i*PI/4,.647,8.89),.065,navy);
   drum(8.89,.54,.91,.13,red);
   drum(9.43,.59,.059,.039,navy);rock(0,10,0,.136,.136,.136,brass);
  }
 }
 if(alpine||volcano){
  const R=alpine?7.94:7.05;
  mound(26,74,{
   point(a,r){
    if(!r)return V(0,alpine?9.55:6.08,0);
    const k=a+sin(10*r)*.022;
    const ridge=.45*sin(6*k)+.21*sin(11*k+.24)+.26*cos(17*k-1.41)+.18*cos(23*k);
    const d=r*R*(1+.097*sin(5*k)+.119*sin(3*k-1)+.1*ridge);
    const roughness=Math.min(1,6*r)*Math.min(1,3*(1-r));
    let h;
    if(alpine){
     h=9.55*pow(1-r,1.44)-.4*r;
     h+=roughness*(ridge+rand(-.36,.36)+1.35*cos(3*k-1.4));
    }else{
     h=7.5*pow(1-r,1.78)-max(0,r-.94)*7+min(.18,r);
     h+=roughness*(ridge*.48+rand(-.14,.14));
     if(r<=.129)h=5.95+r*9+ridge*.23;
    }
    return V(sin(a)*d,h,cos(a)*d*.76);
   },
   color(p){
    const h=p.y+rand(-.15,.15)+.08*sin(11*p.x);
    if(alpine){
     if(h>5.75+.5*cos(p.x*3)+.4*sin(p.z*4))return 0xf7f6f1;
     if(h>2.4)return h>4.65?0x91a8b5:0x6e8291;
     return h>1.18?0x53676a:0x306058;
    }
    if(h>5.65)return 0x554856;
    if(h>3.96)return 0x634e52;
    if(h>.35)return h>2?0x275d4f:0x4f884d;
    return 0xeac78c;
   }
  });
  if(alpine){
   for(let i=0;i<115;i++){
    const a=rand(0,tau),r=rand(.72,.94)*R;
    const x=sin(a)*r,z=cos(a)*r*.76;
    if(abs(x)>2.63)pine(x,-.25,z,rand(.62,1.41));
   }
  }else{
   for(let i=0;i<7;i++){
    const t=i/6,d=.22+.41*t;
    model(round,-1.35*t,6.88+1.28*t,.08,d*1.5,d*.86,d,.1+t<.41?0x988383:0xe2b9a4,t);
   }
   for(let i=0;i<27;i++){
    const a=rand(0,tau),r=(.64+rand(0,.1))*R;
    const x=sin(a)*r,z=cos(a)*r*.76,h=rand(1.1,1.92);
    const top=V(x+.2,h,z);
    rod(V(x,-.02,z),top,.073,0x614638);
    for(let j=0;j<7;j++){
     const k=j*tau/7;
     const mid=point(k,.26,h+.16,x+.2,z),leaf=point(k,.57,h-.12,x+.2,z);
     for(const side of [-1,1]){
      let edge=mid.clone().add(V(.107*cos(k)*side,-.066,-.107*sin(k)*side));
      tri(top,mid,edge,0x629449);tri(mid,leaf,edge,0x3a763e);
     }
    }
   }
  }
 }
 flush(root);
 return {scene,camera,turn(angleRadians){root.rotation.y=angleRadians;}};
}
