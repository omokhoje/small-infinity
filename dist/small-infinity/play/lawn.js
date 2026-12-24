import * as T from './three.module.js';

// A blade thinner than a pixel can alternate between a bright line and
// nothing as the camera moves. Fade by the projected width of the blade
// at the actual drawing resolution, independently of body scale.
export function softenGrass(mesh){
 const {geometry:g,material:m}=mesh;
 if(!g.hasAttribute('bladeWidth')){
  // The outer grass mesh has four pairs of vertices per blade. Reuse its
  // base width along the whole blade so tapered tips don't pop on and off.
  const pos=g.getAttribute('position'),widths=new Float32Array(pos.count);
  const left=new T.Vector3(),right=new T.Vector3();
  for(let i=0;i<pos.count;i+=8){
   left.fromBufferAttribute(pos,i);right.fromBufferAttribute(pos,i+1);
   widths.fill(left.distanceTo(right),i,i+8)
  }
  g.setAttribute('bladeWidth',new T.BufferAttribute(widths,1))
 }
 const halfHeight={value:1};
 mesh.onBeforeRender=renderer=>{
  halfHeight.value=(renderer.getRenderTarget()?.height??renderer.domElement.height)*.5
 };
 m.transparent=true;m.forceSinglePass=true;
 m.onBeforeCompile=shader=>{
  shader.uniforms.halfHeight=halfHeight;
  shader.vertexShader=`attribute float bladeWidth;
   uniform float halfHeight;
   varying float coverage;
   `+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    float pixels=bladeWidth*halfHeight*projectionMatrix[1][1]/max(.00001,gl_Position.w);
    coverage=smoothstep(.42,1.85,pixels);`);
  shader.fragmentShader='varying float coverage;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(coverage<.005)discard;
    diffuseColor.a*=coverage;`)
 };
 return mesh
}

// A single fixed patch around the clearing. Lengths and coordinates are mm.
export function makeLawnBorder(){
 const group=new T.Group();
 group.name='Meadow grass and white clover';
 let seed=0x63ec155;
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const {cos,sin,PI,min,max,sqrt,pow,abs,hypot}=Math,TAU=2*PI;
 const random=(a,b)=>a+(b-a)*r(),saturate=x=>max(0,min(1,x)),C=n=>new T.Color(n);
 const green=C(0x246244),lime=C(0xa5bd4d),gold=C(0xdcaf54),yellow=C(0xe4d774);
 const clover=C(0x21634a),mint=C(0x94b958),white=C(0xdce5ab),stem=C(0x698f40);
 function batch(name){
  const pos=[],col=[],idx=[],widths=[];
  function push(x,y,z,c,f=1,width=.78){
   const i=pos.length/3;
   pos.push(x,y-5,z);
   col.push(c.r*f,c.g*f,c.b*f);widths.push(width);
   return i
  }
  function finish(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('color',new T.Float32BufferAttribute(col,3));
   g.setAttribute('bladeWidth',new T.Float32BufferAttribute(widths,1));
   g.setIndex(idx);g.computeBoundingSphere();
   const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
   const m=new T.Mesh(g,mat);m.name=name;
   group.add(softenGrass(m))
  }
  return {push,idx,finish}
 }
 const blades=batch('Fescue'),leaves=batch('Clover');
 // Stamp the root shadows once into a mipmapped alpha channel. The lawn
 // shader samples them directly, so they never compete for depth with turf.
 const canvas=document.createElement('canvas'),stamp=document.createElement('canvas');
 canvas.width=canvas.height=1024;stamp.width=stamp.height=96;
 const shade=canvas.getContext('2d'),brush=stamp.getContext('2d');
 const falloff=brush.createRadialGradient(48,48,0,48,48,48);
 falloff.addColorStop(0,'#000');falloff.addColorStop(1,'#0000');
 brush.fillStyle=falloff;brush.fillRect(0,0,96,96);
 const scale=canvas.width/1800;
 shade.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
 // Horizontal clearance including the blades' *tips* and the clover leaf margins.
 function room(x,z){
  return min(max(abs(x),abs(z))-51,hypot(x+135,z+105)-87,
   max(abs(x-58)-91,abs(z+57))-19,max(abs(x-66)-27,abs(z-48))-18,
   hypot(x+60,z-24)-20,hypot(x-12,z-28)-40)
 }
 function shadow(x,z,s,opacity){
  shade.globalAlpha=opacity;
  shade.drawImage(stamp,x-s,z-1.03*s,s*2,s*2.52)
 }
 function blade(x,z,h,radius,a,w,tint,fine){
  const n=fine?4:3,dx=cos(a),dz=sin(a),bend=random(-.36,.36);
  const twist=random(-1.1,1.1),roll=random(-.8,.8);
  const flat=random(.03,.19)+.29*radius/h;
  const soft=tint.clone().lerp(yellow,random(.08,.32));
  for(let j=0;j<=n;j++){
   const f=j/n,t=f*(1.0-.19*(1-f));
   const b=radius*t*(.25+.75*t),s=radius*bend*t*(1-t);
   const X=x+dx*b+dz*s,Z=z+dz*b-dx*s,Y=h*t*(1-flat*t*t)-.1;
   const brightness=.25+.8*sqrt(t);
   if(j===n){
    const k=blades.push(X,Y,Z,soft,brightness,w*1.56);
    blades.idx.push(k-2,k-1,k)
   }else{
    const side=a+roll+t*twist,sw=w*(.78+.28*sin(t*PI)-.57*t*t);
    const sx=sin(side)*sw,sz=cos(side)*sw,up=.34*sw*sin(roll+t*2);
    const c=tint.clone().lerp(soft,.46*t);
    const k=blades.push(X-sx,Y-up,Z+sz,c,brightness*.68,w*1.56);
    blades.push(X+sx,Y+up,Z-sz,c,brightness*1.12,w*1.56);
    if(j)blades.idx.push(k-2,k-1,k,k-1,k+1,k)
   }
  }
 }
 // A shade-biased scatter keeps green patches together and lets the outer
 // meadow thin out without a distinct ring around the clearing.
 let count=0;
 for(let i=0;i<6000&&count<1740;i++){
  const distance=53+sqrt(r())*random(404,710),theta=TAU*r();
  const x=distance*cos(theta),z=distance*sin(theta),space=room(x,z)-2;
  if(space<3)continue;
  const meadow=.47+.18*sin(.021*x+.016*z)+.13*sin(.042*z-.021*x)+.11*cos(.011*z);
  if(r()<.2-.18*meadow)continue;
  const hue=saturate(.62*meadow+.56*r()-.1),h0=min(space*1.4,random(23,57)*(.75+.52*meadow));
  const tint=green.clone().lerp(lime,hue*hue);
  if(r()<.067)tint.lerp(gold,.47+.38*r());
  const first=TAU*r(),n=r()<.62?5:6;
  shadow(x,z,min(h0*.78,space*.65),.48);
  for(let j=0;j<n;j++){
   const a=first+TAU*j/n+random(-.38,.38);
   const h=h0*random(.56,1.2);
   const b=min(h*random(.4,1.05),space*.81);
   blade(x,z,h,b,a,min(random(.77,2.05),.13*space),tint,distance<302)
  }
  count++
 }
 // Three heart-shaped, folded leaflets per stem. The pale chevron is part
 // of the leaf itself, so even a grazing view sees a continuous surface.
 function sprig(x,z,h,L){
  const first=TAU*r(),tilt=random(-.24,.24);
  const sx=x+cos(first)*L*.55,sz=z+sin(first)*L*.55;
  const base=clover.clone().lerp(mint,random(.08,.55));
  shadow(x,z,L*1.22,.4);
  for(let j=0;j<=3;j++){
   const a=TAU*j/3,q=cos(a)*.39,k=sin(a)*.39;
   const v=leaves.push(x+q,-.1,z+k,stem,.3);
   leaves.push(sx+q,h,sz+k,stem);
   if(j)leaves.idx.push(v-2,v-1,v,v-1,v+1,v)
  }
  for(let j=0;j<3;j++){
   const a=first+TAU*j/3+random(-.07,.07),dx=cos(a),dz=sin(a);
   const length=L*random(.84,1.08),incline=random(-.12,.32);
   const color=base.clone().lerp(mint,r()*.22);
   for(const [row,f] of [0,.22,.435,.51,.576,.72,.87,1].entries()){
    for(let u=-2;u<=2;u++){
     const w=u*.5,m=abs(w);
     const across=length*w*[.04,.28,.418,.44,.465,.48,.385,.26][row];
     const t=f-(row>=2&&row<=4?.17*m:row===7?.105*(1-m):0);
     const forward=length*t;
     const rise=forward*incline+length*(.13*sin(PI*t)+.115*m*sin(PI*f));
     const c=row===3?color.clone().lerp(white,.50):color;
     const k=leaves.push(sx+dx*forward-dz*across,h+rise+tilt*across,sz+dz*forward+dx*across,
      c,(.82+.23*f)*(u===0?.74:1+.11*w),length*.76);
     if(row&&u>-2)leaves.idx.push(k-6,k-5,k,k-6,k,k-1)
    }
   }
  }
 }
 for(const [cx,cz] of [[126,17],[-48,106],[-245,-91],[36,-136],[-144,29],[181,-118],[284,104],[-253,175],[76,253],[-123,-265],[364,-202],[-325,275],[-43,386]]){
  for(let n=0;n<4;n++){
   const x=cx+random(-22,22),z=cz+random(-22,22),L=min(random(9,18),room(x,z)/1.9);
   if(L>6)sprig(x,z,random(11,29),L)
  }
 }
 blades.finish();leaves.finish();
 const texture=new T.CanvasTexture(canvas);
 texture.flipY=false;
 group.userData.shade=texture;
 return group
}
