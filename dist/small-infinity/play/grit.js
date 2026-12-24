import {makeRelief} from './relief.js';
import * as T from './three.module.js';

// Positions in mm, local to a landing point. The same details stay in place
// as the viewer changes size. Only the camera's distance to them changes.
export function makeGrit(){
 const group=new T.Group();group.name='Surface · quartz, dust, pollen and lint';
 let seed=39847;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const {PI,sin,cos,sqrt,abs,min,max}=Math, tau=2*PI;
 const v=(x,y,z)=>new T.Vector3(x,y,z);
 const c=code=>new T.Color(code);
 const vertices=[],shades=[],foot=[],alpha=[];
 function tri(a,b,d,tone,lum=1){
  for(const p of [a,b,d]){
   vertices.push(p.x,p.y,p.z);
   shades.push(tone.r*lum,tone.g*lum,tone.b*lum);
  }
 }
 // Transparent elliptical falloffs have denser contact beneath the stones
 // and a little penumbra extending toward the viewer.
 function shadow(x,z,rx,rz,strength=.5){
  const y=min(.00026,rx*.011);
  function point(i,r,w){
   const angle=tau*i/12;
   foot.push(x+rx*r*cos(angle),y,z+rz*r*sin(angle));
   alpha.push(.012,.011,.007,w*strength);
  }
  for(let i=0;i<12;i++){
   point(i,.57,.73);point(i+1,.57,.73);point(0,0,1);
   point(i,.57,.73);point(i,1,0);point(i+1,1,0);
   point(i+1,1,0);point(i+1,.57,.73);point(i,.57,.73);
  }
 }
 // Broken crystal faces around a common inclined cleavage plane.
 const quartz=[0xc4a985,0xcebfac,0xf4e5cf,0xe3b874,0xc99459,0x9c816d,0xb7c8bc,0x716052,0xe6dac5,0x6b7673,0x9a7254];
 function chip(x,z,r,h,tint,aspect=.85){
  const n=5+Math.floor(random()*4),phase=random()*tau;
  let color=c(tint),base=[],ridge=[],top=[];
  const lean=(random()-.5)*.6,tilt=(random()-.5)*.37;
  const peak=v(x+lean*r,h,z+tilt*r);
  for(let i=0;i<n;i++){
   const a=phase+tau*(i+random()*.38)/n,rad=r*(.78+.33*random());
   const dx=rad*cos(a),dz=rad*sin(a)*aspect,w=.24+.54*random();
   base.push(v(x+.94*dx,-.07*h,z+.94*dz));
   ridge.push(v(x+dx,h*(.25+.34*random()),z+dz));
   top.push(v(x+dx*w+r*lean*.8,h*(.84+tilt*dx/r),z+dz*w+r*tilt*.67));
  }
  for(let i=0;i<n;i++){
   const j=(i+1)%n;
   const light=.68+.59*random();
   tri(base[i],ridge[i],base[j],color,.47*light);
   tri(ridge[i],ridge[j],base[j],color,.71*light);
   tri(ridge[i],top[i],ridge[j],color,.82*light);
   tri(top[i],top[j],ridge[j],color,.94*light);
   tri(top[i],peak,top[j],color,1.11*light);
  }
  shadow(x,z+.19*r,1.42*r,1.68*r);
 }
 function pile(x,z,r,h,tint,n=13){
  chip(x,z,r,h,tint);
  for(let i=0;i<n;i++){
   const a=i*2.39996,d=(1.04+random()**1.5*1.72)*r;
   const radius=(.065+.26*random()**1.7)*r;
   const u=x+cos(a)*d,b=z+sin(a)*d;
   if(abs(u)<radius+r*.76||b>0&&abs(u)<b*.88)continue;
   chip(u,b,radius,radius*(.45+1.34*random()),quartz[Math.floor(random()*quartz.length)]);
  }
 }
 // Separate patches of grit span submicron dust to stones several mm wide.
 pile(-.00262,-.00073,.00068,.00118,0xb8d4cd,10);
 pile(.0038,-.00283,.00131,.00184,0xe1bc85,13);
 pile(-.0064,-.00372,.00143,.00084,0xb59068,9);
 pile(.0101,-.005,.00137,.00133,0xd29a57,10);
 pile(-.014,-.009,.00272,.00224,0xb9cbca);
 pile(.032,-.021,.0051,.007,0xf8e4c4);
 pile(-.055,-.064,.013,.016,0x957856);
 pile(.092,-.045,.026,.045,0xc99364);
 pile(-.166,-.15,.044,.051,0x90aaa5);
 pile(.285,-.183,.057,.029,0x9b7462);
 pile(-.61,-.304,.122,.128,0xeac496,22);
 pile(1.22,-.169,.323,.247,0xcfa783,22);
 pile(-1.68,-1.14,.554,.91,0xb8d3ce,26);
 pile(-2.97,-1.13,.443,.44,0xdeac74,21);
 pile(2.31,-2.79,.88,1.18,0xb39374,26);
 pile(-4.42,-7.1,.97,1.26,0x957560);
 pile(7.21,-8.65,1.36,1.88,0xe1c495,18);
 pile(-12.12,-15.81,2.18,3.42,0xb5b6ab,24);
 pile(12,-18,1.36,.95,0xc58c5c,16);
 for(let i=0;i<235;i++){
  const d=.0024*Math.pow(7500,random()),theta=random()*tau;
  const x=sin(theta)*d,z=cos(theta)*d;
  const r=d*(.002+random()**3*.025);
  if(abs(x)<d*(z>0?.65:.15))continue;
  chip(x,z,r,r*(.43+random()*.76),quartz[Math.floor(random()*quartz.length)]);
 }
 // Golden, spiny grains. A 21 µm grain towers over the smaller cell.
 const pollenShape=new T.IcosahedronGeometry(1,2).attributes.position;
 function pollen(x,z,r){
  const center=v(x,r,z);
  const shell=c(0xf4b034),spine=c(0xffd959);
  function point(i){
   return v().fromBufferAttribute(pollenShape,i).multiplyScalar(r).add(center);
  }
  for(let i=0;i<pollenShape.count;i+=3){
   const a=point(i),b=point(i+1),d=point(i+2);
   const l=.58+.28*a.y/r+.15*random();
   tri(a,b,d,shell,l);
   if(i%9||a.y<r*.19)continue;
   const m=a.clone().add(b).add(d).multiplyScalar(1/3);
   const peak=m.clone().lerp(center,-.21);
   const [p,q,s]=[a,b,d].map(pt=>pt.lerp(m,.37));
   tri(p,q,peak,spine,l);tri(q,s,peak,spine,l);tri(s,p,peak,spine,l);
  }
  shadow(x,z+.32*r,1.34*r,r*1.8,.48);
 }
 pollen(-.0282,-.0081,.0105);pollen(-.043,-.023,.0085);
 pollen(.071,-.013,.012);pollen(-.31,-.24,.014);
 pollen(.54,-.4,.019);pollen(.56,-.344,.014);
 // Cotton has a flattened, twisted profile. Detached fibrils give the
 // near end its frayed edge. The far end hooks over a grain of sand.
 function strand(points,width,n,tint,twist){
  const path=new T.CatmullRomCurve3(points.map(a=>v(...a)));
  const light=c(tint),axis=v(0,1,0),facets=6;
  let previous;
  for(let j=0;j<=n;j++){
   const t=j/n,a=path.getPoint(t),tangent=path.getTangent(t);
   const side=tangent.clone().cross(axis).normalize(),up=side.clone().cross(tangent);
   const angle=t*twist+sin(t*7)*.6,w=width*(.07+.93*min(1,t*14,(1-t)*12));
   const section=[];
   for(let k=0;k<facets;k++){
    const h=k*tau/facets,u=w*cos(h),b=.4*w*sin(h);
    section.push(a.clone().addScaledVector(side,u*cos(angle)-b*sin(angle)).addScaledVector(up,b*cos(angle)+u*sin(angle)));
   }
   if(previous){
    for(let k=0;k<facets;k++){
     const m=(k+1)%facets;
     tri(previous[k],previous[m],section[m],light,.94);
     tri(previous[k],section[m],section[k],light,1);
    }
   }
   previous=section;
   if(j%3===1&&a.y<width*5)shadow(a.x,a.z,w*2.1,w*2.8,.19);
  }
 }
 strand([[.019,.0004,.002],[.029,.004,-.002],[.049,.017,-.024],[.084,.027,-.012],[.14,.009,-.029],[.19,.044,-.093],[.29,.153,-.17],[.56,.27,-.296],[.885,.18,-.618],[1.16,.015,-.93],[1.75,.008,-1.22],[2.1,.121,-1.11]],.009,200,0xf6e9c7,18);
 strand([[.002,.0001,-.00085],[.0042,.0007,.0002],[.009,.0021,-.002],[.015,.0021,.001],[.022,.0006,.001],[.033,.007,-.006]],.00045,40,0xe2d7c7,6);
 strand([[.012,.0002,.007],[.019,.002,.004],[.024,.0026,.002],[.037,.009,-.01],[.044,.016,-.012],[.061,.023,-.026]],.00073,46,0xfff3de,5);
 strand([[.164,.024,-.054],[.275,.173,-.178],[.498,.289,-.299],[.708,.23,-.349],[.79,.215,-.49]],.0014,66,0xfbeed3,11);
 function build(pos,colors,stride,material){
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,stride));
  if(stride===3)geom.computeVertexNormals();
  geom.computeBoundingSphere();
  const m=new T.Mesh(geom,material);group.add(m);return m;
 }
 build(vertices,shades,3,new T.MeshPhongMaterial({vertexColors:true,specular:0x494135,shininess:31,side:T.DoubleSide}));
 const contact=build(foot,alpha,4,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
 contact.renderOrder=-1;
 group.add(makeRelief());
 // Open a narrow approach down the center of each trail. Move the
 // fragments and their baked shadows together, before indexing them.
 group.traverse(m=>{
  if(!m.isMesh)return;
  const attr=m.geometry.attributes.position;
  for(let i=0;i<attr.count;i++){
   const x=attr.getX(i),r=min(.5,abs(attr.getZ(i)));
   attr.setX(i,x+.5*r*Math.tanh(x/max(.0003,r*.15)))
  }
  m.geometry.computeBoundingSphere();
  if(m.geometry.attributes.normal)m.geometry.computeVertexNormals()
 });
 return group;
}
