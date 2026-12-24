import * as T from './three.module.js';

// Local millimetres. The resting tarsi touch y=0, anterior is -Z.
const {sin, cos, PI, sqrt, pow} = Math;
const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const up = v(0,1,0);
function child(parent,x=0,y=0,z=0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x,y,z);
  return g;
}
const amber=0xe49b38, honey=0xffc664, cocoa=0x4a2419, chestnut=0x8b4218, black=0x21161c;
function matrix(a,b,r,m=new T.Matrix4()) {
  const dir=b.clone().sub(a);
  return m.compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(up,dir.clone().normalize()),v(r,dir.length(),r));
}
// Bake sculpted parts into one draw per rigid joint.
function sculpture() {
  const positions=[], normals=[], colors=[], triangles=[];
  function add(geo, color) {
    const {position:p,normal:n}=geo.attributes;
    const start=positions.length/3;
    positions.push(...p.array);
    normals.push(...n.array);
    const c=new T.Color();
    for(let i=0;i<p.count;i++){
      c.set(typeof color==='function'? color(p.getX(i),p.getY(i),p.getZ(i),i):color);
      colors.push(c.r,c.g,c.b);
    }
    for(const id of geo.index.array) triangles.push(start+id);
    geo.dispose();
  }
  return {
    add,
    oval(x,y,z,a,b,c,color,n=16){
      add(new T.SphereGeometry(1,n,Math.ceil(n*.65)).scale(a,b,c).translate(x,y,z),color);
    },
    stem(a,b,r,R,color){
      add(new T.CylinderGeometry(R/r,1,1,7).applyMatrix4(matrix(a,b,r)),color);
    },
    finish(parent,material,shadow=true){
      const g=new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(positions,3));
      g.setAttribute('normal', new T.Float32BufferAttribute(normals,3));
      g.setAttribute('color', new T.Float32BufferAttribute(colors,3));
      g.setIndex(triangles);
      const mesh = new T.Mesh(g,material);
      mesh.castShadow=shadow;
      parent.add(mesh);
      return mesh;
    }
  };
}

function wingSurface(front) {
  const L=front?.466:.338, width=front?.115:.057;
  // A narrow stalk broadens into a convex paddle with a twisted trailing edge.
  function pt(u,w) {
    const span=width*(.092*(1-u)+1.54*pow(u,.8)*pow(Math.max(0,1-u*u),.51));
    const camber=.009*sin(u*PI)*(1-w*w);
    return v(L*u,camber+.009*sin(u*4.1)+w*span*(u-.55)*.19,
      w*span*.5+width*(.11*sin(u*PI)-.1*u*u));
  }
  const N=54, M=10;
  const pos=[],uv=[],tri=[];
  for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
    const u=sin(i*PI/(2*N)), t=j/M;
    pos.push(...pt(u,2*t-1).toArray()); uv.push(u,t);
    const a=i*(M+1)+j;
    if(i*j) tri.push(a-M-2,a-M-1,a,a-M-2,a,a-1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
  geo.setIndex(tri);geo.computeVertexNormals();
  // Model optical interference as a function of local thickness and view.
  const membrane = new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    vertexShader:`
#include <logdepthbuf_pars_vertex>

      varying vec2 tex;
      varying vec3 n, eye;
      void main(){
        tex=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;

 vFragDepth=1.0+gl_Position.w;vIsPerspective=1.0;
}`,
    fragmentShader:`
#include <logdepthbuf_pars_fragment>

      varying vec2 tex;
      varying vec3 n, eye;
      void main(){
#include <logdepthbuf_fragment>

        float a=tex.x, b=tex.y, angle=abs(dot(normalize(n),normalize(eye)));
        float thickness=6.5*a+4.2*b+1.3*sin(8.*a+2.1*b)+10.*angle;
        vec3 spectrum=.5+.5*cos(thickness+vec3(.1,4.4,2.35));
        vec3 film=vec3(.28,.41,.47)+vec3(.69,.64,.59)*spectrum;
        float margin=min(min(b,1.-b),3.*(1.-a));
        float edge=1.-smoothstep(.0,.048,margin);
        float ray=pow(.5+.5*cos(71.*b+5.*sin(8.*a+3.*b)),8.);
        float beam=pow(.5+.5*cos(23.*a+5.*b-15.*angle),8.);
        float vein=1.-smoothstep(.006,.021,abs(b-.24-.16*a-.045*sin(9.*a)));
        float gossamer=1.-smoothstep(.0,.016,abs(b-.61-.22*a));
        film=mix(film,vec3(.26,.17,.08),.65*vein+.22*gossamer);
        film+=vec3(1.,.88,.54)*(1.3*edge+.28*ray+.52*beam);
        gl_FragColor=vec4(film,clamp(.42+.22*(1.-angle)+.4*edge+.12*beam+.08*ray+.19*vein,0.,.93));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const frame=sculpture();
  for(const sign of [-1,1]){
    const count=32;
    for(let i=0;i<count;i++){
      const u=sin(i*PI/(2*count)), next=sin((i+1)*PI/(2*count));
      const r=sign<0?.00105+.0028*(1.-u)**2:.00085;
      frame.stem(pt(u,sign),pt(next,sign),r,r,u<.31?chestnut:sign>0?0xefcc82:0xb97438);
    }
  }
  const hairs=[], fade=[];
  const hairCount=front?138:103;
  for(let i=0;i<=hairCount;i++) {
    const f=i/hairCount, dir=Math.sign(f-.5)||1;
    const u=.22+.78*sin(f*PI);
    const p=pt(u,dir);
    const length=(front?.049:.04)*(.4+.6*u)*(dir<0?.73:1)*(.9+.1*cos(i*13));
    const vector=v(.48+.52*pow(sin(f*PI),21),-.09+.16*sin(i*22),-cos(f*PI)*1.6).normalize();
    const q=p.clone().addScaledVector(vector,length);
    hairs.push(...p.toArray(),...q.toArray());
    fade.push(1.1,.78,.39,.83,1.4,1.3,1.07,.08);
  }
  const bristles=new T.BufferGeometry();
  bristles.setAttribute('position',new T.Float32BufferAttribute(hairs,3));
  bristles.setAttribute('color',new T.Float32BufferAttribute(fade,4));
  const fuzzMat=new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});
  const template=new T.Group();
  frame.finish(template,new T.MeshPhongMaterial({vertexColors:true,shininess:60}),false);
  const sheet=new T.Mesh(geo,membrane);
  const fringe=new T.LineSegments(bristles,fuzzMat);
  template.add(sheet,fringe);
  return template;
}

export function makeFairy() {
  const group=new T.Group();
  const shell=new T.MeshPhongMaterial({vertexColors:true,shininess:50,specular:0x73665b});
  // Simulated sky reflection gives dark cuticle a readable rim in the shade.
  shell.onBeforeCompile=(s)=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ev=normalize(vViewPosition);
      float grazing=pow(1.-clamp(dot(ev,normal),0.,1.),3.);
      float glow=pow(max(0.,dot(reflect(-ev,normal),normalize(vec3(-.42,.89,.23)))),12.);
      outgoingLight+=vec3(.71,.47,.19)*grazing*(.57+.43*normal.y)
                    +vec3(.14,.18,.22)*glow+.1*diffuseColor.rgb;
      #include <opaque_fragment>
    `);
  };
  const body=child(group,0,.119,0);
  const head=child(body,0,.015,-.195);
  const tail=child(body,0,0,.028);
  const thorax=sculpture(), face=sculpture(), abdomen=sculpture();
  // Thorax, golden pronotum and divided dorsal plates.
  thorax.oval(0,-.004,-.067,.059,.056,.085,(x,y,z)=>z<-.111?chestnut:0x342021,24);
  thorax.oval(0,.007,-.122,.051,.05,.027,amber);
  thorax.oval(0,.018,-.069,.055,.049,.061,(x,y,z)=>z>-.031?0x6e3016:0x321c1b,24);
  thorax.oval(0,.039,-.022,.04,.021,.029,0xbd6322);
  thorax.stem(v(0,0,-.015),v(0,.001,.051),.019,.013,cocoa);
  thorax.oval(0,0,.018,.021,.02,.012,amber);
  face.oval(0,0,0,.068,.054,.055,(x,y,z)=>y<-.02?0x9b4314:0x412016,24);
  face.oval(0,.031,-.006,.047,.025,.038,0x5d2c19);
  const foreWing=wingSurface(true), hindWing=wingSurface(false);
  const wings=[], feelers=[];
  for(const side of [-1,1]){
    const s=side;
    thorax.oval(.051*s,.022,-.074,.017,.023,.034,amber);
    thorax.oval(.047*s,.029,-.039,.014,.02,.02,0x8f471c);
    thorax.oval(.023*s,.046,-.08,.019,.016,.04,0x4c241a);
    face.oval(.048*s,.004,-.002,.031,.047,.042,(x,y,z,i)=>i%5?0x120f19:0x39212a,22);
    face.oval(.044*s,.036,.023,.005,.005,.005,0xffeac0,8);
    face.oval(.014*s,.052,.005,.007,.006,.006,black,8);
    face.oval(.011*s,-.025,-.044,.011,.014,.01,cocoa,8);
    const base=child(head,.023*s,.014,-.043);
    const antenna=sculpture();
    let prev=v();
    for(let j=1;j<=10;j++){
      const u=j/10;
      const end=v(s*(.12*u-.016*sin(u*PI)),.081*sin(u*2.23)+.019*u,-.139*u);
      const r=j===1?.0047:.0028;
      antenna.stem(prev,end,r,r*.77,j===1?chestnut:black);
      antenna.oval(end.x,end.y,end.z,.0038,.0039,.0037,j<4?amber:cocoa,6);
      prev=end;
    }
    const club=prev.clone().add(v(.024*s,-.006,-.022));
    antenna.stem(prev,club,.005,.007,0x542116);
    antenna.oval(club.x,club.y,club.z,.007,.007,.008,honey,8);
    antenna.finish(base,shell,false);
    feelers.push({base,s});
    const mirror=child(body);
    mirror.scale.x=s;
    const fore=foreWing.clone(), hind=hindWing.clone();
    mirror.add(fore,hind);
    fore.position.set(.042,.042,-.073);
    hind.position.set(.044,.033,-.045);
    wings.push({fore,hind,s});
  }
  thorax.finish(body,shell);
  face.finish(head,shell);
  // Each abdominal tergite arches slightly over the next.
  const contour=[[.008,.012],[.024,.035],[.06,.054],[.097,.057],[.131,.052],[.165,.041],[.193,.025],[.215,.007],[.222,.0001]];
  for(let j=1;j<contour.length;j++){
    let [z0,r0]=contour[j-1], [z1,r1]=contour[j];
    const dark=[0,0x9d4813,0xc96517,0x522313,0x391719,0x3d1b1b,0x331a19,0x24161a,0x1d1111][j];
    const ridge=new T.LatheGeometry([new T.Vector2(r0,z0),new T.Vector2((r0*.66+r1*.34)*1.08,z0*.66+z1*.34),new T.Vector2((r0*.25+r1*.75)*1.05,z0*.25+z1*.75),new T.Vector2(r1*1.04,z1),new T.Vector2(r1*.96,z1+.001)],28);
    // Filled below with matching smooth, overlapping segment profiles.
    ridge.rotateX(PI/2);
    abdomen.add(ridge,(x,y,z,i)=> i%5>=3&&j<7?(j===2||j===4?amber:0x9b491a):dark);
  }
  abdomen.finish(tail,shell);

  // Legs alternate in two tripods. Solve the femur/tibia hinge for each foot.
  const legMat=new T.MeshPhongMaterial({shininess:24,specular:0x77411d});
  const links=new T.InstancedMesh(new T.CylinderGeometry(.58,1,1,8),legMat,24);
  const joints=new T.InstancedMesh(new T.SphereGeometry(1,8,6),legMat,18);
  for(const mesh of [links,joints]){
    mesh.frustumCulled=false; mesh.castShadow=true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
  }
  const legs=[];
  for(let j=0;j<3;j++)for(const s of [-1,1]){
    const k=legs.length;
    legs.push({j,s,k,hip:v(.036*s,-.026,-.112+j*.052),
      out:v(s*.45,1,(j-1)*.11),stride:v(s*[.114,.166,.148][j],.007,[-.229,-.039,.188][j])});
    [0x55241a,0xbd6218,0x672718,0x281414].forEach((c,i)=>links.setColorAt(k*4+i,new T.Color(c)));
    [amber,chestnut,cocoa].forEach((c,i)=>joints.setColorAt(k*3+i,new T.Color(c)));
  }
  const mat=new T.Matrix4(), quat=new T.Quaternion(), dir=v(), middle=v(),size=v();
  const a=v(), b=v(), knee=v(), axis=v(), pole=v(), tip=v(), claw=v();
  function bone(i,p,q,r){
    dir.subVectors(q,p);
    size.set(r,dir.length(),r);
    quat.setFromUnitVectors(up,dir.normalize());
    links.setMatrixAt(i,mat.compose(middle.lerpVectors(p,q,.5),quat,size));
  }
  function joint(i,p,r){
    joints.setMatrixAt(i,mat.makeScale(r,r,r).setPosition(p));
  }
  let last=null,phase=0,wingPhase=0;
  function update(t,walk=0,fly=0,turn=0,forward=1){
    const elapsed=Math.max(0,t-(last??t));
    phase+=Math.min(.08,elapsed)*walk*33;
    // Limit the phase per frame so a slow display can't repeatedly sample
    // the same point in the stroke. Forward speed doesn't drive the wings.
    if(fly)wingPhase=(wingPhase+Math.min(1.35,79*elapsed))%(2*PI);
    last=t;
    const air=fly,step=walk*(1-air);
    body.position.y=.119+.002*sin(3*t)+.004*cos(2*phase)*step+.004*sin(6*t)*air;
    tail.rotation.x=-.068+.054*sin(t*2.7)+.15*air;
    head.rotation.y=-.24*turn+(.092*sin(2.8*t)+.044*sin(7.4*t))*(1-Math.abs(turn));
    head.rotation.x=.055*cos(4*t);
    for(const {base,s} of feelers){
      base.rotation.y=s*(.15*sin(4.8*t+s)+.095*cos(9*t+s));
      base.rotation.x=.14*sin(5*t+s)+.07*sin(13*t+s);
    }
    const beat=sin(wingPhase)*air, flutter=(.035*sin(3.4*t)+.075*pow(.5+.5*cos(2.3*t),18)*sin(28*t))*(1-air);
    for(const {fore,hind,s} of wings){
      fore.rotation.set(.61+.12*beat,-.44+.26*air,.375+flutter+.018*sin(t*3+s)+.79*beat-.18*air,'YZX');
      hind.rotation.set(.72+.17*beat,-.88+.27*air,.171+flutter+.76*beat-.13*air,'YZX');
    }
    for(const {j,s,k,hip,out,stride} of legs){
      const gait=phase+((s<0?1:0)+j)*PI;
      const lift=Math.max(0,sin(gait))*step;
      a.copy(hip).add(body.position);
      b.copy(stride);
      b.z+=.036*cos(gait)*step*Math.tanh((forward-turn*s*.4)*5)+(.084-.016*j)*air;
      b.y+=.031*lift+.034*air;
      b.x*=1-.38*air;
      axis.subVectors(b,a);
      const d=axis.length(), fem=[.096,.101,.145][j], tib=[.121,.135,.174][j];
      axis.normalize();
      const f=(d*d+fem*fem-tib*tib)/(2*d);
      pole.copy(out).addScaledVector(axis,-axis.dot(out)).normalize();
      knee.copy(a).addScaledVector(axis,f).addScaledVector(pole,sqrt(Math.max(0,fem*fem-f*f)));
      tip.copy(b);
      tip.x+=s*.022; tip.z+=.025*(j-1)+.018*air;
      tip.y-=.003+.009*air;
      claw.copy(tip); claw.x+=s*.009; claw.z+=.012*(j-1); claw.y-=.002;
      bone(4*k,a,knee,.009);
      bone(4*k+1,knee,b,.0069);
      bone(4*k+2,b,tip,.0048);
      bone(4*k+3,tip,claw,.0035);
      joint(3*k,a,.01);joint(3*k+1,knee,.0072);joint(3*k+2,b,.0047);
    }
    links.instanceMatrix.needsUpdate=joints.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return {group,update};
}
