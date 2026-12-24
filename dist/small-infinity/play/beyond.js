// Garden fixtures, local dimensions in millimetres.
import * as T from './three.module.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Y=V(0,1), X=V(1), Z=V(0,0,1);
const {sin,cos,PI,abs,max,min,hypot}=Math, tau=2*PI;
const radial=(a,r=1,y=0)=>V(r*cos(a),y,r*sin(a));
const color=(hex,scale=1)=>new T.Color(hex).multiplyScalar(scale);
function rng(seed){
  return (lo=0,hi=1)=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return lo+(hi-lo)*seed/4294967296;
  };
}
function painted(width,height,paint,edge=false){
  const el=document.createElement('canvas');el.width=width;el.height=height;
  paint(el.getContext('2d'),width,height);
  let map=new T.CanvasTexture(el); map.colorSpace=T.SRGBColorSpace;
  if(!edge)map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}
function stroke(ctx,points,ink,thickness){
  ctx.beginPath();ctx.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
  ctx.strokeStyle=ink;ctx.lineWidth=thickness;ctx.stroke();
}
function textureWood(){
  return painted(1024,384,(c,w,h)=>{
    let R=rng(564);
    c.fillStyle='#be7945';c.fillRect(0,0,w,h);
    const knots=[[174,58,7],[805,113,5],[456,240,9],[88,329,6],[683,352,4]];
    const yAt=(x,y)=>{
      let value=y+1.3*sin(x*tau/w*3+y*.061)+1.8*sin(x*tau/w+y*.008);
      for(const [kx,ky,r] of knots){
        let f=(x-kx)/(r*6),v=(y-ky)/(r*1.65);
        value+=r*v*1.83*Math.exp(-f*f-v*v);
      }
      return value;
    };
    for(let j=0;j<510;j++){
      let y=R(0,h),path=[];
      for(let x=0;x<=w;x+=8)path.push([x,yAt(x,y)+R(-.3,.3)]);
      stroke(c,path,R()>.47?'rgba(95,38,22,'+R(.04,.40)+')':'rgba(255,215,141,'+R(.05,.32)+')',R(.28,2.3));
    }
    for(let [x,y,r] of knots){
      for(let n=0;n<9;n++){
        let f=1.34-n*.132;
        c.beginPath(); c.ellipse(x,y,r*f*R(1.5,2.75),r*f,R(-.085,.085),0,tau);
        c.fillStyle=n%2?'#47201668':'#73331166';c.fill();
        c.strokeStyle='#f5b36674';c.lineWidth=.7;c.stroke();
      }
    }
    for(let j=0;j<3300;j++){
      let x=R(0,w),y=R(0,h),l=R(.6,21);
      stroke(c,[[x,y],[x+l,y+R(-.63,.63)]],R()>.5?'#ffe8b636':'#451e1045',R(.2,1));
    }
  });
}
function textureBark(){
  return painted(512,768,(c,w,h)=>{
    let R=rng(187);
    c.fillStyle='#493328';c.fillRect(0,0,w,h);c.lineJoin='round';
    for(let j=0;j<970;j++){
      let x=R(-10,w+10),y=R(-100,h),length=R(17,148),ww=R(4,17),edge=[];
      for(let i=0;i<9;i++)edge.push([x+sin((y+i*length/8)*.037+x/90)*5+R(-2.4,2.4),y+length*i/8]);
      stroke(c,edge,'#261c19aa',ww+3);
      stroke(c,edge,['#725441','#906c53','#624738','#674939','#755747','#5f493b'][j%6],ww);
      stroke(c,edge.map(([a,b])=>[a-ww*.38,b]),'#c4a78460',1.68);
      stroke(c,edge.slice(3).map(([a,b])=>[a+ww*.29,b]),'#33211c65',R(.6,1.8));
    }
    for(let j=0;j<2700;j++){
      let x=R(0,w),y=R(0,h);
      stroke(c,[[x,y],[x+R(-2,2),y+R(1,11)]],R()>.53?'#bea5845a':'#1d100e70',R(.4,1.6));
    }
    for(let j=0;j<55;j++){
      let x=R(0,w),y=R(0,h);
      for(let k=0;k<23;k++){
        c.fillStyle=R()>.44?'#afaf836a':'#4d562453'; c.beginPath();
        c.ellipse(x+R(-13,13),y+R(-22,22),R(.4,5),R(.8,8),R(-1,1),0,tau);c.fill();
      }
    }
  });
}
// Merge individual timbers, bolts, branches or twigs into shared geometry.
class Batch{
  pos=[]; normals=[]; uv=[]; colors=[]; idx=[];
  vertex(pt,n,u,v,c){
    this.pos.push(pt.x,pt.y,pt.z);this.normals.push(n.x,n.y,n.z);
    this.uv.push(u,v);this.colors.push(c.r,c.g,c.b);
  }
  quad(a,b,c,d){
    this.idx.push(a,b,c,a,c,d);
  }
  append(geometry,p,q,col){
    let g=geometry.attributes,n=this.pos.length/3,pt=V(),nm=V();
    for(let i=0;i<g.position.count;i++)this.vertex(pt.fromBufferAttribute(g.position,i).applyQuaternion(q).add(p),nm.fromBufferAttribute(g.normal,i).applyQuaternion(q),0,0,col);
    for(let i of geometry.index.array)this.idx.push(n+i);
  }
  finish(parent,material,name){
    const geo=new T.BufferGeometry();
    for(let [key,values,n] of [['position',this.pos,3],['normal',this.normals,3],['uv',this.uv,2],['color',this.colors,3]])geo.setAttribute(key,new T.Float32BufferAttribute(values,n));
    geo.setIndex(this.idx);
    let mesh=new T.Mesh(geo,material);mesh.name=name;parent.add(mesh);return mesh;
  }
}
export function makeTable(){
  let group=new T.Group(),wood=new Batch(),hardware=new Batch(),R=rng(387);
  group.name='Picnic table';
  const timber=(a,b,normal,thick,wide,factor=1,miter=false)=>{
    let d=b.clone().sub(a),L=d.length(); d.normalize();
    let axis=d.clone().cross(normal).normalize(),face=axis.clone().cross(d).normalize();
    let x0=R(),y0=R(),row=R(.93,1.08)*factor;
    let h=thick*.5,w=wide*.5,r=3.4;
    let ring=[[h,w-r],[h-r,w],[-h+r,w],[-h,w-r],[-h,-w+r],[-h+r,-w],[h-r,-w],[h,-w+r]];
    const section=(end,[y,z])=>{
      let pt=(end?b:a).clone().addScaledVector(face,y).addScaledVector(axis,z);
      if(miter)pt.addScaledVector(d,-(z*axis.y+y*face.y)/d.y);
      return pt;
    };
    let dist=0;
    for(let i=0;i<8;i++){
      let u=ring[i],v=ring[(i+1)%8],dy=v[0]-u[0],dz=v[1]-u[1],seg=hypot(dy,dz);
      let nm=face.clone().multiplyScalar(dz).addScaledVector(axis,-dy).normalize(),k=wood.pos.length/3;
      let tint=color(0xfff4e3,row*(nm.y<-.2?.59:nm.y>.5?1:.87));
      for(let j=0;j<2;j++){
        wood.vertex(section(j,u),nm,x0+j*L/1430,y0+dist/360,tint);
        wood.vertex(section(j,v),nm,x0+j*L/1430,y0+(dist+seg)/360,tint);
      }
      wood.quad(k,k+1,k+3,k+2);dist+=seg;
    }
    for(let end of [0,1]){
      let k=wood.pos.length/3,nm=miter?Y.clone():d.clone();if(!end)nm.negate();
      let tint=color(0xe2c8aa,row*.78);
      for(let u of ring)wood.vertex(section(end,u),nm,x0+u[0]/350,y0+u[1]/320,tint);
      for(let j=1;j<7;j++)wood.idx.push(k,end?k+j:k+j+1,end?k+j+1:k+j);
    }
  };
  const washer=new T.CylinderGeometry(13,13,1.7,14),head=new T.CylinderGeometry(8,10,6.2,6),pin=new T.CylinderGeometry(4.1,4.6,1.5,8);
  function fasten(point,dir,small=false){
    const q=new T.Quaternion().setFromUnitVectors(Y,dir);
    if(small){hardware.append(pin,point.clone().addScaledVector(dir,.61),q,color(0x80756a));return}
    hardware.append(washer,point.clone().addScaledVector(dir,.75),q,color(0x5a5149));
    hardware.append(head,point.clone().addScaledVector(dir,4.25),q,color(0xd9c8ab));
  }
  function plank(z,y,w){
    timber(V(-900,y-22,z),V(900,y-22,z),Y,44,w);
    for(let ex of [-1,1])for(let ez of [-1,1])fasten(V(ex*568,y,z+ez*(w/2-28)),Y,true);
  }
  for(let n=-2;n<=2;n++)plank(n*153.5,750,146);
  for(let s of [-1,1]){
    for(let z of [570,718])plank(s*z,440,140);
    let x=s*620;
    for(let t of [-1,1]){
      // Continue the original leg slope into the soil. The ground cuts
      // the timber at exactly the same footprint from either direction.
      timber(V(x,-6,t*(562+6*357/706)),V(x,706,t*205),X,54,108,.88,true);
      for(let y of [311,370,636,680])fasten(V(x+s*27,y,t*(562-(357/706)*y)),V(s));
    }
    timber(V(s*567,341,-775),V(s*567,341,775),X,52,110,.88);
    timber(V(s*567,658,-363),V(s*567,658,363),X,52,96,.89);
    timber(V(s*543,352,0),V(s*168,650,0),Z,55,68,.86);
  }
  timber(V(-541,662,0),V(541,662,0),Y,88,66,.85);
  const tex=textureWood();
  wood.finish(group,new T.MeshPhongMaterial({map:tex,vertexColors:true,shininess:11,specular:0x16120d}),'Redwood planks');
  hardware.finish(group,new T.MeshPhongMaterial({vertexColors:true,shininess:48,specular:0xb5b3aa}),'Fasteners');
  washer.dispose();head.dispose();pin.dispose();
  return group;
}

function leafSpray(){
  return painted(640,576,(c,w,h)=>{
    let R=rng(653);c.lineJoin='round';c.lineCap='round';
    function leaflet(x,y,a,L){
      c.save();c.translate(x,y);c.rotate(a);
      c.scale(L/93,L/93);c.beginPath();c.moveTo(0,0);
      c.bezierCurveTo(-8,-7,-23,-10,-18,-21);
      c.bezierCurveTo(-13,-33,-32,-31,-27,-43);
      c.bezierCurveTo(-26,-50,-14,-49,-21,-57);
      c.bezierCurveTo(-27,-72,-4,-63,-11,-78);
      c.bezierCurveTo(-10,-98,13,-99,10,-77);
      c.bezierCurveTo(8,-68,31,-72,20,-54);
      c.bezierCurveTo(13,-46,34,-48,27,-36);
      c.bezierCurveTo(18,-29,15,-30,20,-20);
      c.bezierCurveTo(19,-12,7,-8,0,0);c.closePath();
      let grad=c.createLinearGradient(-23,-47,23,-47);
      grad.addColorStop(0,'#cddd77');grad.addColorStop(.51,'#b4cc6c');grad.addColorStop(.53,'#95b759');grad.addColorStop(1,'#aecc62');
      c.fillStyle=grad;c.fill();
      stroke(c,[[0,0],[1,-52],[0,-84]],'#ddeb9da8',1.6);
      for(let j=0;j<3;j++)for(let s of [-1,1])stroke(c,[[0,-11-17*j],[16*s,-24-17*j]],'#deeca17f',1);
      c.restore();
    }
    function sprig(x0,y0,x1,y1,L){
      let baseAngle=Math.atan2(x1-x0,y0-y1);
      let pts=[],leaves=[];
      for(let i=0;i<=9;i++){
        let t=i/9,phi=sin(t*PI)*L*.12;
        let x=x0+(x1-x0)*t+phi*cos(baseAngle),y=y0+(y1-y0)*t+phi*sin(baseAngle);
        pts.push([x,y]);
        if(i>0)leaves.push([x,y,baseAngle+((i%2)*2-1)*R(.68,1.37),L*R(.79,1.19)]);
      }
      stroke(c,pts,'#7a7132',3.7);
      for(let pt of leaves)leaflet(...pt);
      leaflet(x1,y1,baseAngle,L*.94);
    }
    stroke(c,[[326,578],[315,425],[321,326],[302,217],[329,101]],'#836138',7);
    for(let s of [-1,1]){
      for(let j=0;j<4;j++){
        let y=501-91*j;
        sprig(321,y,320+s*(j===3?123:218)+R(-10,10),y-R(86,119),j===3?68:82);
      }
    }
    sprig(320,304,321,80,75);
  },true);
}
export function makeTree(){
  let group=new T.Group(),trunk=new Batch(),leaves=new Batch(),R=rng(86251);
  group.name='Oak';
  // Continuous local frames keep bark furrows running along each limb.
  function branch(points,a,b,sides,steps,rough=.056,flare=0,root=false){
    let curve=new T.CatmullRomCurve3(points),last,phase=R(0,tau),start=R(),len=0;
    let n=V(0,0,1),k=trunk.pos.length/3;
    for(let j=0;j<=steps;j++){
      let f=j/steps,center=curve.getPoint(f),axis=curve.getTangent(f);
      if(last)len+=center.distanceTo(last);
      last=center;
      // The cross section of a buttress root stays upright as its
      // centerline descends. Its two sides continue below the lawn.
      if(root){axis.y=0;axis.normalize();n=Y.clone().cross(axis)}
      else if(abs(axis.dot(n))>.99)n=V(1);
      let v=axis.clone().cross(n).normalize(); n=v.clone().cross(axis).normalize();
      let r=(a+(b-a)*Math.pow(f,1.43))*(1+.046*sin(f*PI*3)) + flare*Math.exp(-18*f);
      for(let i=0;i<=sides;i++){
        let t=i/sides,angle=(i===sides?0:t*tau),phi=angle+phase+.24*f;
        let theta=root?angle:phi;
        let nm=n.clone().multiplyScalar(cos(theta)).addScaledVector(v,sin(theta));
        let flutes=sin(5*phi+sin(2*f))*.62+cos(11*phi+f*1.6)*.39+sin(3*phi)*.31;
        let pt=center.clone().addScaledVector(nm,r*(1+rough*flutes));
        if(root){
          // Upper arch (0..4), then three buried vertices. Match the
          // horizontal coordinates at each shoulder so the bark meets
          // the ground even where the root flares away from the trunk.
          if(i===0||i===4||i===8)pt.y=max(1,center.y);
          if(i===5||i===7){
            const rail=k+j*(sides+1)+(i===5?4:0);
            pt.fromArray(trunk.pos,3*rail);pt.y=-12
          }else if(i===6)pt.set(center.x,-16,center.z);
        }else if(flare&&j===0)pt.y=-12;
        let value=(.85+flutes*.17)*(.73+.27*min(1,pt.y/2000));
        let col=color(pt.y<800?0xc8d297:0xfff6e5,value);
        trunk.vertex(pt,nm.addScaledVector(axis,(a-b)/max(100,curve.getLength())).normalize(),t*max(1,Math.round(a/164)),start+len/1230,col);
        if(i&&j){
          let m=k+j*(sides+1)+i;
          trunk.quad(m-sides-2,m-sides-1,m,m-1);
        }
      }
    }
    // The sweep is a closed solid, including each twig tip. Use the
    // actual section centroid since the first ring can be tilted.
    for(let end of [0,1]){
      const ring=k+end*steps*(sides+1),p=V(),q=V();
      for(let i=0;i<sides;i++)p.add(q.fromArray(trunk.pos,3*(ring+i)));
      const cap=trunk.pos.length/3;
      const axis=curve.getTangent(end);
      if(root){axis.y=0;axis.normalize()}
      trunk.vertex(p.divideScalar(sides),axis.multiplyScalar(end?1:-1),.5,start+end*len/1230,color(0xb8956e));
      for(let i=0;i<sides;i++)trunk.idx.push(cap,ring+i+1-end,ring+i+end)
    }
    return curve;
  }
  const spine=branch([V(),V(-27,1350,20),V(125,2800,-74),V(40,4050,48),V(-286,5160,360),V(-220,7100,168),V(380,8850,-127),V(302,11000,207)],461,105,32,40,.081,241);
  for(let i=0;i<11;i++){
    let phi=i*tau/11+R(-.14,.14),reach=R(1340,1920);
    branch([radial(phi,300,R(540,1060)),radial(phi,590,R(130,235)),radial(phi+.12,reach*.72,40),radial(phi+.04,reach,0)],R(161,230),5,8,7,.1,0,true);
  }
  function spray(origin,theta,tilt,span,depth,tint){
    let dx=radial(theta+PI*.5),dy=radial(theta,sin(tilt),cos(tilt));
    let face=dy.clone().cross(dx).normalize(),k=leaves.pos.length/3;
    const radius=hypot(origin.x,origin.z);
    let light=min(1.19,max(.5,.42+radius*.000047+(origin.y-5000)*.000067))*tint;
    let shade=color(0x8fc68b,light*.74),tip=color(0xd5f0a5,light*1.32);
    for(let j=0;j<=2;j++)for(let i=0;i<=2;i++){
      let u=i/2,t=j/2;
      let pt=origin.clone().addScaledVector(dx,span*(u-.5)*(1-.2*t)).addScaledVector(dy,depth*(t-.16));
      pt.y+=span*(.093*sin(t*PI)-.17*(u-.5)**2);
      let normal=face.clone().addScaledVector(dx,(u-.5)*.64).addScaledVector(dy,t*.45).normalize();
      leaves.vertex(pt,normal,u,t,shade.clone().lerp(tip,t));
      if(i&&j){let m=k+j*3+i;leaves.quad(m-4,m-1,m,m-3)}
    }
  }
  function tuft(tip,phi,scale){
    let tint=R(.8,1.16);
    for(let i=0;i<9;i++){
      let a=phi+i*2.4;
      let point=tip.clone().add(radial(a,R(40,360)*scale,R(-300,200)*scale));
      let tilt=(i<3?R(.18,.75):i<6?R(.84,1.42):R(1.52,2.1));
      spray(point,a,tilt,R(1180,1930)*scale,R(1250,2000)*scale,tint);
    }
  }
  function fork(a,b,r,sways,scale=1){
    let phi=Math.atan2(b.z-a.z,b.x-a.x),wobble=a.distanceTo(b);
    let mid=(t,side,bend)=>a.clone().lerp(b,t).add(radial(phi+PI/2,wobble*side,wobble*bend));
    let limb=branch([a,mid(.24,.084,-.043),mid(.55,-.057,-.059),mid(.76,-.032,.012),b],r,r*.18,r>128?10:7,10,.07);
    for(let t of [.47,.74,.98]){
      let start=limb.getPoint(t);
      let angle=phi+(t<.5?R(.5,1.28):t<.9?R(-1.33,-.65):R(-.6,.4));
      let end=start.clone().add(radial(angle,R(720,1950)*scale,R(1140,2660)*scale));
      if(end.y>12700)end.y=R(12300,12900);
      let sub=branch([start,start.clone().lerp(end,.54).add(radial(angle+.8,290,-162)),end],r*(.53-.36*t),26,6,6,.055);
      for(let i=0;i<sways;i++){
        let f=.45+.5*i/(sways-1),root=sub.getPoint(f);
        let tip=root.clone().add(radial(angle+(i===0?-1:i===1?1.27:.02),R(580,1280)*scale,R(440,1450)*scale));
        tip.y=min(13400,tip.y);
        branch([root,root.clone().lerp(tip,.58).add(radial(angle,74,-110)),tip],R(21,43),5,4,4,.036);
        tuft(tip,angle,scale);
      }
      tuft(end,angle,scale);
    }
  }
  // Low spreading limbs and a second, taller layer of crown.
  for(let i=0;i<9;i++){
    let phi=i*2.4;
    let start=spine.getPoint(.255+.03*i);
    let end=radial(phi,R(2910,4370),R(5870,7630)+i*165);
    fork(start,end,R(167,238),3);
  }
  for(let i=0;i<5;i++){
    let phi=i*2.4+1.39;
    fork(spine.getPoint(.53+i*.065),radial(phi,R(1410,2300),R(9340,11600)),R(116,157),3,.93);
  }
  fork(spine.getPoint(.81),V(-400,11740,175),105,3,.94);
  let highest=0;
  for(let i=1;i<leaves.pos.length;i+=3)highest=max(highest,leaves.pos[i]);
  for(let set of [trunk,leaves])for(let i=1;i<set.pos.length;i+=3)set.pos[i]*=15000/highest;
  let bark=textureBark();
  trunk.finish(group,new T.MeshPhongMaterial({map:bark,vertexColors:true,shininess:6,specular:0x0a0806}),'Limbs and buttress roots');
  const leafMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:leafSpray(),alphaTest:.37,emissive:0x0c1b0d});
  leaves.finish(group,leafMat,'Leaf sprays');
  return group;
}
