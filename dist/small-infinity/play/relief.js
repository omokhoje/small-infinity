import * as T from './three.module.js';

// A fixed swath of the path. Dimensions below are micrometres. Bake the
// geometry in millimetres so every part remains still through a size change.
export function makeRelief(){
 const group=new T.Group();group.name='Pollen, crystals, filaments and moss';
 const xyz=[],rgb=[],ids=[],shade=[],alpha=[];
 const {sin,cos,sqrt,max,min,PI}=Math,tau=2*PI;
 const V=(...p)=>new T.Vector3(...p),C=h=>new T.Color(h);
 let seed=710032;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function pt(p,c) {
  xyz.push(p.x*.001,p.y*.001,p.z*.001);rgb.push(c.r,c.g,c.b);return xyz.length/3-1
 }
 function grid(m,n,at){
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
   const d=pt(...at(i/m,j/n));
   if(i&&j){const a=d-m-2;ids.push(a,a+1,d,a,d,a+m+1)}
  }
 }
 function shadow(x,z,r,aspect=.8){
  const y=min(.11,r*.007);
  function p(a,k){shade.push(.001*(x+r*cos(a)*k),.001*y,.001*(z+aspect*r*sin(a)*k));alpha.push(.011,.008,.004,k?.0:.66)}
  for(let i=0;i<12;i++){p(0,0);p(i*tau/12,1);p((i+1)*tau/12,1)}
 }
 function fruit(p,axis,w,h,base,cap,m=10,n=7){
  const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),axis.clone().normalize());
  grid(m,n,(s,t)=>{
   const a=tau*s,b=PI*(t-.5),r=w*cos(b)*(1+.038*cos(a*6));
   const v=V(r*cos(a),h*sin(b),-r*sin(a)).applyQuaternion(q).add(p);
   return [v,C(base).lerp(C(cap),t*t).multiplyScalar(.81+.24*t+.16*rand())]
  })
 }
 function fibre(points,lo,hi,c1,c2,n=9,k=6){
  const path=new T.CatmullRomCurve3(points.map(p=>p.isVector3?p:V(...p)));
  const f=path.computeFrenetFrames(n,false);
  grid(k,n,(s,t)=>{
   const j=Math.round(t*n),a=s*tau,r=lo+(hi-lo)*t;
   const pos=path.getPointAt(t).addScaledVector(f.normals[j],r*cos(a)).addScaledVector(f.binormals[j],r*sin(a));
   return [pos,C(c1).lerp(C(c2),t).multiplyScalar(.84+.16*cos(a*3))]
  });
  return path
 }
 // Silicate facets. Each crystal is a separate hexagonal prism with an
 // inclined termination and a darker band where the fragments interlock.
 function crystals(x,z,h,k){
  shadow(x,z,h*.73);
  for(let j=0;j<k;j++){
   const a=j*2.4,u=j?(.15+.31*rand()):0,L=j?h*(.16+.53*rand()):h;
   const base=V(x+h*u*cos(a),-.03*L,z+h*u*sin(a));
   const axis=V((u-.07)*cos(a),1,u*sin(a)).normalize(),w=L*(.15+.156*rand());
   const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),axis),cap=base.clone().addScaledVector(axis,L);
   const color=C([0x56afb6,0x97d8cb,0x539ea1,0x719aaa,0x86cbb8][j%5]);
   const ring=Array.from({length:6},(_,i)=>{
    const b=i*tau/6+a;
    const radial=V(w*cos(b),0,-w*sin(b)).applyQuaternion(q).add(base);
    return [radial,radial.clone().addScaledVector(axis,L*(.61+.12*cos(b)))]
   });
   for(let i=0;i<6;i++){
    const [b,t]=ring[i],[d,e]=ring[(i+1)%6];
    const tint=color.clone().multiplyScalar(.64+.53*rand()),root=tint.clone().multiplyScalar(.3);
    const s=pt(b,root);pt(d,root);pt(e,tint);pt(t,tint);
    ids.push(s,s+1,s+2,s,s+2,s+3);
    const top=tint.clone().lerp(C(0xe0f6e5),.22+.25*rand());
    ids.push(pt(t,top),pt(e,top),pt(cap,C(0xffefda)))
   }
  }
 }
 crystals(5.9,-9.3,5.3,8);crystals(-3.7,-5.8,1.74,6);crystals(10,-17,3.8,4);
 crystals(-66,-87,30,7);crystals(143,-248,71,7);
 // Three-dimensional granules with collars and short tapering spines.
 function pollen(x,z,r,n){
  const p=V(x,r,z);
  fruit(p,V(0,1,0),r,r,0xc6640b,0xffd254,17,12);shadow(x,z+.13*r,r*1.65);
  for(let i=0;i<n;i++){
   const a=i*2.399963,y=(i+.5)*1.83/n-.83,l=sqrt(1-y*y);
   const ax=V(l*cos(a),y,l*sin(a)),u=ax.clone().cross(V(0,1,0)).normalize(),v=ax.clone().cross(u);
   const W=r*(.085+.038*rand()),ht=r*(.124+.074*rand());
   grid(5,2,(s,t)=>{
    const R=t===0?W:t===.5?W*.56:W*.06;
    return [p.clone().addScaledVector(ax,r*.948+t*ht).addScaledVector(u,R*cos(tau*s)).addScaledVector(v,R*sin(tau*s)),
     C(t===0?0xcd660c:t===.5?0xffb833:0xffed96).multiplyScalar(.82+.21*y)]
   })
  }
 }
 pollen(-10.2,-26.4,7.1,92);pollen(-21.5,-30.6,5.2,50);
 pollen(15.6,-43,9.8,80);pollen(-36,-116,14,76);pollen(-50,-103,9,49);
 // Loose twists of a pale fibre arching from one cluster of sand to another.
 const tuft=fibre([[-170,35,-149],[-105,56,-136],[-44,72,-124],[15,69,-98],[62,46,-69],[93,26,-45]],4.9,2.8,0xd49862,0xffe6b1,28,8);
 for(let k=0;k<4;k++){
  let points=[];
  for(let i=0;i<=32;i++){
   const t=i/32,a=t*19+k*1.57;
   const p=tuft.getPoint(t),off=(5.3-t*2)*(1+.7*max(0,sin(a*.38)));
   points.push(p.add(V(-.4*off*sin(a),off*cos(a),off*sin(a))))
  }
  fibre(points,.84,.33,0xf3d59b,0xfff5d7,36,4)
 }
 // Slender fruiting filaments. A band of bead-like spores catches the light.
 function globes(x,z,h,count){
  shadow(x,z,.38*h);
  for(let j=0;j<count;j++){
   const a=j*2.399+.43,L=h*(1-.7*j/count),s=L*(.09+.044*rand());
   const u=j?.25*h*cos(a):0,b=j?.21*h*sin(a):0;
   const tip=V(x+u,L,z+b),end=V(u*.052,.96*s,b*.052).normalize();
   fibre([[x+u*.3,0,z+b*.6],[x+u*.5+L*.05,L*.46,z+b*.65],tip],.027*L,.015*L,0x497f69,0xc9d58d);
   fruit(tip,end,s,s,0x965430,0xffcc7b);
   for(let k=0;k<22;k++){
    const ang=2.4*k,f=k/11-.92,rad=sqrt(1-f*f);
    const dir=V(rad*cos(ang),f,rad*sin(ang));
    fruit(tip.clone().addScaledVector(dir,.95*s),dir,s*.16,s*.188,0xe08231,0xffde81,5,3)
   }
  }
 }
 globes(31,-68,35,4);globes(-67,-172,92,3);
 // Little fans of lance-shaped moss leaves and a bent stalk bearing a
 // ribbed spore capsule. Leaves meet along a central crease.
 function moss(x,z,h,n){
  shadow(x,z,h*1.06);
  for(let j=0;j<n;j++){
   const a=j*2.399,l=h*(.48+.6*rand()),tilt=.23+.81*j/n;
   const dir=V(cos(a),0,sin(a)),side=V(-sin(a),0,cos(a)),root=V(x,0,z).addScaledVector(dir,.13*l);
   const tone=C([0xb5cf4c,0x8bc144,0x93ba37,0x5eaa55][j%4]);
   grid(4,6,(s,t)=>{
    const b=s*2-1,w=.176*l*(.01+sin(PI*t)**.81);
    const p=root.clone().addScaledVector(dir,l*t*tilt*(.65+.39*t)+w*(.16*cos(t*4)+.23*b*b)).addScaledVector(side,w*b);
    p.y=l*t*(1-.53*tilt*t)+w*.22*b*b;
    const c=C(0x154837).lerp(tone,t*.95).multiplyScalar(.7+.16*b+.11*rand());
    if(s===.5)c.lerp(C(0xe0e76c),.13+.33*t);
    return [p,c]
   })
  }
 }
 for(const row of [[-832,-1730,470,14],[-953,-2870,1310,16],[-1489,-3215,906,16],[1560,-4550,1260,18],[1970,-4130,690,13],[3080,-7810,1870,11],[-3860,-8430,1960,14]])moss(...row);
 function sporophyte(x,z,H,lean){
  const p=V(x+lean,H,z-H*.08),axis=V(lean/H*3.4,.68,.29).normalize();
  fibre([[x,0,z],[x-lean*.27,H*.27,z+H*.05],[x+lean*.31,H*.81,z],p],H*.018,H*.009,0x745213,0xf4aa51,15,7);
  const w=H*.045;
  fruit(p.clone().addScaledVector(axis,w*1.48),axis,w,w*1.96,0xac3912,0xf5ba3a,12,9);
  fruit(p.clone().addScaledVector(axis,w*3.09),axis,w*.64,w*.17,0x87401a,0xffc356);
  fruit(p.clone().addScaledVector(axis,w*3.43),axis,w*.47,w*.66,0xeb953a,0xffdc7b)
 }
 sporophyte(-1170,-2950,2190,470);sporophyte(-1280,-3188,1680,-190);
 sporophyte(1680,-4290,2450,-390);sporophyte(2860,-7910,3180,640);
 const solid=new T.BufferGeometry();
 solid.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 solid.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 solid.setIndex(ids);solid.computeVertexNormals();solid.computeBoundingSphere();
 group.add(new T.Mesh(solid,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x403424,shininess:32})));
 const contacts=new T.BufferGeometry();
 contacts.setAttribute('position',new T.Float32BufferAttribute(shade,3));
 contacts.setAttribute('color',new T.Float32BufferAttribute(alpha,4));
 const soft=new T.Mesh(contacts,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
 soft.renderOrder=-1;group.add(soft);
 return group
}
