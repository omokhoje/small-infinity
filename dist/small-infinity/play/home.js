import {grain} from './grain.js';
// Millimeter-scale garden architecture. Side meshes share materials and geometry.
import * as T from './three.module.js';
const V=(...a)=>new T.Vector3(...a),{cos,sin,PI,atan,abs,hypot,min,max}=Math;
const unit=new T.BoxGeometry(),Y=V(0,1,0),tint=(c,n=1)=>new T.Color(c).multiplyScalar(n);
function random(seed){
 return (lo=0,hi=1)=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return lo+(hi-lo)*seed/4294967296;
 };
}
function paint(w,h,fn){
 const image=document.createElement('canvas');
 image.width=w;image.height=h;
 fn(image.getContext('2d'),w,h,random(w*1473+h));
 const tex=new T.CanvasTexture(image);
 tex.colorSpace=T.SRGBColorSpace;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.anisotropy=4;
 return tex;
}
function clouds(c,w,h,n,R,s=.5){
 for(let i=0;i<n;i++){
  c.fillStyle=i%2?'#f5f4df28':'#302c292b';
  c.fillRect(R(0,w),R(0,h),R(.7,3)*s,R(.6,2));
 }
}
const maps={
 wood:()=>paint(512,1024,(c,w,h,R)=>{
  c.fillStyle='#e8dbbe';c.fillRect(0,0,w,h);
  const knots=[[72,209,8],[226,522,5],[377,685,11],[451,137,4],[116,840,8]];
  for(let j=0;j<790;j++){
   const x=R(-5,w+5);
   c.lineWidth=R(.24,2.7);
   c.strokeStyle=j%3?'rgba(113,69,36,'+R(.04,.29)+')':'rgba(255,253,233,'+R(.13,.47)+')';
   c.beginPath();
   for(let y=-4;y<=h+4;y+=8){
    let xx=x+1.3*sin(y*PI/256+x*.044)+.64*cos(y*PI/64-x*.026)+R(-.33,.33);
    for(const [a,b,r] of knots){
     const t=(x-a)/(r*1.9),d=(y-b)/(r*6.5);
     xx+=2.45*r*t*Math.exp(-t*t-d*d);
    }
    c.lineTo(xx,y);
   }
   c.stroke();
  }
  for(const [x,y,r] of knots)for(let j=0;j<8;j++){
   let rad=r*(1.11-j*.13);
   c.beginPath();c.ellipse(x,y,rad,rad*R(1.9,2.76),R(-.049,.05),0,PI*2);
   c.fillStyle='#51291340';c.fill();c.strokeStyle='#fff7da61';c.lineWidth=.84;c.stroke();
  }
  for(let i=0;i<4500;i++){
   c.fillStyle=i%2?'#fff9e83b':'#44321e37';
   c.fillRect(R(0,w),R(0,h),R(.2,1.2),R(2,18));
  }
 }),
 siding:()=>paint(768,768,(c,w,h,R)=>{
  const step=h/8;
  for(let j=0;j<8;j++){
   const y=j*step,g=c.createLinearGradient(0,y,0,y+step);
   for(let [offset,a] of [[0,'#545456'],[.045,'#858485'],[.2,'#d0d0d0'],[.94,'#f6f6f2'],[.98,'#ffffff'],[1,'#9e9e9e']])g.addColorStop(offset,a);
   c.fillStyle=g;c.fillRect(0,y,w,step);
   for(let i=0;i<80;i++){
    c.fillStyle=i%3?'#FFFFFF1f':'#402f2711';
    c.fillRect(R(0,w),R(y,y+step),R(22,270),R(.18,1.4));
   }
  }
  clouds(c,w,h,10000,R,1.25);
 }),
 roof:()=>paint(1024,1024,(c,w,h,R)=>{
  c.fillStyle='#172330';c.fillRect(0,0,w,h);
  for(let i=0;i<12;i++){
   const dh=h/12,dw=w/8,y=i*dh;
   for(let j=-1;j<8;j++){
    let x=j*dw+(i%2)*dw/2,g=c.createLinearGradient(0,y,0,y+dh);
    const f=R(.93,1.17);
    for(let [k,v] of [[0,.35],[.12,.75],[.94,.98],[.99,1.24]]){
     g.addColorStop(k,tint(0x4d5864,v*f).getStyle());
    }
    c.fillStyle=g;c.fillRect(x+1.3,y+2,dw-2.5,dh-2);
   }
  }
  clouds(c,w,h,76000,R,.85);
 }),
 brick:()=>paint(512,512,(c,w,h,R)=>{
  c.fillStyle='#c29774';c.fillRect(0,0,w,h);
  for(let row=0;row<12;row++)for(let col=-1;col<4;col++){
   let x=(col+(row%2)*.5)*128,y=row*h/12;
   c.fillStyle=tint([0xa4593e,0x874c3c,0x975341][row%3],R(.8,1.22)).getStyle();c.fillRect(x+2,y+2,124,39);
   c.fillStyle='#351b174a';c.fillRect(x+2,y+35,124,5);
  }
  clouds(c,w,h,25000,R);
 }),
 glass:()=>paint(256,256,(c,w,h,R)=>{
  const bg=c.createLinearGradient(0,0,0,h);
  bg.addColorStop(0,'#5b8b9e');bg.addColorStop(.53,'#9cb9b6');bg.addColorStop(.58,'#769291');bg.addColorStop(1,'#214454');
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  for(let x=-5;x<w+5;x+=6){
   let y=154+21*sin(x*.026)+R(-15,5);
   c.fillStyle='#183d46aa';c.fillRect(x,y,7,h);
  }
  for(let x of [10,224]){
   for(let k=0;k<5;k++){
    c.fillStyle=k%2?'#d4d3b750':'#fff2d980';c.fillRect(x+k*5,0,5,h);
   }
  }
  c.fillStyle='#0a222c61';c.fillRect(0,0,w,20);
  for(let x of [40,92]){
   c.fillStyle='#e6f1ea25';c.beginPath();c.moveTo(x+85,0);c.lineTo(x+123,0);c.lineTo(x-11,h);c.lineTo(x-47,h);c.fill();
  }
 }),
 plate:()=>paint(360,140,(c,w,h)=>{
  c.fillStyle='#174347';c.fillRect(0,0,w,h);
  c.strokeStyle='#f8d69c';c.lineWidth=4;c.strokeRect(6,6,w-12,h-12);
  c.fillStyle='#fff4d4';c.textAlign='center';c.textBaseline='middle';c.font='bold 97px Georgia,serif';c.fillText('1750',w/2,h/2+4);
 })
};
const textures={};
function texture(kind){return textures[kind]??=maps[kind]()}
const dims={wood:[360,1280],siding:[2240,1320],roof:[2280,1960],brick:[920,996]};
class Batch {
 p=[];n=[];uv=[];color=[];idx=[];
 add(geom,offset,spin,scale,col,kind,rnd){
  const {position,normal,uv}=geom.attributes;
  const pt=V(),n=V(),k=this.p.length/3,shaded=tint(col);
  let u0=kind==='wood'?rnd():0,v0=kind==='wood'?rnd():0;
  const [w,h]=dims[kind]||[1,1];
  for(let i=0;i<position.count;i++){
   pt.fromBufferAttribute(position,i).multiply(scale).applyQuaternion(spin).add(offset);
   n.fromBufferAttribute(normal,i);
   let u=uv.getX(i),v=uv.getY(i);
   // Only the front carries the address. The edges are solid enamel.
   if(kind==='plate'&&n.z<.99){u=.008;v=.5}
   if(dims[kind]){
    const a=abs(n.x)>.5?scale.z:scale.x,b=abs(n.y)>.5?scale.z:scale.y;
    // Keep the grain along the long axis of the timber.
    if(kind==='wood'&&a>b){let t=u;u=v*b/w;v=t*a/h}
    else{u*=a/w;v*=b/h}
    u+=u0;v+=v0;
   }
   n.divide(scale).applyQuaternion(spin).normalize();
   this.vertex(pt,n,u,v,shaded);
  }
  if(geom.index){for(const i of geom.index.array)this.idx.push(i+k)}
  else for(let i=0;i<position.count;i++)this.idx.push(i+k);
 }
 vertex(p,n,u,v,c){
  this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);
  this.uv.push(u,v);this.color.push(c.r,c.g,c.b);
 }
 finish(group,kind){
  const g=new T.BufferGeometry();
  for(const [name,data,size] of [['position',this.p,3],['normal',this.n,3],['uv',this.uv,2],['color',this.color,3]])g.setAttribute(name,new T.Float32BufferAttribute(data,size));
  g.setIndex(this.idx);
  const v={vertexColors:true,specular:0x121314,shininess:12};
  if(maps[kind])v.map=texture(kind);
  if(kind==='glass'||kind==='metal'||kind==='lamp'){v.specular=0x84775b;v.shininess=46}
  const m=new T.MeshPhongMaterial(v);
  const obj=new T.Mesh(g,m);obj.name=kind;group.add(obj);return m;
 }
}
const cylinder=new T.CylinderGeometry(.5,.5,1,12),globe=new T.SphereGeometry(.5,9,6);
function assembly(label){
 const group=new T.Group(),batch={},R=random(496);group.name=label;
 const get=name=>batch[name]??=new Batch();
 // A local wall uses +Z as the exterior face, X across it and Y upright.
 let origin=V(),basis=new T.Quaternion();
 const frame=(x,y,z,yaw=0)=>{origin=V(x,y,z);basis.setFromAxisAngle(Y,yaw)};
 function part(geo,x,y,z,w,h,d,col,kind='trim',rx=0,ry=0,rz=0){
  const rotation=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)).premultiply(basis);
  get(kind).add(geo,V(x,y,z).applyQuaternion(basis).add(origin),rotation,V(w,h,d),col,kind,R);
 }
 const box=(...a)=>part(unit,...a);
 const pipe=(...a)=>part(cylinder,...a);
 const orb=(...a)=>part(globe,...a);
 // Gable ends and pointed pickets need solid sides even at cell scale.
 // The front is at z, with the back extending into the structure.
 function wedge(x,y,z,w,h,depth,color,kind,edge=color){
  const b=get(kind),[tw,th]=dims[kind],p=[];
  for(const d of [0,depth])for(const [u,v] of [[-w/2,0],[w/2,0],[0,h]]){
   p.push(V(x+u,y+v,z-d).applyQuaternion(basis).add(origin));
  }
  function face(ids,col){
   const [a,c,d]=ids.map(i=>p[i]),k=b.p.length/3;
   const n=T.Triangle.getNormal(a,c,d,V());
   const u=c.clone().sub(a).normalize();
   const v=n.clone().cross(u);
   for(const i of ids){
    const q=p[i].clone().sub(a);
    b.vertex(p[i],n,q.dot(u)/tw,q.dot(v)/th,tint(col));
   }
   b.idx.push(k,k+1,k+2);
   if(ids.length===4)b.idx.push(k,k+2,k+3);
  }
  face([0,1,2],color);face([4,3,5],color);
  face([0,3,4,1],edge);face([1,4,5,2],edge);face([2,5,3,0],edge);
 }
 function finish(){
  const materials={};
  for(const [name,b] of Object.entries(batch))materials[name]=b.finish(group,name);
  return materials;
 }
 return {group,frame,box,pipe,orb,wedge,finish,R};
}
const cream=0xfff5d9,blue=0x60979a,ink=0x1b383c,dark=0x20434b,amber=0xefbb65,brass=0xbc8a43,white=0xffffff;
export function makeFence(){
 const {group,box,pipe,finish,wedge,R}=assembly('Cedar picket fence');
 const post=0xf3bd86;
 for(let i=-3;i<=3;i++){
  let x=1980*i;
  box(x,845,0,120,1706,120,post,'wood');
  box(x,1709,0,118,22,118,0xfad5a6,'wood');
  box(x,1739,0,100,38,100,0xb57e57,'wood');
  box(x,1763,0,120,10,120,0xd6a371,'wood');
  // Chamfered gable cap, with the ridge precisely at 1800 mm.
  wedge(x,1768,60,120,30,120,0xf0bc84,'wood',0xeabd8c);
  box(x,1798,0,6,4,121,0xd99564,'wood');
 }
 for(let y of [320,1270]){
  for(let i=-3;i<3;i++)box(1980*i+990,y,-39,1860,135,50,0xd5965a,'wood');
 }
 for(let i=-3;i<3;i++)for(let k=1;k<=11;k++){
  const x=1980*i+165*k,col=tint([0xf5c385,0xeeb882,0xf2b977,0xffcd93][k%4],R(.91,1.06));
  box(x,782,0,120,1580,28,col,'wood');
  wedge(x,1572,14,120,78,28,0xf0bc84,'wood',0xeab981);
  for(let y of [320,1270]){
   pipe(x,y,14.3,14,1,14,0x453c32,'metal',PI/2);
   pipe(x,y,15.2,10,1.8,10,0xb2aca0,'metal',PI/2);
   box(x,y,16.2,7.2,1.3,.7,0x40382d,'metal',0,0,R(0,PI));
  }
 }
 finish().wood.onBeforeCompile=grain;return group;
}
export function makeHouse(){
 const {group,box,pipe,orb,wedge,frame,finish,R}=assembly('Blue gable house');
 const w=4800,d=3600;
 // Raised brick foundation, continuous corner trim and shadowed siding.
 box(0,231,0,9600,478,7200,0xc7bfb5,'brick');
 box(0,3220,0,9590,5520,7190,blue,'siding');
 box(0,478,0,9620,90,7220,cream);
 for(let s of [-1,1])for(let t of [-1,1])box(s*4740,3220,t*3540,158,5480,158,cream);
 for(let [y,h,ext,c] of [[3140,72,24,0x487576],[3210,100,76,cream],[3267,25,99,0xe5cbab],[5740,205,28,0x375f66],[5850,148,108,cream]]){
  box(0,y,0,9600+ext,h,7200+ext,c);
 }
 // Main roof has a longitudinal ridge, slate tiles, exposed fascia and gutters.
 const slope=atan(.7),len=hypot(3960,2772);
 for(const side of [-1,1]){
  box(0,7214-75*cos(slope),side*(1980-75*sin(slope)),10200,150,len,white,'roof',side*slope);
  box(0,5660,side*3868,10200,194,149,cream);
  box(0,5640,side*3942,10200,92,65,dark,'metal');
  box(0,5589,side*3942,10200,16,65,0xa98f68,'metal');
  for(let t of [-1,1]){
   box(t*5060,7113,side*1980,86,161,len,cream,'trim',side*slope);
   pipe(t*4660,2887,side*3666,98,5480,98,0xe5d5b8,'metal');
   pipe(t*4660,5545,side*3787,97,302,97,0xd6cbb1,'metal',side*.97);
   pipe(t*4660,119,side*3716,98,154,98,0xbab7a4,'metal',-side*.78);
   for(let y of [410,1830,3860,5190])pipe(t*4660,y,side*3666,107,34,107,0x848778,'metal');
  }
 }
 box(0,8558,0,10200,84,125,0x32414b);
 // A brick chimney with split chimney pots and coping.
 box(-3260,7580,-1200,882,1050,750,white,'brick');
 box(-3260,8030,-1200,930,70,800,0x874331);
 box(-3260,8110,-1200,950,90,820,0xb45c39);
 for(let x of [-3470,-3050]){
  pipe(x,8255,-1200,306,210,306,0x9f5536);
  pipe(x,8342,-1200,342,68,342,0xbd694b);
  pipe(x,8378,-1200,244,4,244,0x362721);
 }
 // Assemble windows on each facade. The paired lights share one emissive material.
 function windowAt(x,y,width,height,shutters=false,flowers=false){
  const a=width/2,b=height/2;
  // The sash overlaps the siding, including the inset upstairs window.
  box(x,y,14,width+224,height+210,74,0x334f52);
  box(x,y,58,width+142,height+144,38,0x19313c);
  box(x,y,83,width,height,16,0xc4ddde,'glass');
  for(let s of [-1,1]){
   box(x+s*(a+37),y,103,75,height+156,88,cream);
   box(x,y+s*(b+35),103,width+160,74,88,cream);
   box(x+s*a*.5,y,105,23,height,32,0xf5e7cb);
   box(x,y+s*b*.51,105,width,22,32,0xf5e7cb);
   if(shutters){
    const sw=286,x1=x+s*(a+254);
    box(x1,y,50,sw,height+151,120,ink);
    for(let i=-6;i<=6;i++)box(x1,y+i*(height/14),107,sw-58,height/16,37,i%2?0x34575a:0x2d5158,'trim',.22);
    for(const t of [-1,1])box(x1,y+t*(height/2+18),115,sw,55,26,dark);
   }
  }
  box(x,y,112,52,height,47,cream);
  box(x,y,117,width,59,57,cream);
  box(x,y+b+100,104,width+254,65,154,cream);
  box(x,y-b-91,122,width+268,80,182,0xffedc4);
  box(x,y-b-159,52,width+150,61,81,0x85a29a);
  if(flowers){
   const yf=y-b-288;
   box(x,yf,110,width+118,216,242,0xae5336,'wood');
   box(x,yf+86,135,width+156,41,221,0xe27e49);
   box(x,yf+113,130,width+75,14,165,0x322618);
   for(let n=0;n<20;n++){
    let xf=x+R(-a,a),zf=R(136,210),h=yf+R(130,158);
    orb(xf,h,zf,157,109,129,n%2?0x456c35:0x829634);
    if(n<14)orb(xf,h+52,zf+15,78,81,76,[0xf95c37,0xffc24b,0xdc3932][n%3]);
   }
  }
 }
 function oculus(z,y,r){
  for(const [off,w,c,m] of [[6,r+62,0x30484b,'trim'],[28,r+50,cream,'trim'],[64,r,ink,'trim'],[85,r-20,0xb4d7dd,'glass']]){
   pipe(0,y,z+off,(w*2),47,(w*2),c,m,PI/2);
  }
  box(0,y,z+115,r*2,33,34,cream);
  box(0,y,z+115,33,r*2,34,cream);
 }
 frame(w,0,0,PI/2);
 wedge(0,5860,0,7360,2580,2*w,0x54858a,'siding');
 for(const s of [-1,1]){
  frame(w*s,0,0,s*PI/2);
  box(0,5880,66,7210,144,142,cream);
  oculus(0,6950,444);
  for(const x of [-2130,0,2130]){
   windowAt(x,1880,1260,1490);
   windowAt(x,4570,1260,1440);
  }
 }
 frame(0,0,-d,PI);
 for(let x of [-2910,0,2910]){
  windowAt(x,1870,1630,1490,true);
  windowAt(x,4560,1570,1480,true);
 }
 frame(0,0,d);
 for(const s of [-1,1]){
  windowAt(s*3090,1900,1730,1430,true,true);
  windowAt(s*3090,4520,1620,1450,true);
 }
 // Front gables with clipped trim. Their ridge heights are exact.
 function gable(peak,xspan,gradient,rear,front){
  const angle=atan(gradient),L=xspan/Math.cos(angle);
  for(let t of [-1,1]){
   const xx=t*(xspan/2-51*sin(angle)),yy=peak-gradient*xspan/2-51*cos(angle);
   box(xx,yy,(rear+front)/2,L,102,front-rear,white,'roof',0,0,-t*angle);
   box(xx,yy-59,front-11,L,107,52,cream,'trim',0,0,-t*angle);
  }
  box(0,peak-27,(rear+front)/2,78,54,front-rear,0x344550);
  // Join the sloped underside of the roof to the lintel and wall.
  const top=peak-102/cos(angle)+8;
  wedge(0,top-xspan*gradient,front-125,xspan*2,xspan*gradient,front-125-rear+12,0x54888d,'siding');
 }
 // The upper gable projects slightly from the second storey.
 gable(7560,2000,.80,-2350,320);
 box(0,4850,90,3530,2220,202,blue,'siding');
 box(0,5938,207,3610,129,111,cream);
 for(let s of [-1,1])box(s*1732,4870,209,111,2230,80,cream);
 oculus(195,6415,277);
 frame(0,0,3810);windowAt(0,4895,1880,1310);
 // Six-panel golden oak entry, transom, glazed sidelights and brass hardware.
 frame(0,0,3600);
 box(0,1565,57,2060,2240,135,ink);
 box(0,1555,135,1240,2190,74,0xd77d32,'wood');
 for(let s of [-1,1]){
  box(s*808,1665,139,238,1620,67,white,'glass');
  for(let i=0;i<4;i++)box(s*808,1015+i*429,186,255,34,40,cream);
  for(let x of [647,995])box(s*x,1560,170,74,2280,108,cream);
  for(let [y,h] of [[860,525],[1505,558],[2191,551]]){
   box(s*296,y,188,478,h,34,0x83482d,'wood');
   box(s*296,y,215,424,h-57,33,0xf7a242,'wood');
   box(s*296,y,232,370,h-101,22,0xc77227,'wood');
  }
  // Hand-forged lanterns flanking the door.
  const x=s*1260,y=2160,z=133;
  box(x,y,15,204,420,55,dark);
  box(x,y,z,185,286,188,0xffcd7b,'lamp');
  for(let a of [-1,1])for(let b of [-1,1])box(x+a*97,y,z+b*91,17,294,17,ink);
  for(let t of [-1,1])box(x,y+t*162,z,228,39,224,ink);
  pipe(x,y+223,z,96,90,96,brass,'metal');
  orb(x,y+272,z,62,77,62,brass,'metal');
 }
 box(0,2665,162,2280,107,152,cream);
 box(-520,1480,193,99,317,53,brass,'metal');
 orb(-520,1490,272,124,124,146,amber,'metal');
 box(0,476,212,2050,62,190,0xbc8b5a,'wood');
 // Porch plinth and two graduated steps.
 frame(0,0,0);
 for(const [z,dz,h] of [[4350,1500,450],[5250,300,300],[5550,300,150]]){
  box(0,(h-41-8)/2,z,3700,h-41+8,dz,white,'brick');
  box(0,h-20.5,z,3700,41,dz,0xd1bfa1,'stone');
 }
 for(const s of [-1,1]){
  const x=s*1630;
  box(x,1585,4850,178,2270,178,cream);
  for(const y of [586,2558]){
   box(x,y,4850,223,272,223,0xf2e1bf);
   for(const t of [-1,1])box(x,y+t*117,4850,240,37,240,cream);
  }
 }
 gable(3980,2130,.52,3600,5300);
 box(0,2768,4434,4070,144,1668,cream);
 box(0,2679,4860,3770,140,185,cream);
 for(let x of [-1,1])box(x*1887,2690,4172,133,111,1150,cream);
 for(let s of [-1,1]){
  frame(1941*s,0,4450,s*PI/2);
  box(0,2753,0,1510,111,65,0xc6ab7f);
 }
 frame(0,0,5175);
 for(let i=0;i<5;i++)box(0,3080+i*84,23,830-i*107,52,78,0x294749,'trim',.22);
 box(0,2825,53,487,190,118,ink);
 box(0,2825,118,515,210,24,white,'plate');
 for(const s of [-1,1])pipe(s*231,2825,133,15,8,15,brass,'metal',PI/2);
 const m=finish();
 m.stone.onBeforeCompile=m.brick.onBeforeCompile=m.wood.onBeforeCompile=grain;
 group.userData.setLights=enabled=>{
  group.userData.lit=!!enabled;
  m.glass.emissive.setHex(enabled?0xffa939:0x000000);m.glass.emissiveIntensity=enabled?.91:0;
  m.lamp.emissive.setHex(enabled?0xffcc61:0x000000);m.lamp.emissiveIntensity=enabled?2.9:0;
 };
 group.userData.setLights(false);
 return group;
}
