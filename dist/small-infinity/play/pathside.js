import * as T from './three.module.js';

// A few centimetres of the edge of the garden path. All distances are mm.
export function makePathside(){
 const group=new T.Group(),{sin,cos,abs,PI,min,max,sqrt,pow}=Math,tau=PI*2;
 group.name='Autumn maple and flowering clover';
 let seed=34059443;
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const V=(...a)=>new T.Vector3(...a),C=c=>new T.Color(c),up=V(0,1,0);
 const positions=[],colors=[],triangles=[];
 // One texture for the debris on the path. Its alpha is sampled by the
 // lawn at this fixed location instead of drawing overlapping triangles.
 const contact=document.createElement('canvas');contact.width=contact.height=768;
 const ink=contact.getContext('2d');
 ink.setTransform(.75,0,0,.75,384,384);
 // Thin geometry, clustered into a single draw.
 function vertex(p,c){
  positions.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b);return positions.length/3-1
 }
 function grid(cols,rows,at){
  const first=positions.length/3;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const n=vertex(...at(i/cols,j/rows));
   if(i&&j){const a=n-cols-2;triangles.push(a,a+1,n,a,n,a+cols+1)}
  }
 }
 function stem(points,w,t,col,N=9,sides=6){
  const curve=new T.CatmullRomCurve3(points),color=C(col);
  const axis=abs(curve.getTangent(.5).x)>.76?V(0,0,1):V(1,0,0);
  grid(sides,N,(s,u)=>{
   const dir=curve.getTangent(u),x=dir.clone().cross(axis).normalize(),y=dir.clone().cross(x);
   const R=w+(t-w)*u;
   return [curve.getPoint(u).addScaledVector(x,R*cos(tau*s)).addScaledVector(y,R*sin(tau*s)),color.clone().multiplyScalar(.74+.3*u+.1*sin(tau*s))]
  })
 }
 const ovalGeo=new T.SphereGeometry(1,9,6),crystal=new T.IcosahedronGeometry(1,0);
 function oval(p,w,h,d,col,dir=up,geo=ovalGeo){
  const first=positions.length/3,q=new T.Quaternion().setFromUnitVectors(up,dir.clone().normalize());
  const a=geo.attributes.position,c=C(col);
  for(let i=0;i<a.count;i++){
   const b=V().fromBufferAttribute(a,i).multiply(V(w,h,d)).applyQuaternion(q);
   vertex(b.add(p),c.clone().multiplyScalar(.84+.15*a.getY(i)+.04*r()));
  }
  if(geo.index)for(const k of geo.index.array)triangles.push(first+k);
  else for(let i=0;i<a.count;i++)triangles.push(first+i)
 }
 function shadow(x,z,w,d,a=.48){
  ink.save();ink.translate(x,z);ink.scale(w,d);
  const grad=ink.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,'#000');grad.addColorStop(1,'#0000');
  ink.fillStyle=grad;ink.globalAlpha=a;ink.fillRect(-1,-1,2,2);ink.restore()
 }
 // The painted silhouette is cut out of a curved lamina. Every vein and
 // speck follows the folds, including the turned-up outer lobes.
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1280;
 const ctx=canvas.getContext('2d');
 ctx.scale(canvas.width/180,canvas.height/150);ctx.translate(90,121);ctx.scale(1,-1);
 const half=[[0,0],[8,-3],[20,-13],[22,-10],[32,-17],[32,-12],[43,-15],[41,-10],[56,-13],[51,-5],[62,-3],[55,1],[57,5],[47,4],[49,7],[37,10],[31,16],[42,18],[51,15],[48,21],[68,20],[64,25],[75,28],[69,34],[82,42],[76,44],[83,57],[73,54],[75,60],[65,58],[61,68],[58,62],[51,70],[49,63],[44,65],[39,54],[29,48],[24,52],[30,64],[27,68],[35,83],[28,81],[29,91],[23,87],[16,98],[14,93],[8,99],[0,117]];
 const edge=half.concat(half.slice(1,-1).reverse().map(([x,y])=>[-x*.96,y*.99+.045*x]));
 ctx.beginPath();ctx.moveTo(0,0);
 for(const [x,y]of edge)ctx.lineTo(x,y);
 ctx.closePath();ctx.save();ctx.clip();
 const gradient=ctx.createLinearGradient(-14,-2,17,112);
 for(const [a,c]of [[0,'#7a2916'],[.19,'#ba3e17'],[.48,'#d74116'],[.73,'#ae291d'],[1,'#eca132']])gradient.addColorStop(a,c);
 ctx.fillStyle=gradient;ctx.fillRect(-90,-29,180,150);
 for(let i=0;i<85;i++){
  const x=r()*170-85,y=r()*140-23,d=4+r()*27;
  const g=ctx.createRadialGradient(x,y,0,x,y,d);
  g.addColorStop(0,i%2?'#fcab154a':'#80142745');g.addColorStop(1,'#d4491400');
  ctx.fillStyle=g;ctx.fillRect(x-d,y-d,2*d,2*d)
 }
 for(let i=0;i<14000;i++){
  const x=r()*180-90,y=r()*150-29,d=.04+.44*r()**4;
  ctx.fillStyle=i%3?'#611a1540':'#ffde9a4a';ctx.fillRect(x,y,d,d*1.5);
 }
 ctx.lineCap='round';
 function vein(x0,y0,x1,y1,w,level){
  const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy),bend=(r()-.5)*.22;
  let x=x0,y=y0;
  for(let i=1;i<=12;i++){
   const t=i/12,q=t*(1-t)*bend,X=x0+t*dx+dy*q,Y=y0+t*dy-dx*q;
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);
   ctx.lineWidth=w*(1-.87*t);ctx.strokeStyle=level===2?'#ffb047':level?'#ffad427f':'#ffc16d56';ctx.stroke();
   if(level&&i%2===0&&i<=10){
    for(const s of [-1,1]){
     const k=(.11+.22*r())*(1.08-.5*t);
     vein(X,Y,X+k*(dx+dy*s),Y+k*(dy-dx*s),w*.29,level-1)
    }
   }
   x=X;y=Y
  }
 }
 for(const s of [-1,1]){
  vein(0,0,s*56,-9,1.15,2);vein(0,0,s*82,55,1.64,2);
  vein(s*33,23,s*66,65,.82,1);vein(s*16,11,s*71,23,.72,1)
 }
 vein(0,0,0,116,2,2);
 ctx.restore();
 ctx.beginPath();for(const [x,y] of edge)ctx.lineTo(x,y);ctx.closePath();
 ctx.strokeStyle='#e78a306b';ctx.lineWidth=.76;ctx.stroke();
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const leaf=new T.PlaneGeometry(180,150,64,56),attr=leaf.attributes.position;
 function curl(x,y){
  const a=abs(x);
  return 2.4+.042*a+18*(a/83)**4+7*(y/112)**4+3.3*sin(.089*x+.024*y)**2+
   2.5*cos(.071*y-.068*x)+a*.041*sin(.21*y+.11*x)+2.8*Math.exp(-a/3)
 }
 for(let i=0;i<attr.count;i++){
  const x=attr.getX(i),y=attr.getY(i)+46;attr.setXYZ(i,-126+x+.035*y,curl(x,y),-131-y+.035*x)
 }
 leaf.computeVertexNormals();
 const blade=new T.Mesh(leaf,new T.MeshPhongMaterial({map,side:T.DoubleSide,alphaTest:.39,shininess:8,specular:0x17110b}));group.add(blade);
 stem([V(-126,curl(0,0),-131),V(-132,5,-111),V(-151,1.55,-82),V(-172,3,-64)],1.7,1.1,0x9d471e);
 shadow(-126,-162,108,84,.73);shadow(-126,-205,68,58,.49);shadow(-143,-96,26,18,.29);
 // White clover. Three folded, heart-shaped leaflets share each petiole.
 const root=V(61,.1,-86);
 function clover(x,y,z,size,heading){
  const knot=V(x,y,z);
  stem([root,V((x+61)*.5,y*.32,(z-86)*.5),knot],.86,.46,0x668333,8);
  for(let l=0;l<3;l++){
   const a=heading+tau*l/3,tilt=.15+.62*r(),length=size*(.92+.16*r());
   const f=V(cos(a),tilt,sin(a)).normalize(),side=V(-sin(a),0,cos(a));
   const tint=C([0x589426,0x387d30,0x659828][l]);
   grid(14,20,(s,t)=>{
    const k=2*s-1,edge=abs(k),w=.52*length*pow(max(0,sin(PI*t)),.59)*(.77+.36*t);
    const tip=1-.115*(1-edge)**2*t**6;
    const pt=knot.clone().addScaledVector(f,length*t*tip).addScaledVector(side,w*k);
    pt.y+=.33*w*edge+.053*length*sin(t*PI)-.14*length*t**3;
    const c=tint.clone().multiplyScalar(.54+.56*t-.14*k+.064*sin(57*t+8*edge));
    if(abs(t-.61+.18*edge)<.065)c.lerp(C(0xd4e681),.55*(1-edge*.67));
    if(edge<.02)c.lerp(C(0xc6db73),.49);
    return [pt,c]
   })
  }
  shadow(x,z,size*1.4,size*1.22,.41)
 }
 for(const row of [[58,44,-77,21,.8],[82,36,-95,18,1.4],[41,22,-67,17,2.9],
  [79,57,-77,15,2.1],[60,18,-106,17,4.3],[69,11,-53,13,1.5],[53,59,-101,15,.7]])clover(...row);
 function blossom(x,y,z,R){
  const top=V(x,y,z);
  stem([root,V(x+5,y*.38,z-5),V(x+3,y*.77,z),top],1.03,.67,0x658431,11);
  oval(top,R*.71,R*.67,R*.71,0xa57961);
  for(let i=0;i<56;i++){
   const a=i*2.39996,h=-.77+1.76*(i+.3)/56,d=sqrt(1-h*h);
   const n=V(cos(a)*d,h,sin(a)*d),pos=top.clone().addScaledVector(n,R*.72);
   const tip=V(n.x,.49+h,n.z).normalize();
   oval(pos,R*.139,R*.43,R*.17,h<-.31?0xca8972:h<.18?0xf0b6a0:0xfff1d5,tip);
   oval(pos.clone().addScaledVector(tip,R*.195),R*.142,R*.285,R*.15,h<-.28?0xe39780:0xfff4db,tip)
  }
 }
 blossom(56,78,-79,10.4);blossom(89,62,-109,8.2);
 shadow(61,-86,44,32,.52);
 // A single winged samara, its ribbed membrane curled off the pavement.
 const axis=V(-.64,0,-.768),across=V(.768,0,-.64),start=V(-12,1.93,-18);
 function wing(t,s){
  const q=sin(PI*t)**.54*(.59+.51*t);
  const p=start.clone().addScaledVector(axis,t*29).addScaledVector(across,10*q*(s-.66)+2.1*sin(PI*t));
  p.y+=1.06*sin(t*tau)+2.4*t*t+q*1.6*(s-.52)**2+.22*sin(s*54)*q;
  return p
 }
 grid(38,30,(s,t)=>[wing(t,s),C(0x9e4721).lerp(C(0xf9cc76),min(1,.24+.55*s+.18*sin(s*54)+.06*r()))]);
 stem(Array.from({length:9},(_,i)=>wing(i/8,.035)),.39,.08,0x88432b,16);
 for(let i=1;i<9;i++)stem(Array.from({length:6},(_,j)=>wing(.04+.18*j,.025*j*i)),.065,.022,0xffdb8d,12,4);
 oval(start,2.4,4.45,2.02,0x915132,axis);
 shadow(-12,-18,4.9,5.5,.78);shadow(-23,-30,10,12,.43);
 const stones=[0xb59473,0x79716c,0xe3c497,0x998471,0xcbd1c3,0x968978];
 for(let i=0;i<310;i++){
  const depth=6*pow(49,r()),s=i%2?1:-1,x=s*(.27+r()*1.1)*depth;
  const R=min(depth*.083,.21+pow(r(),4)*min(6,depth*.066));
  const h=R*(.32+r()*.5);
  oval(V(x,h*.39,-depth),R,h,R*(.67+.49*r()),stones[i%6],V(r()-.5,1,r()-.5),crystal);
  shadow(x,-depth,1.74*R,1.48*R,.57)
 }
 const g=new T.BufferGeometry();
 for(const [k,data]of [['position',positions],['color',colors]])g.setAttribute(k,new T.Float32BufferAttribute(data,3));
 g.setIndex(triangles);g.computeVertexNormals();
 group.add(new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:9,specular:0x10120a})));
 const texture=new T.CanvasTexture(contact);texture.flipY=false;
 group.userData.shade=texture;
 return group
}
