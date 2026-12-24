import * as T from './three.module.js';
import {makeLadybug} from './lady.js';
import {makePenny} from './penny.js';

const PI=Math.PI, TAU=PI*2, {cos,sin,abs,pow,min,max,sqrt,hypot,exp}=Math;
const v=(...a)=>new T.Vector3(...a), c=x=>new T.Color(x);
let seed=3768;
export function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
export const sun=v(.004,.20,-1).normalize();
export const sat=x=>min(1,max(0,x));
const range=(a,b)=>a+rand()*(b-a);
const mult=(color,factor)=>c(color).multiplyScalar(factor);
function canvas(w,h,draw){
 const el=document.createElement('canvas'); el.width=w;el.height=h; draw(el.getContext('2d'),w,h);const tex=new T.CanvasTexture(el);tex.anisotropy=4;return tex;
}
function fieldTexture(){
 const n=256,data=new Uint8Array(n*n*4);
 for(let i=0;i<data.length;i++)data[i]=rand()*256;
 let t=new T.DataTexture(data,n,n,T.RGBAFormat);
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;return t;
}
class Batch{
 constructor(){this.p=[];this.col=[];this.uv=[];this.idx=[]}
 vert(p,color,u,w){this.p.push(p.x,p.y,p.z);this.col.push(color.r,color.g,color.b);this.uv.push(u,w)}
 grid(nx,ny,fn){
  const n0=this.p.length/3;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   let u=i/nx,t=j/ny;
   let [a,b,x=u,y=t]=fn(u,t,i,j);
   this.vert(a,b,x,y);
   if(j*i){const k=n0+j*(nx+1)+i;this.idx.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1)}
  }
 }
 mesh(mat,scene){
  const g=new T.BufferGeometry();
  for(let [name,a,size] of [['position',this.p,3],['color',this.col,3],['uv',this.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(a,size));
  g.setIndex(this.idx);g.computeVertexNormals();
  let mesh=new T.Mesh(g,mat);scene.add(mesh);
  if(mat.defines?.LEAF)mesh.renderOrder=-6;
  if(mat.defines?.SOIL)mesh.renderOrder=3;
  if(mat.defines?.GRASS)mesh.renderOrder=2;
  return mesh;
 }
}
function plant(type,noise,clock){
 let mat=new T.ShaderMaterial({uniforms:{cutoff:{value:0},tex:{value:noise},sun:{value:sun},time:clock},vertexColors:true,side:T.DoubleSide,defines:{[type]:1},
 vertexShader:`
#include <logdepthbuf_pars_vertex>

  varying vec2 st;varying vec3 pos,n,col;
  uniform float time;
  void main(){
   pos=position; n=normal; col=color; st=uv;
   #ifdef GRASS
    pos.x+=.43*pow(st.y,2.0)*sin(time*1.25+pos.z*.36+pos.x*.12);
    pos.z+=.13*st.y*st.y*sin(time+pos.z*.23);
   #endif
   gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);

 vFragDepth=1.0+gl_Position.w;vIsPerspective=1.0;
}`,
 fragmentShader:`
#include <logdepthbuf_pars_fragment>

  varying vec2 st;varying vec3 pos,n,col;
  uniform vec3 sun;
  uniform sampler2D tex;uniform float cutoff;
  float noise(vec2 p){return texture2D(tex,p/256.).x-.5;}
  float ridge(float d, float w){return exp(-abs(d)/w);}
  void main(){
#include <logdepthbuf_fragment>

   #ifdef GRASS
   if(distance(pos,cameraPosition)<cutoff) discard;
   #endif
   vec3 eye=normalize(cameraPosition-pos);
   vec3 N=normalize(n);if(dot(N,eye)<0.) N=-N;
   float lit=dot(N,sun);
   float translucency=pow(max(0.,dot(-eye,sun)),4.);
   vec3 base=col;
   vec2 q=pos.xz+pos.y*.4;
   float bright=0.;
   float gloss=.0;
   #ifdef LEAF
    float u=st.x;float t=st.y;
    vec2 coord=st;
    float warp=noise(coord*2.)*.09+noise(coord*7.1)*.024+noise(coord*20.)*.01;
    float xu=abs(u+warp*.4);
    float vc=(t+(.45+.028*xu)*xu+warp+.17*noise(vec2(t*.73,xu*.08))+.33*step(0.,u));
    float br=abs(fract(vc*.61)-.5);
    float leafVein=ridge(br,.018)*(1.-smoothstep(.3,7.,xu));
    float cap=fract(xu*1.5-abs(fract(vc*.61)-.5)*1.55+warp*2.2);
    float mid=ridge(xu,.145);
    float fine=ridge(cap-.5,.038)*smoothstep(.03,.16,br);
    float shade=noise(coord*1.46)*.32+noise(coord*5.)*.22+noise(coord*17.)*.13+noise(coord*73.)*.16;
    float grain=noise(coord*139.);
    float cells=noise(coord*42.+noise(coord*26.)*.65);
    vec2 tissue=coord*vec2(33.,24.)+.18*vec2(noise(coord*77.),noise(coord*98.));
    float m1=3.,m2=3.;
    if(distance(pos,cameraPosition)<.95){
     for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++){
      vec2 q0=vec2(float(k),float(j));
      vec2 center=q0+texture2D(tex,(floor(tissue)+q0+.5)/256.).rg*.73+.13;
      float d0=length(fract(tissue)-center);
      m2=min(m2,max(m1,d0));m1=min(m1,d0);
     }
     shade+=(1.-smoothstep(.06,.93,distance(pos,cameraPosition)))*(.31*ridge(m2-m1,.056)-.18*m1+.13*noise(coord*712.));
    }
    shade+=.23*cells+.12*noise(coord*82.);
    float secondary=ridge(fract((xu+.63*br)*4.9+warp*4.)-.5,.04);
    shade+=.09*secondary;
    float crossVein=sin(br*6.);
    base*=.85+.2*crossVein+shade+grain*.1;
    base=mix(base,vec3(.20,.40,.074)*(1.+shade),.74*mid+leafVein*.46+fine*.11);
    vec2 grad=texture2D(tex,coord*.24).yz-.5;
    N=normalize(N+vec3(grad.x,0.,grad.y)*.19);
    gloss=.091*(1.+grain)*(.6+mid+leafVein);
   #endif
   #ifdef GRASS
    float rib=abs(st.x-.5)*2.;
    float streak=noise(vec2(st.x*48.,st.y*3.));
    base*=.76+streak*.22+.25*st.y+.18*sin(st.x*33.)+.14*noise(st*vec2(183.,26.));
    base+=vec3(.09,.12,.008)*(ridge(rib,.07)+ridge(1.-rib,.04))*st.y;
    gloss=.075;
   #endif
   #ifdef PETAL
    base*=.93+.07*sin(st.x*47.+st.y*3.)+.09*noise(st*vec2(62.,3.));
    gloss=.13;
   #endif
   #ifdef SOIL
    float speck=noise(q*29.);
    base*=.85+noise(q*.76)*.58+noise(q*3.)*.38+noise(q*9.)*.4+speck*.43+noise(q*83.)*.47;
    N=normalize(N+vec3(texture2D(tex,q*.045).xy-.5,speck)*.64);
    gloss=.04;
   #endif
   vec3 ambient=vec3(.61,.86,.94)*(.28+.15*N.y);
   vec3 dapple=vec3(1.)*(.74+.53*noise(q*.47)+.31*noise(q*.1));
   vec3 light=(vec3(1.,.93,.59)*(max(.0,lit)*1.14+.14));
   #if defined(GRASS) || defined(LEAF) || defined(PETAL)
    light+=vec3(1.1,1.,.53)*(.14+.94*max(0.,-lit)+.29*translucency);
    float edge=1.-abs(dot(N,eye));
    bright=pow(edge,4.)*.048;
   #endif
   vec3 H=normalize(sun+eye);
   #ifdef FLORET
    light+=vec3(.51,.37,.02);
   #endif
   vec3 colorLit=base*(ambient+light*dapple)+vec3(1.,.99,.73)*(bright+pow(max(0.,dot(H,N)),34.)*gloss);
   gl_FragColor=vec4(colorLit,1.);
  }`});
 return mat;
}
const leaves=[];
function addLeaf(x,y,z,rx,rz,a,slope,tilt,shade){
 const dx=cos(a),dz=sin(a);
 function w(t){return rx*pow(max(0,1-t*t),.56)*(1-.1*t+.012*sin(44*t)+.019*sin(18*t))}
 function bend(t){return .058*rx*sin(t*3.5)}
 function h(u,t){
  let r=abs(u),f=t*rz;
  return y+u*tilt+f*slope+.014*u*u+.085*cos(t*4.)+.052*sin(u*1.25+t*4.1)+.085*exp(-r*9)+.025*cos((f+r*.58)*3.82)+.017*sin(u*3.-t*9.)+.06*t*t;
 }
 const pos=(u,t)=>v(x+(bend(t)+u)*dx-t*rz*dz,h(u,t),z+(bend(t)+u)*dz+t*rz*dx);
 const at=(X,Z)=>{
  let t=((Z-z)*dx-(X-x)*dz)/rz;
  if(abs(t)>1)return -99;
  let u=(X-x)*dx+(Z-z)*dz-bend(t);
  // Match the same triangles used to draw this leaf, down to micrometers.
  const nx=rx===9.7?150:30,ny=nx===150?171:42;
  const row=min(ny-1,Math.floor((t+1)*.5*ny)),f=(t+1)*.5*ny-row;
  const a=row*2/ny-1,b=(row+1)*2/ny-1,wa=w(a),wb=w(b);
  const width=wa*(1-f)+wb*f;
  const q=u+bend(t)-bend(a)*(1-f)-bend(b)*f;
  if(abs(q)>=width)return -99;
  const cell=(q/width+1)*.5*nx,j=Math.floor(cell),part=cell-j;
  const ua=wa*(2*j/nx-1),ub=wb*(2*j/nx-1),d=part*width;
  const lo=h(ua,a),hi=h(ub+2*wb/nx,b);
  if(d>wb*f&&wa>0){
   let h1=(d-wb*f)/wa;return (1-f-h1)*lo+h1*h(ua+2*wa/nx,a)+f*hi;
  }
  let h2=wb>0?d/wb:0;return (1-f)*lo+(f-h2)*h(ub,b)+h2*hi;
 };
 const leaf={pos,at,w,shade,rx,rz,x,y,z};leaves.push(leaf);return leaf
}
const home=addLeaf(-.18,0,2,9.7,12.2,0,-.024,0,1);
addLeaf(-15.3,-2.85,-6.7,5.1,9.5,-.5,-.11,-.06,.7);
addLeaf(16.6,-1.9,-3,6.2,10.3,.63,.15,.07,.96);
addLeaf(-10,-2.68,18.85,7.9,10.1,.95,.085,-.03,.62);
addLeaf(-4.1,-1.8,-22.7,6.2,11,1.02,.05,-.03,.79);
addLeaf(25.7,1.2,-18.7,6,11,.53,-.18,-.054,.99);
addLeaf(0,-.65,32,6.5,11.3,-1.4,.086,-.03,.75);
addLeaf(-22.9,1.2,4.5,5.3,9,0,-.29,-.01,.9);
addLeaf(-28,-.5,20,7,9,-1,.25,.06,.91);
addLeaf(30,-.6,7.3,5.2,9.3,0,.25,-.03,.7);
// The guided approach is shared by all bodies. Continue the compacted
// soil under the penny along this narrow strip to keep the camera clear.
const coinYaw=-.9,coinX=12-sin(coinYaw)*12.2,coinZ=17+cos(coinYaw)*12.2;
export function earth(x,z){
 let surf=-4.97+.32*sin(x*.9+z*.25)+.19*cos(z*1.46)+.24*sin(z*.68+x*.34)+.095*sin(x*3.5-z*2.65)+.065*cos(z*3.29);
 // Extend compacted ground one terrain triangle beyond the metal edges.
 // The tip of the key straddles the join between this soil and the lawn.
 const bed=max(sat((12.2-hypot(x-12,z-17))*.63),sat((6.5-hypot(x-coinX,z-coinZ))*.46));
 const underKey=sat((x-34)/3)*sat((z-39)/3);
 return -5+(5+surf+(-4.94-surf)*bed)*(1-underKey)*sat((48-max(abs(x),abs(z)))*.13)
}
const bloom=v(9.1,5.9,-17.7),bloomN=v(-.19,.69,.70).normalize();
const coinY=-5.11;
export function soilAt(x,z){
 const ax=Math.floor((x+48)/.64)*.64-48,az=Math.floor((z+48)/.64)*.64-48;
 const dx=(x-ax)/.64,dz=(z-az)/.64;
 return earth(ax,az)*(1-max(dx,dz))+earth(ax+.64,az+.64)*min(dx,dz)+abs(dx-dz)*(dx>dz?earth(ax+.64,az):earth(ax,az+.64));
}
export function floorAt(x,z,ceiling=100){
 let y=soilAt(x,z);
 for(let l of leaves){let a=l.at(x,z);if(a>y&&a<=ceiling)y=a}
 if(hypot(x-12,z-17)<9.53&&coinY+1.52<=ceiling)y=coinY+1.52;
 let r=hypot(x-bloom.x,z-bloom.z),daisy=bloom.y-((x-bloom.x)*bloomN.x+(z-bloom.z)*bloomN.z)/bloomN.y;
 let dr=hypot(r,daisy-bloom.y);
 if(dr<7){
  daisy+=(dr<2.5?.8*(1-dr/2.5):.067*dr)/bloomN.y;
  if(daisy<=ceiling)y=max(y,daisy)
 }
 return y;
}
const dewX=1.53,dewZ=1.08;
export const dew=v(dewX,home.at(dewX,dewZ)+.44,dewZ);
// Leave room for all six feet on the blade throughout the greeting.
export const bug=v(-3.6,home.at(-3.6,-4.4)+.07,-4.4);
export const sites=[
 {name:'Dewdrop',p:dew,offset:1.06,r:1.02,size:2,unit:'diameter',act:'Ripple the drop',desc:'A bead of water rises above the leaf like a glass dome. Across its widest point, four fairyflies could line up head to tail. Watch the garden turn upside down in its curved surface.',start:[.5,4,.3391]},
 {name:'Seven-spot ladybug',p:bug.clone().add(v(0,1.3,0)),offset:1.5,r:3.1,size:6.5,unit:'body length',act:'Greet the ladybug',desc:'At full fairyfly size this beetle is 13 bodies long. At cell size, the same shell stretches over 650 body lengths.',start:[-1.87,.9,-.3155]},
 {name:'Daisy',p:bloom.clone().add(v(0,.6,0)),offset:2.55,r:3.15,size:14,unit:'flower width',act:'Release pollen',desc:'The yellow center holds hundreds of smaller flowers. A fairyfly could cross the flower in 28 body lengths. How many would a cell need?',start:[13.55,-16.644564,-1.3379]},
 {name:'Dandelion seed',p:v(-15.3,1.9,6.3),offset:2.55,r:3.2,size:10,unit:'tuft width',act:'Lift the seed',desc:'At fairyfly scale the parachute spans the equivalent of 114.8 ft. A gust can carry a fairyfly on its fringed wings, too.',start:[-19.7,4.6,1.9395]},
 {name:'Lost penny',p:v(12,coinY+1.52,17),offset:.25,r:8.7,size:19.05,unit:'diameter',wide:29,act:'Ring the penny',desc:'At fairyfly scale the penny becomes a 218.8 ft plaza. At cell scale the same plaza stretches 2.1 mi. The rim alone can cut off a ground route.',start:[coinX,coinZ,coinYaw,-1]}
];
export function buildGarden(scene,renderer,clock){
 const noise=fieldTexture();
 const stems=new Batch(),foliage=new Batch(),grass=new Batch(),petals=new Batch(),ground=new Batch(),stones=new Batch(),pollen=new Batch(),hairs=new Batch();
 function tube(batch,path,radius,col,n=12,k=7,closed=false){
  let last=v(0,0,1),u0,w0,m,r;
  batch.grid(k,n,(u,t,i)=>{
   if(i===0){
    m=path(t);r=radius(t);
    let tan=path(min(1,t+.001)).sub(path(max(0,t-.001))).normalize();
    u0=tan.clone().cross(last).normalize();w0=u0.clone().cross(tan).normalize();last=w0;
   }
   return [m.clone().addScaledVector(u0,r*cos(u*TAU)).addScaledVector(w0,r*sin(u*TAU)),col(t,u)];
  });
  if(closed){
   const end=batch.p.length/3-k-1,start=end-n*(k+1);
   for(let i=1;i<k-1;i++)batch.idx.push(start,start+i+1,start+i,end,end+i,end+i+1);
  }
 }
 function ball(batch,center,rs,color,n=7,k=5,rough=0){
  const j=rand()*15;
  batch.grid(n,k,(s,t)=>{
   let a=s*TAU,b=(t-.5)*PI,sh=1+rough*(sin(a*4+j)*.65+sin(b*6+j)*.36+cos(8*a+3*b)*.24);
   let point=v(cos(a)*cos(b)*rs.x,sin(b)*rs.y,sin(a)*cos(b)*rs.z).multiplyScalar(sh).add(center);
   return [point,mult(color,.44+.56*t)]
  })
 }
 ground.grid(150,150,(s,t)=>{
  let x=(s-.5)*96,z=(t-.5)*96;
  return [v(x,earth(x,z),z),mult(0x70402b,.8+.2*sin(x*3+z)+(.15+.10*sin(x*17+z*53)))]
 });
 for(let i=0;i<221*221;i++)rand();
 for(let i=0;i<1750;i++){
  let x=range(-39,39),z=range(-39,39);
  if(hypot(x-12,z-17)<9.62)continue;
  let r=.11+pow(rand(),3)*.91;
  ball(stones,v(x,earth(x,z)-.06,z),v(r,r*range(.32,.98),r*range(.55,1.4)),[0x73503b,0xa47952,0x94543b,0x432e21,0x514338,0x473527][i%6],5,3,.25)
 }
 function leaf(leaf,index){
  const {pos,w,shade,rz}=leaf;
  foliage.grid(index?30:150,index?42:171,(s,f)=>{
   let t=f*2-1,u=(2*s-1)*w(t),point=pos(u,t);
   let color=c(0x074331).lerp(c(0x55912c),.59-.27*t+.19*sin(point.x*.68+point.z*.24)+.08*sin(point.z));
   let rim=pow(abs(s*2-1),13);
   color.lerp(c(0xc0da51),rim*.58);
   return [point,color.multiplyScalar(shade),u,t*rz];
  });
  // Root the entire bottom ring below the roughest troughs in the soil.
  // Join the petiole just inside the leaf where the blade has some width.
  const root=pos(0,.94);
  tube(stems,t=>root.clone().add(v(1.98*(1-t),(-6.45-root.y)*(1-t),.85*sin(PI*t))),t=>.29+.085*(1-t),t=>mult(0x678f24,.45+.55*t),12,7,true);
  for(let j=0;j<(index?130:820);j++){
   let t=range(-.96,.96),s=range(-1,1),u=s*w(t);
   let p=pos(u,t),height=range(.04,.22)*(abs(s)+.44);
   const col=mult(0xdcec96,range(.67,1.1)),sign=Math.sign(s);
   hairs.grid(1,2,(u,f)=>[p.clone().add(v((u-.5)*.013*(1-.93*f)+sign*f*f*height*.33,f*height,-.27*f*f*height)),col]);
  }
 }
 leaves.forEach(leaf);
 function blade(x,z,h,w,a,bend,tip,detail){
  let baseY=earth(x,z)-.52;
  let X=cos(a),Z=sin(a);
  let color=c(0x032c30).lerp(c(0x478335),rand()),warm=c(0x8daa32).lerp(c(0x489250),rand());
  // Keep the daisy face and the approach to the seed clear.
  if(h>5)for(let i=0;i<=15;i++){
   const t=i/15,q=t*t*bend*h,xp=x+X*q,zp=z+Z*q,yp=baseY+h*(t-bend*bend*.86*t*t*t);
   // Leave a cone of sky over the copper, also clear on approach.
   if(hypot(xp-12,zp-17)<10.4+w||hypot(xp-12,zp-17-.45*(yp+3))<10.2+w)return;
   if(hypot(xp+14.6,zp-10.1,yp-2.83)<4.82+w||hypot(xp-8.2,zp+15.82,yp-6.23)<4.61+w)return;
  }
  grass.grid(detail?4:h>5?2:1,detail?12:h>5?6:4,(u,t)=>{
   let k=2*u-1,tw=a+.55+t*tip,r=w*(1-pow(t,2.4))*(.87+.19*sin(t*PI))*k;
   let o=pow(abs(k),1.6)*.22*w*(1-t)+.018*sin(t*8+u);
   let q=t*t*bend*h;
   return [v(x+X*q+cos(tw)*r+sin(tw)*o,baseY+h*(t-bend*bend*.86*t*t*t)+o,z+Z*q+sin(tw)*r-cos(tw)*o),color.clone().lerp(warm,t*.81).multiplyScalar((.36+.76*sqrt(t))*(1+.14*k))];
  })
 }
 for(let i=0;i<255;i++){
  let radius=range(11,52),a=range(0,TAU),x=cos(a)*radius,z=sin(a)*radius;
  if((abs(x)<12&&z<2&&z>-30)||(hypot(x-12,z-17)<11)||hypot(x+15,z-6)<6||hypot(x-7.5,z+17.7)<9)continue;
  let n=range(3,7);
  for(let j=0;j<n;j++)blade(x+range(-1,1),z+range(-1,1),range(11,36),range(.39,1.63),j/n*TAU+range(0,.6),range(.09,.71),range(-1.5,1.5),radius<19)
 }
 for(let i=0;i<510;i++){
  let x=range(-38,38),z=range(-38,38);
  if(hypot(x-12,z-17)<9.96)continue;
  for(let j=0;j<5;j++)blade(x,z,range(1.3,4.25),range(.09,.32),1.256*j+rand(),range(.1,.59),rand(),false);
 }
 blade(-9.3,-3,22,1.33,1.1,.45,1,true);
 blade(8.24,1,18,1.03,-1.7,.5,.61,true);
 blade(-7.4,-10.4,24,1.55,-.58,.52,1.4,true);
 blade(-11,-15,29,1.46,.1,.81,-1,true);
 blade(11,-14,25,1.45,.44,.34,-.8,true);
 function flower(origin,normal,radius,hue,detail){
  let axis=v(1,0,0).cross(normal).normalize(),up=axis.clone().cross(normal).normalize(),base=origin.clone().addScaledVector(normal,-.76);
  tube(stems,t=>base.clone().add(v(1.8*sin((1-t)*PI),(-6-base.y)*(1-t),-(1-t)*1.9)),t=>.23+radius*.047*(1-t)+.24*pow(t,10),t=>mult(0x7da134,.36+.49*t),14,10,true);
  // A solid receptacle joins the stalk, petal roots and individual florets.
  // Its upper surface follows the same parabola as the disk of pollen.
  stems.grid(32,20,(s,t)=>{
   const k=1-abs(2*t-1),r=radius*.333*k,a=TAU*s;
   const h=radius*(t<.5?-.208+.182*k*k:.098-.124*k*k);
   const p=origin.clone().addScaledVector(normal,h).addScaledVector(axis,r*cos(a)).addScaledVector(up,r*sin(a));
   return [p,c(0x617522).lerp(c(0xd87607),sat((t-.42)*10))];
  });
  let n=24;
  for(let j=0;j<n;j++){
   let ang=j*TAU/n+range(-.051,.051),len=radius*(j%2?.91:1)*range(.95,1.05),tilt=range(-.08,.14);
   let front=axis.clone().multiplyScalar(cos(ang)).addScaledVector(up,sin(ang));
   let side=front.clone().cross(normal);
   let col=mult(hue,range(.8,1.16));
   petals.grid(detail?9:5,detail?12:6,(s,t)=>{
    let k=(s*2-1),w=pow(sin(t*2.99+.085),.44)*len*.146;
    let p=origin.clone().addScaledVector(front,len*(.15+.85*t-.038*k*k*t*t+.006*cos(s*20)*t*t))
     .addScaledVector(side,w*k+.02*len*sin(t*5+ang))
     .addScaledVector(normal,len*(-.031+.059*t+.064*sin(t*3.1)+tilt*t*t+.028*k*k+.012*cos(12*s)*t-.036*(j%2)));
    let co=c(0xe5a62c).lerp(col,sat(t*3.3)).multiplyScalar(.72+.19*t+.08*abs(k)+.036*sin(s*34));
    return [p,co];
   });
  }
  const nP=detail?700:160;
  for(let j=0;j<nP;j++){
   let k=sqrt(j/nP),a=j*2.39996,d=radius*k*.324;
   let p=origin.clone().addScaledVector(normal,radius*(.105-.117*k*k)).addScaledVector(axis,cos(a)*d).addScaledVector(up,sin(a)*d);
   const r=radius*(detail?.013:.027)*range(1.05,1.54);
   ball(pollen,p,v(r,r*1.38,r),c(0xcd6107).lerp(c(0xffbe07),.33+.56*rand()+.1*k),5,3,.18)
  }
 }
 flower(bloom,bloomN,7,0xffeee0,true);
 flower(v(-13,8.4,-25),v(.37,.58,.6).normalize(),6.9,0xffe3da,false);
 flower(v(-19,5,18),v(.49,.8,-.43).normalize(),6,0xfff3cf,false);
 flower(v(29,9,35),v(-.24,.8,-.51).normalize(),7.3,0xffc0d8,false);
 flower(v(-29,8,-11),v(.82,.46,.17).normalize(),6.7,0xfffbf3,false);
 flower(v(31,7,-4),v(-.78,.5,.35).normalize(),8,0xffe3d6,false);
 ground.mesh(plant('SOIL',noise,clock),scene);const stoneMesh=stones.mesh(plant('SOIL',noise,clock),scene);
 const leafMesh=foliage.mesh(plant('LEAF',noise,clock),scene);
 const blades=grass.mesh(plant('GRASS',noise,clock),scene);
 const stemMesh=stems.mesh(plant('STEM',noise,clock),scene);
 const petalMesh=petals.mesh(plant('PETAL',noise,clock),scene);
 const pollenMesh=pollen.mesh(plant('FLORET',noise,clock),scene);
 hairs.mesh(plant('HAIR',noise,clock),scene);


 const softness=canvas(128,128,ctx=>{
  let grad=ctx.createRadialGradient(64,64,0,64,64,64);
  for(let [t,alpha] of [[0,1],[.4,.84],[.69,.46],[.91,.079],[1,0]])grad.addColorStop(t,'rgba(255,255,255,'+alpha+')');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
 });
 function shadow(x,z,w,h,opacity,color=0x0d190c,add=false){
  const geo=new T.PlaneGeometry(w,h,w>3?46:w>1?15:6,w>3?46:w>1?15:6);geo.rotateX(-PI/2);const p=geo.getAttribute('position');
  for(let i=0;i<p.count;i++){
   let y=home.at(x+p.getX(i),z+p.getZ(i));
   p.setY(i,(y< -20?0:y)+.016);
  }
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({color,map:softness,transparent:true,opacity,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending}));
  m.position.set(x,0,z);m.renderOrder=add?2:1;scene.add(m);return m;
 }
 const lady=makeLadybug();scene.add(lady.group);lady.group.position.copy(bug);lady.group.rotation.set(.006,-2.06,-.085,'ZXY');
 lady.update(0,0,home.at);
 shadow(bug.x,bug.z,8.6,6.7,.89);
 shadow(bug.x-.62,bug.z+1,9.6,8,.37);
 const coin=makePenny();scene.add(coin);coin.position.set(12,coinY,17);coin.rotation.y=-2.33;
 const samara=new T.Group();scene.add(samara);samara.position.copy(sites[3].p);
 const stem=new Batch(),filaments=new Batch();
 // Keep the seed seated even as it sways across the uneven soil at rest.
 tube(stem,t=>v(.36*sin(PI*t),-7.12*(1-t),.93*(1-t)),t=>.048+.17*pow(max(0,sin(min(t*2.8,1)*PI)),.65),t=>mult(0xdebf80,.46+t*.65),30,8,true);
 for(let j=0;j<168;j++){
  let a=j*2.4,r=4.98*sqrt(1-j/170),H=range(1.67,2.5)+.32*rand()+1.75*j/168;
  let point=t=>v(cos(a)*r*t,H*(1-pow(1-t,1.44))+.048*sin(t*9+a),sin(a)*r*t);
  const color=mult(0xfff6df,range(.67,1.2));
  tube(filaments,point,t=>.018*(1-.8*t),()=>color,8,3);
  for(let i=0;i<12;i++){
   let t=rand()*.86+.13,p=point(t),wd=v(-sin(a),0,cos(a)).multiplyScalar(range(-.14,.14));
   filaments.grid(1,1,(u,f)=>[p.clone().addScaledVector(wd,f).addScaledVector(point(1),f*.054).add(v(0,(u-.5)*.011*(1-f),0)),color]);
  }
 }
 stem.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),samara);
 filaments.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),samara);
 // Bake the view from inside the main bead for its refraction.
 const cube=new T.WebGLCubeRenderTarget(192,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const cam=new T.CubeCamera(.026,85,cube);cam.position.copy(dew);cam.update(renderer,scene);
 const beadMat=new T.ShaderMaterial({
  uniforms:{environment:{value:cube.texture},sun:{value:sun}},
  vertexShader:`
#include <logdepthbuf_pars_vertex>

   varying vec3 wp,N;
   void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    wp=p.xyz;N=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*viewMatrix*p;

 vFragDepth=1.0+gl_Position.w;vIsPerspective=1.0;
}`,
  fragmentShader:`
#include <logdepthbuf_pars_fragment>

   uniform samplerCube environment;
   uniform vec3 sun;
   varying vec3 wp,N;
   void main(){
#include <logdepthbuf_fragment>

    vec3 eye=normalize(wp-cameraPosition);
    vec3 n=normalize(N);
    vec3 ref=reflect(eye,n);
    vec3 entry=refract(eye,n,.752);
    vec3 backNorm=reflect(n,entry);
    vec3 exitDir=refract(entry,-backNorm,1.33);
    float nd=clamp(-dot(n,eye),0.,1.);
    float F=.026+.974*pow(1.-nd,4.);
    vec3 through=textureCube(environment,normalize(exitDir),1.).rgb;
    vec3 reflection=textureCube(environment,ref,.5).rgb;
    through*=.62+.21*nd;
    vec3 col=mix(through*vec3(.26,.62,.81)+vec3(.004,.018,.041),reflection,F+.18);
    col+=vec3(.62,.92,1.)*pow(1.-nd,2.)*.33;
    col+=vec3(.7,.89,1.)*smoothstep(.28,.82,ref.y)*.23;
    float sparkle=max(0.,dot(ref,sun));
    float highlight=max(0.,dot(ref,normalize(vec3(-.39,.81,.41))));
    col+=vec3(1.,.98,.82)*(3.*pow(sparkle,310.)+pow(sparkle,29.)*.59+pow(highlight,170.)*.96+pow(highlight,18.)*.13);
    col+=vec3(.9,1.,.86)*pow(max(.0,dot(exitDir,sun)),19.)*.24;
    gl_FragColor=vec4(col,1.);
   }`
 });
 function drop(x,z,r,big=false){
  const y=home.at(x,z);if(y< -10)return;
  const o=new T.Mesh(new T.SphereGeometry(r,big?72:17,big?44:12),beadMat);
  o.position.set(x,y+r*.44,z);o.scale.y=.88;scene.add(o);
  shadow(x-.14*r,z+.21*r,r*3.2,r*3.1,.8);
  if(r>.2)shadow(x-.26*r,z+.98*r,r*1.5,r*.64,.7,0xe9ff8c,true);
  return o;
 }
 const main=drop(dewX,dewZ,1,true);
 for(let i=0;i<32;i++){
  let x=range(-7.3,7.7),z=range(-8,12);
  if(abs(x)<2.5||hypot(x-dewX,z-dewZ)<1.6||hypot(x-bug.x,z-bug.z)<3.5||hypot(x,z-4)<2.3)continue;
  drop(x,z,.048+pow(rand(),1.78)*.43)
 }
 for(let args of [[-1.73,2.58,.27],[-1.36,2.88,.083],[-1.63,3.1,.094],[2.41,2.22,.21],[.38,2.02,.103],[1.61,3.83,.096],[-.65,.21,.13],[-.51,.41,.05],[-2.4,4.03,.116],[-.98,4.18,.055]])drop(...args);
 const dust=new T.BufferGeometry(),pts=[],weights=[];
 for(let j=0;j<1380;j++){
  pts.push(range(-30,30),range(-4.3,17),range(-31,30));weights.push(rand())
 }
 for(let j=0;j<125;j++){
  pts.push(range(-7,7),range(.21,5.6),range(-8,4));weights.push(rand())
 }
 const mov=new T.Float32BufferAttribute(pts,3);dust.setAttribute('position',mov);
 dust.setAttribute('phase',new T.Float32BufferAttribute(weights,1));
 const dustM=new T.ShaderMaterial({
  uniforms:{time:clock,res:{value:innerHeight}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
#include <logdepthbuf_pars_vertex>

   attribute float phase;
   uniform float res,time;
   varying float amount;
   void main(){
    float a=phase*45.+time*.47;
    vec3 pt=position+vec3(.94*sin(a+position.z),.49*sin(a*1.27+position.x),.61*cos(a*.63));
    vec4 mv=modelViewMatrix*vec4(pt,1.);
    float d=-mv.z;
    amount=smoothstep(.7,2.,d)*(1.-smoothstep(16.,34.,d))*(.58+.41*sin(a*2.7));
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(res*(.018+.12*phase*phase)/max(1.,d),2.,48.);

 vFragDepth=1.0+gl_Position.w;vIsPerspective=1.0;
}`,
  fragmentShader:`
#include <logdepthbuf_pars_fragment>

   varying float amount;
   void main(){
#include <logdepthbuf_fragment>

    float r=length(gl_PointCoord-.5);
    float opacity=(exp(-r*9.)*.96+.95*(1.-smoothstep(.035,.155,r)))*amount;
    gl_FragColor=vec4(1.,.81,.27,opacity);
   }`
 });
 const motes=new T.Points(dust,dustM);motes.renderOrder=7;scene.add(motes);
 const pulse=new T.Mesh(new T.RingGeometry(.97,1,88),new T.MeshBasicMaterial({transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,color:0xffebb1,blending:T.AdditiveBlending}));
 pulse.rotation.x=-PI/2;pulse.position.copy(sites[4].p).y+=.05;scene.add(pulse);
 const puff=new T.BufferGeometry(),puffArr=new T.Float32BufferAttribute(new Float32Array(300*3),3);
 puff.setAttribute('position',puffArr);
 const grains=new T.Points(puff,new T.PointsMaterial({map:softness,size:.159,color:0xffbc21,transparent:true,opacity:0,depthWrite:false}));
 grains.position.copy(sites[2].p);grains.frustumCulled=false;scene.add(grains);
 const active=[-10,-10,-10,-10,-10];
 const parts={0:main,1:lady.group,2:petalMesh,3:samara,4:coin,20:leafMesh,21:stemMesh,22:pollenMesh,23:stoneMesh};
 return {softness,coin,parts,viewDistance(d){blades.material.uniforms.cutoff.value=d},interact(i,t){active[i]=t},update(t){
  const [d,l,f,s,m]=active.map(start=>t-start);
  let ripple=sin(d*23)*exp(-d*1.6)*.24;
  main.scale.set(1-ripple*.46,.88+ripple,1-ripple*.46);main.position.y=dew.y+ripple*.45;
  lady.group.rotation.y=-2.06-.44*sin(min(1,l/3)*PI);
  lady.group.position.z=bug.z+.53*sin(min(l/3,1)*PI);
  lady.update(t,l<3?.69:.0,home.at);
  sites[1].p.z=lady.group.position.z;
  samara.position.y=1.9+6.85*sin(PI*min(s/6,1));sites[3].p.y=samara.position.y;
  samara.rotation.y=.07*sin(t*.61)+TAU*min(s/6,1);
  samara.rotation.z=.054*sin(t)+.31*sin(PI*min(s/3,2));
  pulse.material.opacity=.92*max(0,1-m*.64);
  pulse.scale.setScalar(m*6.02);
  grains.visible=f<4;
  if(f<4){
   grains.material.opacity=1-f/4;
   for(let k=0;k<300;k++)puffArr.setXYZ(k,cos(k*2.4)*(1.31+f*1.58)*(k%13)/13,f*(1.3+1.8*sin(k*.1))-.5*f*f+.43,sin(k*2.4)*(1.41+f*1.56)*(k%13)/13);
   puffArr.needsUpdate=true;
  }
 }};
}

