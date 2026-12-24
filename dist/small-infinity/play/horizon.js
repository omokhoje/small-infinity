import {makeLawnBorder,softenGrass} from './lawn.js';
import {makePathside} from './pathside.js';
import * as T from './three.module.js';
import {makeMug,makePencil,makeKey} from './props.js';
import {makeTree,makeTable} from './beyond.js';
import {yard,carX,carZ} from './land.js';
import {makeCar} from './car.js';
import {makeHouse,makeFence} from './home.js';
import {people,surveyor} from './person.js';
import {contactGrain} from './grain.js';
import {makeGrit} from './grit.js';
import {floorAt} from './garden.js';

const vec=(...a)=>new T.Vector3(...a), {abs,hypot,min,max,PI,sin,cos}=Math;
const G=-5;
export const outer=[
 {name:'House key',p:vec(54,-2.8,48),r:6,offset:3,size:55,unit:'Length',act:'Sound the key',desc:'The teeth cut into this key rise like ridges. Walk along the blade or rise above it to see how they fit together.',start:[54,57,0],wide:57},
 {name:'Pencil',p:vec(-23,-2,-57),r:4.3,offset:3.6,size:180,unit:'Length',act:'Tap the graphite',desc:'At one end the sharpened tip comes almost to a point. At the other, the eraser is far enough away to turn a short pencil into a long journey.',start:[-10,-49,0],wide:150},
 {name:'Enamel mug',p:vec(-135,0,-62),r:12,offset:32,size:90,unit:'Height',act:'Chime the mug',desc:'A straight line to the other side runs through ceramic. Travel around the cup, or fly above its rim to look inside.',start:[-135,-59,0],wide:175},
 {name:'Picnic table',p:vec(620,0,-2038),r:72,offset:160,size:1800,unit:'Tabletop length',act:'Knock on wood',desc:'Look up from the foot of the table. Its top is 2.5 ft above you. Choose Crawl to follow a sloping leg toward the tabletop.',start:[620,-1770,0],wide:2280},
 {name:'Old oak',p:vec(3800,0,-4200),r:300,offset:1400,size:15000,unit:'Tree height',act:'Stir the leaves',desc:'A beetle can climb the trunk from its roots. Try pulling the camera back until you can see the whole tree, then return to body scale.',start:[3800,-3400,0],wide:19300},
 {name:'The crossing',p:vec(-60,-3.86,20.75),r:.15,offset:.245,size:1,unit:'Air gap',act:'Light the beacon',desc:'Two copper jaws leave a slit 3.1 thou wide. Behind them an air gap of 39.4 thou cuts across the entire platform. Can you reach the golden beacon?',start:[-60,25,0],wide:8},
 {name:'Car',p:vec(carX-1360,-5,carZ+877),r:272,offset:305,size:4450,unit:'Length',act:'Flash the lights',desc:'You are by the front tire. Its diameter alone is 2.2 ft. Step back to see the wheel, the door and the full length of the car.',start:[carX-1360,carZ+1110,0],wide:5750,center:[carX,735,carZ],yaw:.68,pitch:-.24},
 {name:'House',p:vec(-6400,-5,-7300),r:680,offset:890,size:8600,unit:'Roof height',act:'Switch porch lights',desc:'You are on the path to a two-story house. At beetle scale, the first 5.9 in step is a cliff. Crawl up the brick or fly up to the porch.',start:[-6400,-6700,0],wide:15700,center:[-6400,3880,-12600],yaw:-.485,pitch:-.21},
 {name:'Picket fence',p:vec(9682.5,-5,1114),r:2500,offset:280,size:1800,unit:'Post height',act:'Knock on wood',desc:'The fence is 39.4 ft long. Most visitors face a 1.8 in gap. A beetle starts in front of a post to try climbing it. How far apart are the sides at your size?',start:[9682.5,2780,0],wide:11200,center:[9600,942,1100],yaw:-.37,pitch:-.20}
];
export const nearTest=(x,z)=>abs(x+60)<4.1&&abs(z-23)<7.5;
function painted(width,height,draw){
 const el=document.createElement('canvas');el.width=width;el.height=height;
 draw(el.getContext('2d'),width,height);
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map
}
const mat=(color,extra={})=>new T.MeshPhongMaterial({color,specular:0x39362c,shininess:42,...extra});
function box(where,x,y,z,w,h,d,m){
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);where.add(o);return o
}
function plane(where,x,y,z,w,d,m){
 const o=new T.Mesh(new T.PlaneGeometry(w,d),m);
 o.rotation.x=-PI/2;o.position.set(x,y,z);where.add(o);return o
}
function crossing(scene){
 const group=new T.Group();group.position.set(-60,-4,25);scene.add(group);
 const top=painted(1024,1280,(ctx,w,h)=>{
  const grad=ctx.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#407480');grad.addColorStop(1,'#134047');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  for(let i=0;i<50000;i++){ctx.fillStyle='rgba(255,255,224,.07)';ctx.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*3,1)}
  ctx.fillStyle='#ffdf88';
  for(let j=0;j<60;j++){
   const len=j%10===0?109:j%5===0?72:41;
   for(let x of [0,w-len])ctx.fillRect(x,j*h/60,len,j%5===0?5:2);
   if(!(j%10)){ctx.font='bold 34px monospace';ctx.fillText(j/10,124,j*h/60+11)}
  }
  for(let x of [w*.5-9,w*.5+8])ctx.fillRect(x,0,2,h);
  for(let j=0;j<h;j+=28)ctx.fillRect(w*.5-2,j,4,9);
  for(let y of [0,h-18]){ctx.fillStyle='#e6a14b';ctx.fillRect(0,y,w,18)}
 });
 const brass=mat(0xd88a45,{specular:0xffe6b0,shininess:20}),edge=mat(0xffe4a3),steel=mat(0x174853);
 for(const z of [1,-5.5]){
  const depth=z===1?6:5;
  box(group,0,-.51,z,4.8,1.018,depth,steel);
  plane(group,0,0,z,4.8,depth,mat(0xffffff,{map:top}));
  for(let side of [-1,1])box(group,side*2.398,-.12,z,.012,.065,depth,brass);
 }
 for(const side of [-1,1]){
  const x=side*1.22;
  box(group,x,.105,-1,2.36,.21,.186,brass);
  box(group,x,.197,-1,2.36,.012,.191,edge);
  box(group,side*.046,.105,-.906,.012,.21,.002,edge);
  for(let j=0;j<18;j++)box(group,side*(.17+.127*j),.05,-.906,.005,j%4?.036:.085,.002,steel);
 }
 const glow=new T.Mesh(new T.IcosahedronGeometry(.139,2),mat(0xffca41,{emissive:0xff7c00,emissiveIntensity:.76,flatShading:true}));
 glow.position.set(0,.14,-4.25);group.add(glow);
 const halo=painted(128,128,ctx=>{
  const q=ctx.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'#fffedc');q.addColorStop(.33,'#ffd34d6e');q.addColorStop(1,'#ea831000');ctx.fillStyle=q;ctx.fillRect(0,0,128,128);
 });
 const sprite=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));sprite.scale.setScalar(.93);sprite.position.copy(glow.position);group.add(sprite);
 return {group,glow,sprite};
}
export function makeHorizon(scene,soft){
 // Landmarks are permanent. Three tests each mesh against the live
 // frustum, including the same scaled far plane that the terrain uses.
 function add(g,x,z){
  g.position.set(x,G,z);scene.add(g);return g
 }
 const pencil=add(makePencil(),-32,-57);
 const key=add(makeKey(),38,48),mug=add(makeMug(),-135,-105);
 const table=add(makeTable(),0,-2600),tree=add(makeTree(),3800,-5400);
 const car=add(makeCar(),...yard[0]),house=add(makeHouse(),...yard[1]);
 const fence=add(makeFence(),...yard[2]);
 const figures=[],figure=surveyor(soft),grit=makeGrit(),closeDetails=[];
 const border=makeLawnBorder();scene.add(border);
 const verge=makePathside();verge.position.set(-6400,G,-6700);scene.add(verge);
 for(const [id,[x,z,heading]] of Object.entries(people)){
  const person=figure.clone();
  if(+id!==13){
   // Distinct jackets make the people recognizable across viewpoints.
   const body=person.children[0],tint=body.geometry.clone(),c=tint.attributes.color;
   const cloth=new T.Color(({8:0x71bdd0,9:0x9f6750,11:0x609b88,12:0xd46b4e})[id]);
   for(let i=0;i<c.count;i++)if(c.getX(i)>.72&&c.getY(i)<.55)c.setXYZ(i,cloth.r,cloth.g,cloth.b);
   body.geometry=tint
  }
  person.position.set(x,G,z);person.rotation.y=heading;scene.add(person);figures.push(person);
 }
 for(const id of [5,6,7,8,9,11,12,13]){
  const [x,z,heading]=outer[id-5].start;
  const detail=grit.clone();
  // Scatter the fragments once per place, never when an organism changes.
  detail.rotation.y=-heading+({5:-.14,6:.12,7:-.06,8:.16,9:-.12,11:-.09,13:.08}[id]||0);
  if([5,7,9,11].includes(id))detail.scale.x=-1;
  detail.position.set(x,G,z);scene.add(detail);closeDetails.push(detail)
 }
 // The second patch is physically attached to the base of the first
 // riser. It can also be reached by crossing the path without a jump.
 const footing=grit.clone();footing.position.set(-6400,G,-7300);
 footing.rotation.y=Math.PI;scene.add(footing);closeDetails.push(footing);
 const test=crossing(scene);
 let randomSeed=200462;
 const rnd=()=>((randomSeed=Math.imul(randomSeed,1664525)+1013904223>>>0)/4294967296);
 // Surround the millimeter geometry with a continuous full-scale lawn.
 // Repeatable mip-filtered yard texture. The GPU integrates small
 // details automatically at shallow angles and high travel speeds.
 const field=new Uint8Array(256*256);
 let seed=18321;
 for(let i=0;i<field.length;i++)field[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)>>>24;
 const fieldMap=new T.DataTexture(field,256,256,T.RedFormat);
 fieldMap.wrapS=fieldMap.wrapT=T.RepeatWrapping;
 fieldMap.generateMipmaps=true;fieldMap.minFilter=T.LinearMipmapLinearFilter;
 fieldMap.magFilter=T.LinearFilter;fieldMap.needsUpdate=true;
 const tile=vec();
 contactGrain(tree.children[0],fieldMap,tile,true);
 contactGrain(table.children[0],fieldMap,tile,true);
 for(const mesh of car.children)if(mesh.material?.isMeshPhongMaterial)contactGrain(mesh,fieldMap,tile,false);
 const lawn=new T.ShaderMaterial({
  uniforms:{fieldMap:{value:fieldMap},rootShade:{value:border.userData.shade},pathShade:{value:verge.userData.shade},parkingPad:{value:new T.Vector2(carX,carZ-80)},tileOrigin:{value:new T.Vector2()}},
  vertexShader:`
#include <logdepthbuf_pars_vertex>
varying vec2 local;void main(){local=vec2(position.x,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 vFragDepth=1.0+gl_Position.w;vIsPerspective=1.0;
}`,
  fragmentShader:`
#include <logdepthbuf_pars_fragment>
varying vec2 local;uniform vec2 tileOrigin,parkingPad;
   uniform sampler2D rootShade,pathShade,fieldMap;
   float softShadow(vec2 offset,vec2 width){
    vec2 u=2.*offset/width;
    return 1.-.68*(1.-smoothstep(.0,1.,dot(u,u)));
   }
   float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
   float noise(vec2 p){return texture2D(fieldMap,(p+.5)/256.).r;}
   // Sample each physical grain band only where the pixels resolve it.
   // Split the integer tile index from the local fraction before scaling
   // to keep a texture fixed under even a one-micrometre camera.
   float grainBand(float rate,float footprint){
    float contrast=1.-smoothstep(.23,.94,footprint*rate);
    if(contrast<.001)return .5;
    vec2 t=local*rate,f=fract(t),i=mod(floor(t)+tileOrigin*rate,4096.);
    f=f*f*(3.-2.*f);
    vec2 j=mod(i+1.,4096.);
    float n=mix(mix(hash(i),hash(vec2(j.x,i.y)),f.x),mix(hash(vec2(i.x,j.y)),hash(j),f.x),f.y);
    return mix(.5,n,contrast);
   }
   void main(){
#include <logdepthbuf_fragment>

    vec2 q=local+tileOrigin;
    float px=max(length(dFdx(local)),length(dFdy(local)));
    float r=length(q),a=noise(q*.0021)*.48+noise(q*.011)*.32+noise(q*.1)*.20;
    float grains=noise(q*1.4)*.51+grainBand(7.,px)*.31+grainBand(32.,px)*.18;
    vec3 grass=mix(vec3(.018,.065,.031),vec3(.235,.32,.074),a*a);
    vec3 sand=mix(vec3(.042,.021,.009),vec3(.37,.21,.093),grains*grains);
    vec3 col=mix(sand,grass,smoothstep(50.,221.,r+50.*a-10.));
    vec2 pad=abs(q-parkingPad)-vec2(3500.,2110.);
    vec2 path=abs(q+vec2(6400.,6450.))-vec2(1030.,1150.);
    float aa=max(.001,.72*px);
    float pave=1.-smoothstep(-aa,aa,min(max(pad.x,pad.y),max(path.x,path.y)));
    vec2 slab=abs(fract((q+16.)/1000.)-.5);
    float seam=500.-1000.*max(slab.x,slab.y);
    float joint=(1.-smoothstep(2.-aa,5.+aa,seam))*min(1.,4./aa);
    joint=mix(joint,.014,smoothstep(24.,110.,px));
    col=mix(col,vec3(.34,.334,.294)*(.77+.32*grains+.22*a-.54*joint),pave);
    // Ground shadows share the turf depth at every body size.
    vec2 verge=q+vec2(6400.,6700.);
    float roots=texture2D(rootShade,q/1800.+.5).a*(1.-smoothstep(815.,900.,max(abs(q.x),abs(q.y))));
    float debris=texture2D(pathShade,verge/1024.+.5).a*(1.-smoothstep(460.,512.,max(abs(verge.x),abs(verge.y))));
    float light=(1.-.89*roots)*(1.-.87*debris);
    light*=softShadow(q-parkingPad-vec2(0.,90.),vec2(7080.,3460.));
    light*=softShadow(q-parkingPad-vec2(0.,60.),vec2(5400.,2450.));
    light*=softShadow(q+vec2(6400.,12600.),vec2(16000.,14000.));
    light*=softShadow(q-vec2(9600.,1190.),vec2(21000.,820.));
    light*=softShadow(q+vec2(0.,2390.),vec2(2650.,2100.));
    light*=softShadow(q-vec2(3500.,-3580.),vec2(10100.,7600.));
    if(r<270.){
     light*=softShadow(q-vec2(56.,-55.),vec2(207.,19.));
     light*=softShadow(q-vec2(64.,49.),vec2(72.,24.));
     light*=softShadow(q+vec2(135.,95.),vec2(126.,118.));
     light*=softShadow(q+vec2(60.,-23.),vec2(6.4,14.));
    }
    if(px<.013){
      float dust=grainBand(75.,px)*.55+grainBand(228.,px)*.31+grainBand(604.,px)*.14;
      dust+=.2*(grainBand(1743.,px)-.5)+.1*(grainBand(3951.,px)-.5);
      col*=mix(1.,.57+.86*dust+.21*smoothstep(.66,.76,dust),1.-smoothstep(.002,.013,px));
    }
    float s=.49+.42*noise(q/310.+2.)+.06*grains;
    gl_FragColor=vec4(mix(vec3(.002,.006,.008),col*s*(.9+.28*grains),light),1.);
   }`
 });
 // Drop the central portion below the soil, with a shared rim at ±48 mm.
 // Use a fine mesh locally to keep the intersections stable at cell scale.
 const coords=[0,12,24,32,40,44,46,47,48,49,50,52,55,58,60,62,66,72,80,94,110,140,180,240,320,450,650,900,1300,1800,2500,3400,4400,5400,6500,8000,10000,13500,16000,20000,26000,36000,47500];
 const axis=coords.slice(1).reverse().map(v=>-v).concat(coords);
 const mesh=new T.PlaneGeometry(1,1,axis.length-1,axis.length-1);
 const vertices=mesh.attributes.position;
 for(let k=0;k<vertices.count;k++){
  let x=axis[k%axis.length],z=axis[Math.floor(k/axis.length)];
  vertices.setXYZ(k,x,-z,max(abs(x),abs(z))<48?-1.2:0);
 }
 const turf=new T.Mesh(mesh,lawn);turf.rotation.x=-PI/2;turf.position.y=G;scene.add(turf);
 // Very large ground triangles can swallow the player when its feet are
 // microns from the camera. Use a finer grid in local coordinates wherever
 // the whole visible patch is on the flat yard outside the garden centre.
 const rings=[0,.012,.08,.2,.4,.6,.8,1,2,4,8,16,32,64,128,256,512,1024,2048,4096,8192,16384,32768];
 const cuts=rings.slice(1).reverse().map(v=>-v).concat(rings);
 const grid=new T.PlaneGeometry(1,1,cuts.length-1,cuts.length-1);
 for(let i=0;i<grid.attributes.position.count;i++){
  grid.attributes.position.setXYZ(i,cuts[i%cuts.length],-cuts[Math.floor(i/cuts.length)],0);
 }
 const nearTurf=new T.Mesh(grid,lawn);nearTurf.rotation.x=-PI/2;nearTurf.visible=false;scene.add(nearTurf);
 // Curved clusters of blades with a clear path around the larger models.
 const pos=[],colors=[],idx=[];
 function blade(x,z,h,a,w){
  const k=pos.length/3,bend=rnd()*.52,c=new T.Color(0x154729).lerp(new T.Color(0xb7c946),rnd()*.81);
  for(let j=0;j<4;j++){
   let f=j/3,b=h*bend*f*f;
   for(let sign of [-1,1]){
    let r=sign*w*(1-f*f*.99);
    pos.push(x+cos(a)*b+sin(a)*r,G-.08+h*f,z+sin(a)*b-cos(a)*r);
    let t=(.28+.72*f)*(sign<0?.77:1);colors.push(c.r*t,c.g*t,c.b*t);
   }
   if(j){let i=k+2*j;idx.push(i-2,i-1,i,i-1,i+1,i)}
  }
 }
 for(let n=0;n<1700;n++){
  let a=rnd()*2*PI,r=85+Math.pow(rnd(),2.3)*3800,x=cos(a)*r,z=sin(a)*r;
  if((abs(z+57)<20&&abs(x-58)<112)||hypot(x+135,z+105)<94||hypot(x-65,z-48)<51||hypot(x+60,z-23)<18||abs(x)<50&&z<0&&z>-110)continue;
  for(let j=0;j<6;j++)blade(x,z,5+rnd()*37,j*1.046+rnd()*.8,.54+rnd()*2)
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);
 const grass=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));scene.add(softenGrass(grass));
 // Keep the large landscape legible from above.
 const hillside=new T.Group();scene.add(hillside);
 const rocks=new T.IcosahedronGeometry(1,1),wood=mat(0x513321),trunk=new T.CylinderGeometry(140,280,4500,8);
 const leaves=[0x285942,0x3a692f,0x436e4a,0x688436].map(color=>new T.MeshLambertMaterial({color,flatShading:true}));
 const grove=new T.InstancedMesh(rocks,new T.MeshLambertMaterial({flatShading:true}),36*13);
 const stems=new T.InstancedMesh(trunk,wood,36);
 hillside.add(grove,stems);
 const tr=new T.Object3D();
 for(let k=0;k<36;k++){
  let a=2*PI*k/36,r=24000+rnd()*4700,x=r*cos(a),z=r*sin(a),h=2600+rnd()*5500;
  stems.setMatrixAt(k,new T.Matrix4().makeTranslation(x,2100,z));
  for(let j=0;j<13;j++){
   const theta=j*2.4,radius=j==0?0:1100+1300*rnd(),d=1150+1050*rnd();
   tr.position.set(x+cos(theta)*radius,h*(.27+(.62*j)/13),z+sin(theta)*radius);
   tr.scale.set(d*1.2,d*.83,d);tr.rotation.set(.3*rnd(),theta,.5*rnd()-.25);tr.updateMatrix();
   grove.setMatrixAt(k*13+j,tr.matrix);
   grove.setColorAt(k*13+j,leaves[k%4].color.clone().multiplyScalar(.52+j*.04+rnd()*.4));
  }
 }
 const spikes=new T.IcosahedronGeometry(.011,1),amber=mat(0xffbd38,{emissive:0x8a3505,flatShading:true});
 const specks=new T.InstancedMesh(spikes,amber,560);
 for(let i=0;i<560;i++){
  let a=rnd()*PI*2,d=i<90?.035+rnd()*.49:.45+rnd()*7.6,x=cos(a)*d,z=4+sin(a)*d,s=.18+rnd()*.84;
  if(i===0){x=.018;z=3.936;s=1}
  let matrix=new T.Matrix4().makeScale(s,s*.92,s);matrix.setPosition(x,floorAt(x,z)+s*.009,z);specks.setMatrixAt(i,matrix)
 }
 scene.add(specks);
 const ripple=new T.Mesh(new T.RingGeometry(.972,1,112),new T.MeshBasicMaterial({color:0xffdc88,transparent:true,side:T.DoubleSide,depthWrite:false}));scene.add(ripple);ripple.rotation.x=-PI/2;ripple.visible=false;
 let cast=-1,t0=0,lightsOff=-1;
 const surfaces={5:key,6:pencil,7:mug,8:table,9:tree.children[0],10:test.group,11:car,12:house,13:fence};
 return {surfaces,figures,verge,closeDetails,activate(id,time){
  cast=id;t0=time;
  const s=outer[id-5];ripple.position.copy(s.p);ripple.position.y+=.04;
  if(id===7)ripple.position.set(-135,85.18,-105);
  if(id===8)ripple.position.set(0,745.5,-2600);
  if(id===9)ripple.position.set(3800,-4,-5400);
  if(id===11){car.userData.setLights(true);lightsOff=time+1.75}
  if(id===12)house.userData.setLights(!house.userData.lit);
  if(id===13)ripple.position.set(9682.5,-3,1114);
 },update(t,p,cam,wide,frame){
  tile.set(cam.position.x%128,cam.position.y%128,cam.position.z%128);
  if(lightsOff>0&&t>lightsOff){car.userData.setLights(false);lightsOff=-1}
  const near=cam.far<Math.hypot(cam.position.x,cam.position.z)-104;
  turf.visible=!near;nearTurf.visible=near;
  const x=near?Math.round(cam.position.x):0,z=near?Math.round(cam.position.z):0;
  nearTurf.position.set(x,G,z);lawn.uniforms.tileOrigin.value.set(x,z);
  for(const detail of closeDetails)detail.visible=detail.position.distanceTo(cam.position)<min(800,cam.far+40);
  // Keep the grove and grass in the same world when moving or zooming.
  // Tiny near-leaf motes need no draw once smaller than a pixel.
  specks.visible=cam.position.length()<100;
  test.sprite.material.opacity=.73+.23*sin(t*4);
  test.glow.rotation.y=t*.9;
  const f=(t-t0)/2;
  ripple.visible=cast>=5&&f<1;
  if(ripple.visible){
   ripple.material.opacity=1-f;ripple.scale.setScalar((.01+f)*[23,16,54,1190,2800,1,2450,3800,2900][cast-5]);
   if(cast===10)test.glow.material.emissiveIntensity=.76+2.5*(1-f);
  }
 }};
}

