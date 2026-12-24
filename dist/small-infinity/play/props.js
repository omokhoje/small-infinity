import {grain} from './grain.js';
import * as T from './three.module.js';

// All dimensions in millimeters. Each object sits on local Y = 0.
const {PI, sin, cos, min, max, abs, floor, sqrt}=Math, TAU=2*PI;
const V=(x,y,z)=>new T.Vector3(x,y,z);
function rng(n){
 return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
}
function mesh(group,g,m){
 const obj=new T.Mesh(g,m);group.add(obj);return obj;
}
function painted(w,h,paint,linear=false){
 const canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;
 paint(canvas.getContext('2d'),w,h,rng(91201));
 const map=new T.CanvasTexture(canvas);
 if(!linear)map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=4;return map;
}
function poly(c,points,fill){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
 c.closePath();c.fillStyle=fill;c.fill();
}
function circle(c,x,y,r,fill,stroke,width){
 c.beginPath();c.arc(x,y,r,0,TAU);
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
function grad(c,y0,y1,colors){
 const g=c.createLinearGradient(0,y0,0,y1);colors.forEach(([t,col])=>g.addColorStop(t,col));return g;
}
let studio;
// A sky, dark trees, and two soft highlights for polished brass and glazed enamel.
function sky(){
 if(studio)return studio;
 const n=48;
 const faces=[
  (s,t)=>[1,-t,-s],(s,t)=>[-1,-t,s],(s,t)=>[s,1,t],
  (s,t)=>[s,-1,-t],(s,t)=>[s,-t,1],(s,t)=>[-s,-t,-1]
 ].map(face=>{
  const tile=document.createElement('canvas');tile.width=tile.height=n;
  const ctx=tile.getContext('2d'),raw=ctx.createImageData(n,n);
  for(let i=0;i<n*n;i++){
   const [X,Y,Z]=face(2*(i%n+.5)/n-1,2*(floor(i/n)+.5)/n-1);
   const m=sqrt(X*X+Y*Y+Z*Z),x=X/m,y=Y/m,z=Z/m;
   const pull=sin(x*17+z*15)*.055+.035*cos(x*40+z*18);
   const a=1/(1+Math.exp(-33*(y-.09+pull)));
   const b=1/(1+Math.exp(21*(y+.37)));
   const haze=Math.exp(-((y-.29)**2)*8)*a;
   const light=120*max(0,.7*x+.7*y+.13*z)**61+87*max(0,-.81*x+.47*y-.35*z)**23;
   raw.data.set([35+125*a+58*b+65*haze+light,46+143*a+62*b+42*haze+light,
    35+166*a+10*b+14*haze+.74*light,255],i*4);
  }
  ctx.putImageData(raw,0,0);return tile;
 });
 studio=new T.CubeTexture(faces);studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;return studio;
}
function finish(color,shine=30,reflection=.1,extra={}){
 return new T.MeshPhongMaterial({color,shininess:shine,specular:0x64635a,
  envMap:sky(),combine:T.MixOperation,reflectivity:reflection,...extra});
}
function surface(nx,ny,sample){
 const pos=[],uv=[],indices=[];
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const [p,u,w]=sample(i/nx,j/ny,i,j);
  pos.push(...p);uv.push(u,w);
  if(i&&j){
   const a=j*(nx+1)+i,b=a-nx-1;
   indices.push(b-1,a-1,a,b-1,a,b);
  }
 }
 const g=new T.BufferGeometry();
 g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
function shaft(group,profile,mat,segments=48){
 const lathe=new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),segments);
 // Local axial Y becomes +X.
 lathe.rotateZ(-PI/2);lathe.translate(0,3.5,0);
 return mesh(group,lathe,mat);
}
function coat(marked){
 return painted(2048,64,(ctx,w,h,r)=>{
  ctx.fillStyle=grad(ctx,0,h,[[0,'#ffc62e'],[.055,'#ffe268'],[.18,'#ffc833'],[.72,'#f7b31c'],[.96,'#e89a0e'],[1,'#ae6a11']]);
  ctx.fillRect(0,0,w,h);
  for(let i=0;i<1500;i++){
   ctx.fillStyle=r()>.45?'#cd640b0e':'#fff89917';ctx.fillRect(r()*w,r()*h,1+r()*38,r()*1.5);
  }
  if(marked){
   ctx.fillStyle='#38291f';ctx.textBaseline='middle';ctx.textAlign='center';
   ctx.font='bold 36px Georgia,serif';ctx.fillText('S M A L L   I N F I N I T Y',1220,34);
   ctx.font='bold 29px serif';ctx.fillText('•    G R A P H I T E    •',1644,33);
   circle(ctx,1902,32,24,'#38291f');ctx.fillStyle='#ffd957';ctx.font='bold 34px serif';ctx.fillText('2',1902,34);
   for(let i=0;i<8;i++){
    ctx.save();ctx.translate(928,32);ctx.rotate(PI*i/4);
    poly(ctx,[[0,-26],[-3,-6],[0,-1],[3,-6]],'#38291f');ctx.restore();
   }
  }
  for(let i=0;i<750;i++){
   const x=r()*w,y=r();
   ctx.fillStyle=r()>.69?'#fff1bb61':'#b6741a6b';
   ctx.fillRect(x,(y<.5?.02:.98)*h+(r()-.5)*5,r()*12+.6,r()*1.6+.3);
  }
 });
}
export function makePencil(){
 const group=new T.Group();group.name='No. 2 pencil';
 const woodMap=painted(512,512,(ctx,w,h,r)=>{
  ctx.fillStyle=grad(ctx,0,h,[[0,'#bd7541'],[.4,'#ffdda2'],[.63,'#eebb82'],[.88,'#d08c55'],[1,'#bd7541']]);
  ctx.fillRect(0,0,w,h);
  for(let i=0;i<6100;i++){
   const x=w*r(),y=h*r();
   ctx.strokeStyle=r()>.58?'#fff4c869':'#823f201f';ctx.lineWidth=r()*1.8+.32;
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+4+r()*99,y+.6-r()*1.2);ctx.stroke();
  }
 });
 const wood=finish(0xffffff,8,.026,{map:woodMap,specular:0x301a10});
 const paints=[false,true].map(flag=>finish(0xffffff,64,.092,{map:coat(flag)}));
 for(const paint of [...paints,wood]){
  paint.defines={...paint.defines,ENAMEL:1};
  paint.onBeforeCompile=grain
 }
 // A conical cutter leaves a scalloped transition where it meets each flat.
 const sharpenedEdge=(f,t)=>{
  const angle=(f+t)*PI/3;
  const y=3.5*((1-t)*cos(f*PI/3)+t*cos((f+1)*PI/3));
  const z=3.5*((1-t)*sin(f*PI/3)+t*sin((f+1)*PI/3));
  const x=21*Math.hypot(y,z)/3.5+.086*sin(17*angle)+.05*sin(61*angle);
  return [x,y,z];
 };
 for(let f=0;f<6;f++){
  const paint=surface(1,18,(s,t)=>{
   const [x,y,z]=sharpenedEdge(f,t);
   return [[x+(157-x)*s,3.5+y,z],s,1-t];
  });
  mesh(group,paint,paints[(f===1||f===3||f===5)?1:0]);
  const cedar=surface(1,18,(s,t)=>{
   const [x,y,z]=sharpenedEdge(f,t),a=Math.atan2(z,y);
   return [[4.8+(x-4.8)*s,3.5+.80*cos(a)*(1-s)+y*s,.80*sin(a)*(1-s)+z*s],s,(f+t)/6];
  });
  mesh(group,cedar,wood);
 }
 shaft(group,[[0,0],[.025,.055],[.34,.135],[4.8,.801],[4.815,.80],[4.815,0]],finish(0x343238,58,.15));
 const brass=finish(0xd69840,82,.32,{specular:0xffe5b0});
 const ferrule=finish(0xe1c48b,95,.35,{specular:0xffebb9});
 const profile=[[156.91,0],[156.91,3.39],[157,3.49],[157.26,3.5],[157.4,3.365]];
 for(const start of [157.5,167.5]){
  for(let i=0;i<3;i++){
   let x=start+i*.66;
   profile.push([x,3.365],[x+.16,3.49],[x+.36,3.49],[x+.56,3.365]);
  }
 }
 profile.push([169.6,3.365],[169.72,3.49],[170.12,3.49],[170.2,3.39],[170.2,0]);
 shaft(group,profile,ferrule);
 shaft(group,[[161.08,3.36],[161.16,3.405],[165.72,3.405],[165.8,3.36]],finish(0x252f2b,39,.09));
 for(const x of [161.55,165.12])shaft(group,[[x,3.404],[x+.01,3.42],[x+.19,3.42],[x+.20,3.404]],brass);
 const rubber=painted(128,128,(c,w,h,r)=>{
  c.fillStyle='#ef8282';c.fillRect(0,0,w,h);
  for(let i=0;i<4300;i++){
   c.fillStyle=r()>.65?'#ffdaba3a':'#69162d27';c.fillRect(r()*w,r()*h,1.4,1);
  }
 });
 shaft(group,[[170.12,0],[170.12,3.16],[170.38,3.23],[179.19,3.23],[179.69,3.14],[179.94,3.08],[180,3.02],[180,0]],
  finish(0xffffff,10,.029,{map:rubber,specular:0x2e1419}));
 // Rest the hexagon on a flat. A 3 mm center height seats the paint,
 // ferrule and eraser just into the soil, leaving only the tapered tip
 // raised. Bake into the same positions used by the contact index.
 for(const part of group.children){
  part.geometry.translate(0,-3.5,0).rotateX(PI/6).translate(0,3,0);
 }
 return group;
}

function patina(emboss){
 return painted(1100,480,(ctx,w,h,r)=>{
  ctx.fillStyle=emboss?'#929292':grad(ctx,0,h,[[0,'#90632f'],[.17,'#e5ac52'],[.28,'#ffe597'],[.55,'#cf9642'],[.69,'#e6bc65'],[.87,'#c78b39'],[1,'#755123']]);
  ctx.fillRect(0,0,w,h);
  for(let i=0;i<16300;i++){
   const tone=r();
   ctx.fillStyle=emboss?(tone>.4?'#69696935':'#ffffff38'):(tone>.4?'#77431732':'#fff1bc40');
   ctx.fillRect(w*r(),h*r(),.23+r()*20,.3+r()*.77);
  }
  for(let i=0;i<240;i++){
   const x=w*r(),y=h*r();
   ctx.strokeStyle=emboss?'#3232325c':(r()>.5?'#563a1855':'#fff4ab66');
   ctx.lineWidth=.4+.8*r();ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+81*(r()-.5),y+26*(r()-.5));ctx.stroke();
  }
  ctx.save();ctx.scale(20,20);ctx.translate(0,12);
  const dark=emboss?'#232323':'#764719',light=emboss?'#f0f0f0':'#fce195';
  // Recessed stamps on the bow.
  for(const [x,y,radius,thickness] of [[43.6,0,10.16,.28],[43.6,0,9.57,.09],[47.3,0,4.12,.22],[47.3,0,3.74,.1]]){
   circle(ctx,x,y-.09,radius,null,light,thickness+.09);circle(ctx,x,y,radius,null,dark,thickness);
  }
  for(let i=0;i<52;i++){
   const a=TAU*i/52;
   circle(ctx,43.6+8.92*cos(a),8.92*sin(a),i%2?.09:.14,dark);
  }
  for(const [offset,col] of [[-.10,light],[0,dark]]){
   ctx.save();ctx.translate(39.2,offset);ctx.rotate(.14);
   for(let j=0;j<8;j++){
    let L=j%2?1.8:3.1;
    poly(ctx,[[0,-L],[-.43,-.69],[0,-.23],[.43,-.69]],col);ctx.rotate(PI/4);
   }
   circle(ctx,0,0,.45,col);ctx.restore();
  }
  for(const z of [-6.25,6.25]){
   ctx.fillStyle=dark;ctx.font='bold 1.84px Georgia,serif';ctx.textAlign='center';
   ctx.textBaseline='middle';ctx.fillText(z<0?'O R B I T':'0 5 5',43.6,z);
  }
  // Parallel bitting grooves run toward the shoulder.
  for(const z of [.2,2.48]){
   ctx.fillStyle=dark;ctx.fillRect(1,z,29,.48);
   ctx.fillStyle=light;ctx.fillRect(1,z+.48,29,.12);
  }
  ctx.restore();
 });
}
function keyOutline(){
 const shape=new T.Shape();
 shape.moveTo(.16,-.36);
 const lower=[[2.45,-3.94],[30.74,-3.94],[30.74,-5.62],[33.86,-5.62]];
 for(const p of lower)shape.lineTo(...p);
 shape.absarc(43.6,0,11.24,-PI*5/6,PI*5/6,false);
 const upper=[[30.74,5.62],[30.74,3.94],[28.16,3.94],[26.72,2.16],[25.54,2.16],[24.1,3.94],
  [23.18,3.94],[20.42,1.16],[19.52,1.16],[16.96,3.94],[15.78,3.94],[14.29,2.64],[13.66,2.64],
  [12.17,3.94],[11,3.94],[8.65,.74],[7.43,.74],[5.37,3.25],[3.73,3.25],[.16,.54]];
 for(const p of upper)shape.lineTo(...p);
 shape.closePath();
 const hole=new T.Path();hole.absarc(47.3,0,3.36,0,TAU,true);shape.holes.push(hole);
 return shape;
}
export function makeKey(){
 const group=new T.Group();group.name='Brass house key';
 const aged=finish(0xffffff,49,.168,{map:patina(false),bumpMap:patina(true),bumpScale:.026,specular:0xd3a256});
 const edge=finish(0xc48638,84,.25,{specular:0xf9d687});
 const main=new T.ExtrudeGeometry(keyOutline(),{
  curveSegments:54,depth:1.74,bevelSize:.16,bevelThickness:.16,bevelSegments:3,steps:1
 });
 const p=main.getAttribute('position'),uv=main.getAttribute('uv');
 for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/55,(p.getY(i)+12)/24);
 main.rotateX(-PI*.5);main.translate(0,.16,0);
 // Sink the lower bevel beneath the soil all the way around each tooth.
 // Leave the top, embossing and key-ring opening in their original places.
 for(let i=0;i<p.count;i++)if(p.getY(i)<.17)p.setY(i,p.getY(i)-.19);
 mesh(group,main,[aged,edge]);
 // Two real relief rails catch a thin highlight even at grazing incidence.
 const rails=finish(0xe1ae56,82,.19,{specular:0xe9c675});
 for(const z of [.84,3.06]){
  const shape=new T.Shape();let x=z>1?2.89:1.49;
  shape.moveTo(x,-z-.51);shape.lineTo(29.36,-z-.51);shape.lineTo(29.74,-z-.25);
  shape.lineTo(29.36,-z);shape.lineTo(x,-z);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:.054,bevelSize:.09,bevelThickness:.09,bevelSegments:2});
  geo.rotateX(-PI/2);geo.translate(0,2.056,0);mesh(group,geo,rails);
 }
 return group;
}

// A hand-painted alpine roundel on pebbled blue enamel.
function enamelMap(){
 return painted(1536,512,(ctx,w,h,r)=>{
  ctx.fillStyle=grad(ctx,0,h,[[0,'#39749b'],[.068,'#69bed9'],[.34,'#87d1e8'],[.84,'#60adcf'],[.961,'#397d9b'],[1,'#224a65']]);
  ctx.fillRect(0,0,w,h);
  for(let i=0;i<6900;i++){
   const x=w*r(),y=h*r(),size=.1+1.45*r()**7;
   circle(ctx,x,y,size,r()>.68?'#f8f8dca9':'#203f6554');
   if(size>1.25)circle(ctx,x+1.7,y+.8,size*.4,'#fffaf493');
  }
  for(const y of [29,470]){
   ctx.fillStyle='#234a6cde';ctx.fillRect(0,y,w,2);
   ctx.fillStyle='#edffefb8';ctx.fillRect(0,y+5,w,1.5);
  }
  const cream='#fff3cc',blue='#183854',gold='#fcb34c';
  ctx.save();ctx.translate(w/2,h*.50);
  circle(ctx,0,0,128,null,blue,2);
  circle(ctx,0,0,122,blue,cream,4);
  ctx.save();ctx.beginPath();ctx.arc(0,0,117,0,TAU);ctx.clip();
  ctx.fillStyle=grad(ctx,-118,30,[[0,'#183353'],[.68,'#266482'],[1,'#b7d7c3']]);ctx.fillRect(-130,-130,260,260);
  circle(ctx,44,-46,33,gold);
  // A painted constellation and a few pinpricks of light.
  for(let i=0;i<36;i++){
   const x=r()*209-106,y=-r()*112;
   if(Math.hypot(x-44,y+46)>41)circle(ctx,x,y,r()*.95+.45,cream);
  }
  for(const [x,y,z] of [[-33,-79,7],[-73,-49,4],[12,-90,4.5],[86,-33,4.5]]){
   poly(ctx,[[x,y-z],[x+1,y-1],[x+z*.72,y],[x+1,y+1],[x,y+z],[x-1,y+1],[x-z*.72,y],[x-1,y-1]],cream);
  }
  poly(ctx,[[-138,83],[-78,-8],[-57,7],[-35,-20],[-17,0],[21,-29],[44,-1],[68,-16],[125,32],[128,124],[-138,124]],'#e78142');
  poly(ctx,[[-126,70],[-68,1],[-54,-4],[-23,-53],[-5,-29],[12,-20],[26,9],[55,30],[126,1],[139,135],[-149,135]],cream);
  poly(ctx,[[-142,41],[-74,22],[-46,-8],[-51,9],[-31,-8],[-22,-37],[-23,-13],[-7,0],[8,-6],[35,29],[90,6],[134,49],[134,129],[-139,129]],'#336486');
  poly(ctx,[[-35,59],[35,0],[42,3],[62,-25],[81,2],[97,6],[118,29],[140,121],[-53,127]],cream);
  poly(ctx,[[-127,16],[-86,31],[-62,17],[-42,20],[-12,45],[28,15],[53,12],[62,-14],[71,11],[86,9],[109,38],[134,18],[125,134],[-136,134]],'#184561');
  poly(ctx,[[-120,43],[-83,46],[-30,63],[8,55],[30,55],[75,47],[128,32],[122,128],[-121,127]],'#ecad64');
  for(let i=0;i<28;i++){
   ctx.fillStyle= r()>.47?cream:blue;ctx.fillRect(r()*156-78,r()*34+54,4+r()*17,.45+1.05*r());
  }
  poly(ctx,[[-133,28],[-75,56],[-26,86],[14,84],[51,68],[81,59],[134,35],[134,130],[-132,131]],blue);
  for(const side of [-1,1])for(let i=0;i<17;i++){
   const x=(34+i*4.7)*side,y=82-abs(x)*.31,b=17+r()*58;
   ctx.fillStyle=blue;ctx.fillRect(x-1,y-b*.88,2,b*.93);
   for(let j=0;j<4;j++){
    const z=y-b+j*b*.18,span=b*(.064+j*.033);
    poly(ctx,[[x,z],[x-span,z+b*.29],[x,z+b*.27],[x+span,z+b*.29]],blue);
   }
  }
  ctx.restore();
  // Brush breaks and subtle flecks of the underlying glaze.
  for(let i=0;i<1450;i++){
   let a=r()*TAU,l=sqrt(r())*125;
   ctx.fillStyle='#8ad1e959';ctx.fillRect(cos(a)*l,sin(a)*l,.18+1.85*r(),.1+r()*.9);
  }
  ctx.restore();
 });
}
export function makeMug(){
 const group=new T.Group();group.name='Blue enamel camp mug';
 const enamel=finish(0xffffff,78,.103,{map:enamelMap(),specular:0x84979a});
 const blue=finish(0x75bddc,84,.135,{specular:0xc6cbd3});
 const rim=finish(0x102a47,99,.23,{specular:0xe8f4fc});
 const cream=finish(0xfff3d9,42,.073,{vertexColors:true,specular:0xb7b5a1});
 function jacket(profile,material,inside=false){
  const lathe=new T.LatheGeometry(profile.map(p=>new T.Vector2(p[0],p[1])),112,-PI);
  const p=lathe.getAttribute('position'),uv=lathe.getAttribute('uv'),colors=[];
  for(let i=0;i<p.count;i++){
   const h=p.getY(i);
   uv.setY(i,h/90);
   if(inside){
    const v=.27+.73*(h/88)**1.3;
    colors.push(v,v,v);
   }
  }
  if(inside)lathe.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return mesh(group,lathe,material);
 }
 // Join the rolled base directly to the wall. Its solid bottom extends
 // into the ground so a microscopic observer meets the enamel at grade.
 jacket([[41.56,1.3],[41.65,2.22],[41.7,4.13],[41.7,87.8]],enamel);
 jacket([[0,-.08],[41.55,-.08],[41.66,.14],[41.7,.47],[41.7,.93],[41.67,1.15],[41.56,1.3]],rim);
 jacket([[41.7,87.8],[39.33,87.8],[39.24,9.82],[39,8.32],[38,6.85],[35.7,5.69],[32.4,5.31],[0,5.31]],cream,true);
 const lip=mesh(group,new T.TorusGeometry(41.2,1.8,16,112),rim);
 lip.rotation.x=PI*.5;lip.position.y=88.2;
 const points=[[40,72],[52,72],[61,69],[67,63],[69.9,53],[70,45],[68.3,34.5],[64,27],[56,20.5],[48,18],[40,18]];
 const path=new T.CatmullRomCurve3(points.map(([x,y])=>V(x,y,0)));
 const handle=mesh(group,new T.TubeGeometry(path,56,3.8,16,false),blue);
 handle.scale.z=1.04;
 for(const y of [72,18]){
  const lug=mesh(group,new T.SphereGeometry(1,24,12),blue);lug.position.set(41.21,y,0);lug.scale.set(2.47,4.52,4.5);
 }
 return group;
}
