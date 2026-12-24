import * as T from './three.module.js';

// Coordinates below are millimetres on a standing adult. Bake all the trim
// into each joint's geometry so a moving figure needs only thirteen draws.
export function makeHuman(){
 const group=new T.Group(),model=new T.Group();
 group.name='Human explorer';model.scale.setScalar(.5/1750);group.add(model);
 const {sin,cos,PI,abs,pow,sign,acos,hypot,min,max}=Math,tau=2*PI;
 const kit=new T.MeshPhongMaterial({vertexColors:true,shininess:13,specular:0x151712});
 const v=(...a)=>new T.Vector3(...a);
 const jacket=0x117a79,trim=0x134b58,hem=0x103b49,denim=0x293a50,navy=0x182c41,
       skin=0xad6343,hair=0x291b1c,coal=0x1b2027,sand=0xf1d39a,stone=0xffefd2,
       copper=0xd6612e,orange=0xf78e36,leather=0x884933,steel=0x597785;
 const sphere=new T.SphereGeometry(1,14,10),tube=new T.CylinderGeometry(1,1,1,9),up=v(0,1,0);
 function batch(parent,x=0,y=0,z=0){
  const pos=[],norm=[],color=[],index=[],p=v(),normal=new T.Matrix3(),matrix=new T.Matrix4();
  function add(g,c,offset=v(),scale=v(1,1,1),q=new T.Quaternion()){
   const {position:a,normal:n}=g.attributes,b=pos.length/3,t=new T.Color(c);
   matrix.compose(offset,q,scale);normal.getNormalMatrix(matrix);
   for(let i=0;i<a.count;i++){
    p.fromBufferAttribute(a,i).applyMatrix4(matrix);pos.push(p.x,p.y,p.z);
    p.fromBufferAttribute(n,i).applyNormalMatrix(normal);norm.push(p.x,p.y,p.z);color.push(t.r,t.g,t.b);
   }
   for(const i of g.index.array)index.push(b+i);
  }
  function oval(c,x,y,z,w,h,d,rx=0,rz=0){
   add(sphere,c,v(x,y,z),v(w,h,d),new T.Quaternion().setFromEuler(new T.Euler(rx,0,rz)))
  }
  function cord(c,r,...pts){
   for(let i=1;i<pts.length;i++){
    const a=v(...pts[i-1]),b=v(...pts[i]),dir=b.clone().sub(a);
    add(tube,c,a.lerp(b,.5),v(r,dir.length()+r*.7,r),new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
   }
  }
  // Rounded horizontal sections. Each row is height, half-width, half-depth,
  // front/back shift, then lateral shift.
  function loft(c,rows,e=1,N=16){
   const a=[],ix=[],fn=x=>sign(x)*pow(abs(x),e);
   for(let j=0;j<rows.length;j++){
    const [y,r,d,z=0,x=0]=rows[j];
    for(let i=0;i<N;i++){
     const t=tau*i/N,k=N*j+i,next=N*j+(i+1)%N;
     a.push(x+r*fn(cos(t)),y,z+d*fn(sin(t)));
     if(j)ix.push(k-N,k,next-N,next-N,k,next)
    }
   }
   const end=N*(rows.length-1);
   for(let i=1;i<N-1;i++)ix.push(0,i,i+1,end,end+i+1,end+i);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(ix);g.computeVertexNormals();add(g,c)
  }
  function bake(){
   const g=new T.BufferGeometry();
   for(const [name,a]of [['position',pos],['normal',norm],['color',color]])
    g.setAttribute(name,new T.Float32BufferAttribute(a,3));
   g.setIndex(index);
   const m=new T.Mesh(g,kit);m.position.set(x,y,z);parent.add(m);return m
  }
  return {oval,cord,loft,bake}
 }
 const pelvis=new T.Group();model.add(pelvis);
 const b=batch(pelvis);
 b.oval(denim,0,-12,8,173,102,124);
 b.loft(jacket,[[-26,157,122],[8,184,131],[85,168,112],[168,155,109],[294,189,131],[376,205,117],[423,158,98],[448,75,76]],.84);
 b.loft(hem,[[-24,165,124],[-8,180,133],[4,182,133]],.84);
 b.loft(trim,[[344,203,127],[390,211,119],[417,182,106],[454,79,80]],.85);
 b.cord(hem,5,[0,0,-132],[0,167,-111],[0,298,-133],[0,376,-121],[0,428,-94]);
 b.oval(skin,0,474,0,65,94,60);
 // Folded hood and drawstrings.
 b.oval(trim,0,427,48,161,72,124,.27);
 b.oval(jacket,0,445,47,151,59,111,.27);
 b.loft(hem,[[411,85,83],[451,99,97],[478,89,89]]);
 for(const side of [-1,1]){
  const s=side;
  b.cord(sand,3,[s*42,443,-91],[s*47,367,-121],[s*40,327,-132]);
  b.oval(steel,s*40,325,-132,5,10,5);
  b.cord(navy,21,[s*135,45,79],[s*161,132,-63],[s*133,315,-113],[s*130,401,-79],[s*134,440,-18],[s*128,416,109]);
  b.cord(steel,8,[s*135,233,-109],[s*134,303,-123],[s*130,401,-92]);
 }
 // Canvas day pack with a cinch pocket, lash tabs, rain flap and flask.
 b.loft(leather,[[11,106,55,153],[34,147,83,154],[112,148,79,152],[359,143,78,148],[397,113,60,144]],.51);
 b.loft(copper,[[64,147,82,157],[87,153,85,152],[341,149,85,152],[382,133,77,151],[405,96,63,148]],.51);
 b.loft(orange,[[244,122,83,167],[259,148,88,163],[337,153,91,157],[372,146,88,154],[403,114,78,144],[414,86,62,139]],.52);
 b.loft(0xb84925,[[46,82,26,230],[63,112,37,230],[179,110,39,230],[205,86,28,228]],.42);
 b.cord(coal,5,[-99,155,267],[0,158,270],[99,155,267]);
 b.cord(sand,4,[71,154,274],[68,128,279]);
 for(const s of [-1,1]){
  b.cord(leather,12,[s*83,397,212],[s*83,351,243],[s*83,252,247],[s*83,217,236]);
  b.oval(0xeebb77,s*83,240,248,18,13,6);
  b.oval(coal,s*83,240,253,11,6,4);
 }
 b.oval(0xffdd87,0,313,246,40,40,8);
 b.oval(hem,0,313,250,34,34,8);
 b.cord(stone,5,[-22,303,257],[-6,325,260],[6,310,260],[13,319,260],[25,302,257]);
 b.loft(steel,[[64,31,31,160,-165],[214,38,38,160,-166],[224,23,23,160,-166]],1,12);
 b.oval(hem,-166,230,160,26,14,26);
 b.loft(trim,[[58,28,42,160,-153],[164,42,51,160,-158]],.8);
 const torso=b.bake();
 const h=batch(torso,0,495,-9);
 h.oval(skin,0,112,-14,94,122,101);
 h.oval(skin,0,74,-36,83,79,80);
 h.oval(hair,0,178,6,104,105,110);
 h.oval(hair,0,117,44,100,110,78);
 h.oval(skin,0,92,-108,14,21,19);
 for(const s of [-1,1]){
  h.oval(skin,94*s,92,-6,16,29,20);
  h.oval(hair,34*s,119,-110,7,10,5);
  h.cord(hair,4,[21*s,142,-111],[47*s,142,-99]);
  h.cord(0x6b382e,2,[0,58,-116],[19*s,61,-111]);
 }
 // A short crown of textured curls. Highest point is 960 + 495 + 295.
 for(let j=0;j<3;j++)for(let i=0;i<13;i++){
  const ang=(i+.48*j)*tau/13,r=[85,82,57][j];
  h.oval([0x2b1c1a,0x382320,0x301f1c][(j+i)%3],r*sin(ang),[149,203,244][j]+6*cos(ang*5),r*cos(ang)+7,31,35,31);
 }
 h.oval(0x331f1a,0,263,3,66,32,67);
 const head=h.bake();
 const joints=[];
 for(const s of [-1,1]){
  const u=batch(torso,s*202,380,0);
  u.loft(jacket,[[-313,55,58],[-218,64,65],[-105,69,72],[-30,75,81],[22,63,62],[44,27,26]]);
  u.oval(trim,0,-4,0,75,56,80);
  u.oval(jacket,0,-300,0,60,57,60);
  const arm=u.bake(),f=batch(arm,0,-300,0);
  f.loft(jacket,[[-259,42,46],[-210,50,54],[-96,61,64],[-39,55,61],[0,57,58]]);
  f.loft(hem,[[-275,43,42],[-237,49,50]]);
  f.oval(skin,0,-331,-6,34,81,45);
  f.oval(skin,-20*s,-320,-47,16,36,17,.29);
  const forearm=f.bake();
  const a=batch(pelvis,s*94,0,0);
  a.loft(denim,[[-443,62,65],[-345,73,74],[-154,89,96],[-55,91,108],[0,84,90]]);
  a.oval(denim,0,-444,0,65,66,65);
  a.loft(navy,[[-319,15,69,1,s*75],[-173,21,76,2,s*79]],.45);
  const thigh=a.bake();
  const l=batch(thigh,0,-444,0);
  l.loft(denim,[[-404,53,55],[-347,56,58],[-175,68,74,10],[-80,63,67],[0,62,63]]);
  l.loft(navy,[[-402,54,60],[-372,57,64]]);
  const shin=l.bake();
  const foot=batch(model,s*94,0,0);
  foot.loft(coal,[[-102,63,127,-48],[-96,69,140,-53],[-84,69,143,-55]],.54);
  foot.loft(sand,[[-84,69,143,-55],[-65,68,145,-57]],.6);
  foot.loft(leather,[[-65,68,145,-57],[-40,69,136,-53],[-26,63,107,-26],[19,60,79,0],[47,60,69,0]],.71);
  foot.loft(coal,[[29,63,78,2],[55,59,68,1]],.84);
  for(let j=0;j<3;j++)foot.cord(0xc9905a,4,[-37,j*13-30,-132+18*j],[37,j*13-30,-132+18*j]);
  foot.cord(copper,10,[0,31,75],[0,-59,88]);
  joints.push({s,arm,forearm,thigh,shin,foot:foot.bake()});
 }
 let prev,phase=0,effort=0;
 const clamp=x=>max(-1,min(x,1));
 function update(t,walk=0,air=0,turn=0,forward=0){
  const dt=prev===undefined?0:min(.125,max(0,t-prev));prev=t;
  effort+=(walk-effort)*(1-Math.exp(-16*dt));
  const a=effort,move=clamp(forward),spin=clamp(turn);
  phase=(phase+dt*(.8+.2*abs(move))*min(1,a*4))%1;
  const swing=cos(phase*tau),breath=sin(2*t)*.009;
  pelvis.position.set(20*sin(tau*phase)*a,960-a*(27+22*cos(tau*phase*2)),0);
  torso.rotation.set(-.056*move*a,.10*swing*a,-.028*a*sin(tau*phase)-spin*.025,'YXZ');
  head.rotation.set(.035*move+breath,-.07*swing*a-.22*spin,0);
  for(const {s,arm,forearm,thigh,shin,foot}of joints){
   const u=(phase+(s===1?.5:0))%1;
   const dur=.57,lift=u<dur?0:(u-dur)/(1-dur);
   const along=u<dur?u/dur:1-lift*lift*(3-2*lift);
   const amplitude=a*(305*move-s*92*spin*(1-abs(move)));
   const z=(along*2-1)*amplitude;
   const h=102+100*a*sin(PI*lift)**2;
   foot.position.set(s*94+pelvis.position.x,h,z);
   foot.rotation.x=-.27*sin(tau*lift)*sin(PI*lift)**2*move*a;
   // Solve the two-link chain from the planted ankle to the moving hip.
   const dy=pelvis.position.y-h,d=hypot(dy,z),theta=Math.atan2(-z,dy),A=444,B=427;
   const upper=theta+acos(clamp((A*A+d*d-B*B)/(2*A*d)));
   const lower=theta-acos(clamp((B*B+d*d-A*A)/(2*B*d)));
   thigh.rotation.x=upper;shin.rotation.x=lower-upper;
   arm.rotation.set(.063+s*.32*a*swing*move,0,s*(.096+.047*a),'ZXY');
   forearm.rotation.x=.19+.14*a-.10*s*a*swing*move;
  }
 }
 update(0);
 return {group,update,eyeView(on){torso.visible=!on}};
}
