import * as T from './three.module.js';

// All parts are sculpted in the same half-millimeter reference space as the fairyfly.
// Scale the returned root uniformly. +Y points up, -Z points forward.
const {sin, cos, PI, sqrt, max, min, pow} = Math, TAU=PI*2;
const v=(...xyz)=>new T.Vector3(...xyz), yAxis=v(0,1,0);
const pigment=hex=>new T.Color(hex);
function attach(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  g.position.set(x,y,z); parent.add(g);
  return g;
}
function batch() {
  const pos=[],norm=[],idx=[],rgb=[];
  function add(geo,tint){
    const p=geo.attributes.position, n=geo.attributes.normal, start=pos.length/3, c=new T.Color();
    for(let k=0;k<p.count;k++){
      const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
      pos.push(x,y,z);norm.push(n.getX(k),n.getY(k),n.getZ(k));
      c.set(typeof tint==='function'?tint(x,y,z,k):tint);
      rgb.push(c.r,c.g,c.b);
    }
    if(geo.index){for(const i of geo.index.array)idx.push(start+i)}
    else for(let i=0;i<p.count;i++)idx.push(start+i);
    geo.dispose();
  }
  function oval(x,y,z,rx,ry,rz,col,k=12){
    add(new T.SphereGeometry(1,k,Math.ceil(k*.66)).scale(rx,ry,rz).translate(x,y,z),col);
  }
  function rod(a,b,r,R,col){
    const d=b.clone().sub(a);
    const m=new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(yAxis,d.clone().normalize()),v(1,d.length(),1));
    add(new T.CylinderGeometry(R,r,1,7).applyMatrix4(m),col);
  }
  function mount(parent,mat){
    const g=new T.BufferGeometry();
    for(const [k,data] of [['position',pos],['normal',norm],['color',rgb]])
      g.setAttribute(k,new T.Float32BufferAttribute(data,3));
    g.setIndex(idx);
    const mesh=new T.Mesh(g,mat);
    parent.add(mesh);
    return mesh;
  }
  return {add,oval,rod,mount};
}
function polished(){
  const m=new T.MeshPhongMaterial({vertexColors:true,shininess:72,specular:0x758f97});
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 viewDirShell=normalize(vViewPosition);
      vec3 atShell=reflect(-viewDirShell,normal);
      float edgeShell=pow(1.-clamp(dot(viewDirShell,normal),0.,1.),2.8);
      float streakShell=pow(max(0.,dot(atShell,normalize(vec3(-.54,.72,.38)))),14.);
      float sunShell=pow(max(0.,dot(atShell,normalize(vec3(.53,.81,-.38)))),19.);
      outgoingLight+=vec3(.18,.40,.46)*edgeShell*(.74+.26*normal.y)
         +vec3(.27,.32,.33)*streakShell+vec3(.39,.25,.1)*sunShell+.15*diffuseColor.rgb;
      #include <opaque_fragment>
    `);
  };
  return m;
}
export function makeCrawler(){
  const group=new T.Group(), body=attach(group,0,.135),head=attach(body,0,.006,-.195);
  const shell=polished(), core=batch(),face=batch(),feelers=[];
  const dark=0x131424, sapphire=0x12315d, honey=0xffc45a, amber=0xe88027, copper=0x84301b;
  // A low armored body with overlapping blue tergites and a thin gilt posterior lip.
  core.oval(0,-.018,.006,.093,.061,.187,dark,22);
  core.oval(0,-.002,-.115,.079,.07,.064,sapphire,24);
  core.oval(0,.004,-.121,.082,.071,.048,(x,y,z)=>z<-.15?amber:0x114674,24);
  const sections=[[-.093,.081],[-.042,.101],[.012,.111],[.063,.113],[.112,.106],[.156,.093],[.195,.074],[.223,.051],[.243,.029],[.25,.0001]];
  const cold=pigment(0x06233d), blue=pigment(0x1c79bd), mint=pigment(0x35c8be);
  for(let j=0;j<sections.length-1;j++){
    const [z0,r0]=sections[j], [z1,r1]=sections[j+1], b=(j<7?.007:.003);
    const profile=[[r0*.94,z0-b],[r0*.986,z0],[(r0*.63+r1*.37)*1.045,z0*.68+z1*.32],[r0*.15+r1*.85,z0*.16+z1*.84],[r1,z1],[r1*.96,z1+.00005]];
    const ring=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),38);
    ring.rotateX(PI/2).scale(1,.81,1);
    core.add(ring,(x,y,z,i)=>{
      const band=i%6, u=Math.abs(x)/(r0+.001);
      if(band===5||band===0)return dark;
      if(band===4)return j%3===0||u>.55?honey:0x158e9a;
      if(band===3&&j<7&&u>.5&&u<.73)return amber;
      const t=max(0,min(1,y/(r0*.72)+.17));
      return cold.clone().lerp(blue,t*.98).lerp(mint,pow(t,1.3)*(.45+.35*cos(u*11+j*.42))).multiplyScalar(.76+.22*cos(u*35));
    });
    if(j<7) for(const side of [-1,1]){
      const rr=.5*(r0+r1);
      core.oval(side*rr*.902,.385*rr,z0+(z1-z0)*.51,.0051,.0053,.0095,j%2?honey:amber,8);
    }
  }
  face.oval(0,0,0,.069,.056,.055,(x,y,z)=>y<-.02?copper:0x102c42,22);
  face.oval(0,.017,-.018,.046,.043,.035,0x1d616a,17);
  for(const side of [-1,1]){
    core.oval(.071*side,-.015,-.075,.022,.023,.045,amber);
    core.oval(.077*side,-.022,-.024,.028,.022,.026,copper);
    face.oval(.055*side,.008,-.006,.025,.035,.041,(x,y,z,i)=>i%6?0x111321:0x312536,18);
    face.oval(.061*side,.039,.005,.0045,.0045,.0045,0xffffcf,7);
    face.oval(.026*side,-.026,-.039,.016,.012,.015,amber);
    const base=attach(head,.046*side,.011,-.033), antenna=batch();
    let a=v();
    for(let j=1;j<=12;j++){
      const f=j/12, q=v(side*(.157*f-.006*sin(PI*f)),.112*sin(2.15*f),-.123*f+.008*sin(7*f));
      const r=.0049-.0029*f+.003*pow(f,7);
      antenna.rod(a,q,r,r*.72,j<4?copper:dark);
      antenna.oval(q.x,q.y,q.z,r*1.05,r*1.07,r*1.1,j===12?honey:j%3===0?amber:0x463024,7);
      a=q;
    }
    antenna.mount(base,shell);feelers.push([base,side]);
  }
  core.mount(body,shell);face.mount(head,shell);

  const cuticle=new T.MeshPhongMaterial({shininess:35,specular:0xb26627});
  const rods=new T.InstancedMesh(new T.CylinderGeometry(.68,1,1,9),cuticle,30);
  const nodes=new T.InstancedMesh(new T.SphereGeometry(1,9,6),cuticle,24);
  for(const mesh of [rods,nodes]){
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;group.add(mesh);
  }
  const legs=[];
  for(let j=0;j<3;j++)for(const s of [-1,1]){
    const i=legs.length;
    legs.push({i,j,s,hip:v(s*[.048,.069,.077][j],-.035,-.129+j*.077),
      ankle:v(s*[.158,.20,.181][j],.012,[-.197,-.041,.156][j]),pole:v(s*.47,1,(j-1)*.37)});
    [copper,amber,0xec8e25,copper,dark].forEach((color,k)=>rods.setColorAt(i*5+k,pigment(color)));
    [0xa04520,honey,amber,0x372127].forEach((color,k)=>nodes.setColorAt(i*4+k,pigment(color)));
  }
  const q=new T.Quaternion(),m=new T.Matrix4(),d=v(),scale=v(),mid=v(),a=v(),b=v(),c=v(),knee=v(),toe=v(),paw=v(),axis=v(),pole=v();
  function link(i,r,u,w){
    d.subVectors(w,u);scale.set(r,d.length(),r);
    q.setFromUnitVectors(yAxis,d.normalize());
    rods.setMatrixAt(i,m.compose(mid.lerpVectors(u,w,.5),q,scale));
  }
  function joint(i,r,p){nodes.setMatrixAt(i,m.makeScale(r,r,r).setPosition(p))}
  let phase=0,last;
  function update(t,walk=0,air=0,turn=0,forward=1){
    phase+=min(.09,max(0,t-(last??t)))*walk*25;last=t;
    body.position.y=.135+.002*sin(2.51*t)+.004*walk*sin(phase*2);
    body.rotation.z=.027*walk*sin(phase);
    head.rotation.y=-.27*turn+(.08*sin(3*t+.6)+.06*sin(phase)*walk)*(1-Math.abs(turn));
    head.rotation.x=.045*sin(4*t);
    for(const [ant,s] of feelers){
      ant.rotation.x=.18*cos(4.12*t+s*.8);
      ant.rotation.y=s*(.22*sin(3.53*t+s*.4)+.13*sin(7.26*t));
    }
    for(const seg of legs){
      const {i,j,s}=seg,theta=phase+PI*((s<0?1:0)+j);
      a.copy(seg.hip).add(body.position);b.copy(seg.ankle);
      b.y+=.043*max(0,sin(theta))*walk;
      // Opposite strokes on the two sides let the feet pivot in place.
      b.z+=.047*cos(theta)*walk*Math.tanh((forward-turn*s*.44)*5);
      c.copy(a);c.x+=s*.026;c.y+=.011;
      // Inverse kinematics keeps the planted tarsi on the substrate.
      axis.subVectors(b,c);
      const L=axis.length(),femur=j===2?.132:.112,tibia=j===2?.147:.132;
      axis.normalize();
      const x=(L*L+femur*femur-tibia*tibia)/(2*L);
      pole.copy(seg.pole).addScaledVector(axis,-seg.pole.dot(axis)).normalize();
      knee.copy(c).addScaledVector(axis,x).addScaledVector(pole,sqrt(max(0,femur*femur-x*x)));
      toe.copy(b);toe.x+=s*.025;toe.z+=(j-1)*.024;toe.y-=.006;
      paw.copy(toe);paw.x+=s*.011;paw.z+=(j-1)*.014;paw.y-=.003;
      link(i*5,.019,a,c);link(i*5+1,.018,c,knee);link(i*5+2,.0125,knee,b);
      link(i*5+3,.008,b,toe);link(i*5+4,.004,toe,paw);
      joint(i*4,.018,c);joint(i*4+1,.014,knee);joint(i*4+2,.009,b);joint(i*4+3,.006,toe);
    }
    rods.instanceMatrix.needsUpdate=nodes.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return {group,update};
}

// A stylized cutaway. The membrane and the internal structures occupy 3D space.
function film(parent,r,clock,base,rim,opacity,order,back=false){
  const material=new T.ShaderMaterial({
    uniforms:{clock,base:{value:pigment(base)},rim:{value:pigment(rim)},density:{value:opacity}},
    transparent:true,depthWrite:order===6,side:back?T.BackSide:T.FrontSide,
    vertexShader:`
#include <logdepthbuf_pars_vertex>

      varying vec3 nrm,eye,localDir;
      void main(){
        localDir=normal;
        nrm=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;

 vFragDepth=1.0+gl_Position.w;vIsPerspective=1.0;
}`,
    fragmentShader:`
#include <logdepthbuf_pars_fragment>

      uniform vec3 base,rim;
      uniform float clock,density;
      varying vec3 nrm,eye,localDir;
      void main(){
#include <logdepthbuf_fragment>

        vec3 n=normalize(nrm), V=normalize(eye), q=normalize(localDir);
        float NV=clamp(abs(dot(n,V)),0.,1.);
        float edge=pow(1.-NV,2.15);
        float bandDist=(NV-.31)*14.;
        float rimBand=exp(-bandDist*bandDist);
        vec3 bounced=reflect(-V,n);
        float sky=pow(max(0.,dot(bounced,normalize(vec3(-.42,.82,.56)))),28.);
        float glint=pow(max(0.,dot(bounced,normalize(vec3(.40,.58,-.55)))),67.);
        float w=.48*sin(q.z*14.+sin(q.x*12.)+clock*.83)
               +.28*sin(19.*q.y+8.*q.x+clock*.31)
               +.24*sin(41.*q.x+sin(26.*q.z)+clock);
        float fleck=pow(max(0.,sin(67.*q.x+9.*q.z+clock*.4)*sin(65.*q.y+16.*q.z)),9.);
        vec3 color=mix(base,rim,.22+.68*edge+.11*w+.25*rimBand);
        color+=(vec3(.68,1.,1.)*sky+vec3(1.,.90,.64)*glint)*.96+rim*(.18*fleck+.11*rimBand);
        float alpha=clamp(density+edge*.7+.048*w+.52*sky+.54*glint+.11*fleck+.21*rimBand,.05,.98);
        gl_FragColor=vec4(color,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const o=new T.Mesh(new T.SphereGeometry(r,60,40),material);
  o.renderOrder=order;parent.add(o);return o;
}
export function makeCell(){
  const group=new T.Group(),center=attach(group,0,.25,0),outer=attach(center),
    fluid=attach(center),nucleus=attach(fluid,-.024,.014,.011),clock={value:0};
  film(outer,.25,clock,0x02455a,0x61eee0,.64,2,true);
  film(outer,.25,clock,0x016a87,0x9afff5,.20,6);
  film(nucleus,.093,clock,0x241267,0xd5aaff,.84,3,true);
  film(nucleus,.093,clock,0x5525ac,0xf1bafa,.36,5);
  nucleus.scale.set(1.1,.94,1.06);
  const specks=batch(),inside=batch(),organelles=batch();
  let seed=1929;
  const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const randomDir=()=>{const z=r()*2-1,a=TAU*r(),f=sqrt(1-z*z);return v(f*cos(a),f*sin(a),z)};
  const glass=new T.MeshPhongMaterial({vertexColors:true,shininess:47,specular:0xb4e9e7,emissive:0x020911});
  inside.oval(-.01,.001,.015,.045,.043,.042,(x,y,z,i)=>i%4===1?0xff9e65:0xffc675,22);
  for(let j=0;j<29;j++){
    const p=randomDir().multiplyScalar(.059+.024*r()),size=.0025+.006*r();
    inside.oval(p.x,p.y,p.z,size,size,size,j%3?0xcba1f7:0xffb6ee,6);
  }
  inside.mount(nucleus,glass);
  // Bent, grooved mitochondrial silhouettes surround the nucleus.
  for(let j=0;j<6;j++){
    const a=j*2.399963,h=(j-2.5)*.048;
    const reach=sqrt(.174*.174-h*h),origin=v(reach*cos(a),h,reach*sin(a));
    const tangent=v(-sin(a),0,cos(a)),radial=v(cos(a),0,sin(a));
    function pointAt(u) {
      return origin.clone().addScaledVector(tangent,u*.049)
        .addScaledVector(yAxis,sin(a)*u*.022+.008*cos(PI*u))
        .addScaledVector(radial,.016*(1.-u*u));
    }
    const path=new T.CatmullRomCurve3([-1,-.5,0,.5,1].map(pointAt));
    const geom=new T.TubeGeometry(path,24,.0165,10,false);
    organelles.add(geom,(x,y,z,i)=>i%44<10?0xed7057:0xffb965);
    for(const u of [-1,1]){
      const p=pointAt(u);
      organelles.oval(p.x,p.y,p.z,.0165,.0165,.0165,0xf19854,9);
    }
  }
  // Flattened, folded cisternae curving around one side of the nucleus.
  for(let j=0;j<5;j++){
    const pts=[];
    for(let i=0;i<=13;i++){
      const a=(i/13-.5)*1.57;
      pts.push(v(.119*cos(a)+.021,.067-.017*j+.006*sin(8*a+j*.55),.122*sin(a)));
    }
    const tube=new T.TubeGeometry(new T.CatmullRomCurve3(pts),27,.0075,7,false);
    organelles.add(tube,j%2?0xae9df0:0xd7acff);
  }
  organelles.mount(fluid,glass);
  for(let j=0;j<144;j++){
    const p=randomDir().multiplyScalar(.12+.107*r()),w=.002+.007*pow(r(),3);
    specks.oval(p.x,p.y,p.z,w,w,w,[0x78ebec,0xf1f9e9,0xffd598,0x68dbd6,0xaeb8ff][j%5],6);
  }
  const granules=specks.mount(center,glass);
  function update(t,walk=0,air=0,turn=0,forward=1,micro=false){
    clock.value=t;
    // The 1 µm comparison represents a bacterium, with no membrane-bound nucleus.
    fluid.visible=!micro;
    // Motion is confined to the membrane and cytoplasm. The outer diameter stays fixed.
    outer.rotation.set(.07*sin(1.3*t),.1*sin(.69*t),.12*sin(.78*t));
    fluid.rotation.x=.26+.22*sin(t*.51);
    fluid.rotation.y=.15*sin(t*.62)+walk*.1*sin(t*1.82);
    fluid.rotation.z=.19*sin(t*.45);
    nucleus.position.set(-.024+.005*cos(t),.014+.006*sin(1.4*t),.011-.004*cos(1.5*t));
    nucleus.rotation.y=.12*t;
    granules.rotation.set(.17*sin(t*.72),t*.097,.12*sin(t));
  }
  update(0);
  return {group,update};
}
