// Coccinella septempunctata. Distances in millimetres, forward is -Z.
import * as T from './three.module.js';

const PI = Math.PI, {sin, cos, abs, max, exp, sqrt} = Math;
const front = -1.15, joint = -.705, tail = PI / 2, span = tail - front;

// The angular coordinates of each mark are adjusted for the local curvature.
// Paint one continuous atlas, including the shared spot on the elytral seam.
function cuticle() {
  const canvas = document.createElement('canvas');
  const W = canvas.width = 1024, H = canvas.height = 1024;
  const c = canvas.getContext('2d');
  let seed = 41;
  const rand = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296;
  const x = a => W * (.5 + a/PI), y = b => H * (b-front)/span;
  const red = c.createLinearGradient(0, 0, W, 0);
  for (const [u,color] of [[0,'#4e0d06'],[.017,'#b92e0a'],[.12,'#e1310d'],[.34,'#ef270a'],[.49,'#e9250a'],[.5,'#ae1c0c'],[.51,'#e9250a'],[.66,'#ef270a'],[.88,'#e1310d'],[.983,'#b92e0a'],[1,'#4e0d06']]) red.addColorStop(u,color);
  c.fillStyle=red;
  c.fillRect(0,0,W,H);
  const black = '#121117', ivory = '#fff1c5';
  c.fillStyle = black;
  c.fillRect(0,0,W,y(joint));
  function mark(a,b,ra,rb,color,tilt=0,clipped=false) {
    c.beginPath();
    for (let i=0;i<=100;i++) {
      const t=2*PI*i/100;
      const r=1+.021*sin(6*t+1)+.014*cos(9*t+2)+.023*(rand()-.5);
      const du=ra*r*cos(t), dv=rb*r*sin(t);
      c.lineTo(x(a+du+tilt*dv), y(clipped?Math.min(joint-.006,b+dv):b+dv));
    }
    c.closePath();
    c.fillStyle=color;
    c.fill();
  }
  mark(0,-.486,.284,.207,black);
  for(const side of [-1,1]) {
    mark(side*1.072,-.15,.215,.179,black);
    mark(side*.442,.112,.246,.187,black);
    mark(side*.735,.775,.283,.197,black);
    mark(side*.282,-.699,.168,.077,ivory,side*.42);
    mark(side*.9,-1.065,.402,.211,ivory,side*.73,true);
    mark(side*1.206,-1.056,.302,.143,ivory,side*.45,true);
  }
  const j=y(joint);
  c.fillStyle = '#321408';
  c.fillRect(0,j-1,W,3);
  c.fillStyle = '#ff875d80';
  c.fillRect(0,j+2,W,2);
  c.fillStyle = '#43110c';
  c.fillRect(W/2-1.4,j,2.8,H-j);
  c.fillStyle = '#ffb49165';
  c.fillRect(W/2-3,j,1.5,H-j);
  c.fillRect(W/2+1.5,j,1.5,H-j);
  // Sparse punctures in the chitin. A single texture also modulates the gloss.
  for (let k=0;k<6100;k++) {
    const px=rand()*W, py=rand()*H, r=.32+1.38*rand();
    c.fillStyle='rgba(35,8,5,.16)';
    c.beginPath(); c.arc(px,py,r,0,2*PI); c.fill();
    c.fillStyle='rgba(255,248,218,.1)';
    c.fillRect(px-r*.5,py+r,r,.71);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function shellGeometry() {
  const vertices=[], uv=[], indices=[];
  const nx=70, ny=62;
  // A flattened ventral half, a narrow crease between the wings and a rolled 
  // margin where the pronotum meets the wing cases.
  for (let j=0; j<=ny; j++) {
    const b=front+j*span/ny, k=cos(b);
    const collar=.07*exp(-(((b-joint)/.024)**2));
    const taper=1-.96*exp(-((j/.81)**2));
    for (let i=0;i<=nx;i++) {
      const u=i/nx, a=(u-.5)*PI;
      const edge=max(0,1-abs(cos(a))*18);
      const crease = b>joint ? .034*exp(-((a/.03)**2)) : 0;
      vertices.push(
        sin(a)*k*(2.35-collar)*taper,
        .54 + cos(a)*k*(2.08-collar-crease)*taper - .029*edge,
        .10+3.15*sin(b)
      );
      uv.push(u,1-j/ny);
      if(i && j) {
        const p=j*(nx+1)+i;
        indices.push(p-nx-2,p-1,p,p-nx-2,p,p-nx-1);
      }
    }
  }
  const shell=new T.BufferGeometry();
  shell.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  shell.setIndex(indices);
  shell.computeVertexNormals();
  return shell;
}

// A broken strip of sky reflected in the chitin. It moves with the eye and
// remains visible under the leaves even in the absence of an environment map.
function shiny(options) {
  const material = new T.MeshPhongMaterial({specular:0x626258, shininess:86, ...options});
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_fragment>', `
      #include <envmap_fragment>
      vec3 ladyView = normalize(vViewPosition);
      vec3 ladyR = inverseTransformDirection(reflect(-ladyView, normal), viewMatrix);
      float ladyEdge = 1. - clamp(dot(normal,ladyView),0.,1.);
      float ladySky = smoothstep(.06,.74,ladyR.y+.09*sin(15.*ladyR.x + 8.*ladyR.z));
      float ladySheen = smoothstep(.70,.999,dot(ladyR,normalize(vec3(.7,1.,-.4))));
      float ladyCut = .25+.75*smoothstep(-.55,.28,sin(8.*ladyR.x+1.7*ladyR.z)+.5*sin(16.*ladyR.z));
      outgoingLight += (.018 + .245*pow(ladyEdge,3.)) * ladySky * vec3(.73,.88,1.);
      outgoingLight += .128*ladySheen*ladyCut*vec3(1.,.916,.727);
    `);
  };
  return material;
}

export function makeLadybug() {
  const group = new T.Group(), body = new T.Group();
  group.name='Seven-spot ladybird';
  group.add(body);
  const shell = new T.Mesh(shellGeometry(),shiny({map:cuticle(),side:T.DoubleSide}));
  body.add(shell);
  const dark=0x16141a, coal=0x0c0a0c, umber=0x47251c, amber=0x9b5223;
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const mix=(p,q,t)=>p.clone().lerp(q,t);
  const parts = new T.InstancedMesh(new T.SphereGeometry(1,9,7),shiny({shininess:58}),144);
  const trunk = new T.InstancedMesh(new T.SphereGeometry(1,28,17),shiny({shininess:102}),14);
  body.add(parts,trunk);
  for(const mesh of [parts,trunk,shell]) mesh.castShadow=mesh.receiveShadow=true;
  parts.instanceMatrix.setUsage(T.DynamicDrawUsage);
  let count=0, big=0;
  const transform = new T.Object3D(), color = new T.Color(), axis=v(0,1,0);
  function part(mesh,idx,p,rx,ry,rz,col,direction) {
    transform.position.copy(p);
    if(direction) transform.quaternion.setFromUnitVectors(axis,direction);
    else transform.quaternion.identity();
    transform.scale.set(rx,ry,rz); transform.updateMatrix();
    mesh.setMatrixAt(idx,transform.matrix);
    if(col!==undefined) mesh.setColorAt(idx,color.setHex(col));
  }
  const oval = (p,x,y,z,col,d)=>part(trunk,big++,p,x,y,z,col,d);
  const bead = (p,r,col)=>part(parts,count++,p,r,r,r,col);
  function segment(p,q,r,col,ratio=1) {
    const d=q.clone().sub(p);
    part(parts,count++,mix(p,q,.5),r,d.length()*.519+r*.48,r*ratio,col,d.normalize());
  }
  // Underside, head, compound eyes, pale marks and mouth.
  oval(v(0,.55,.1),2.35,.255,3.15,coal);
  oval(v(0,.55,-2.15),1.15,.276,.63,dark);
  oval(v(0,.785,-2.735),.91,.524,.524,dark);
  oval(v(0,.579,-3.056),.548,.23,.23,coal);
  for (const s of [-1,1]) {
    oval(v(.745*s,.83,-2.915),.236,.255,.242,coal);
    oval(v(.443*s,1.027,-3.075),.146,.060,.178,0xfdf2ca,v(.39*s,.546,-.756).normalize());
    oval(v(.237*s,.472,-3.198),.132,.125,.158,umber);
    oval(v(.118*s,.431,-3.313),.072,.116,.068,coal,v(-.72*s,-.224,-.59).normalize());
  }
  trunk.count=big;
  const gait=[];
  for (const s of [-1,1]) for(let n=0;n<3;n++) {
    gait.push({
      s,n,
      hip:v(s*[.86,1.184,1.073][n],.39,[-1.685,-.549,.677][n]),
      knee:v(s*[1.623,2.351,2.206][n],[.591,.546,.514][n],[-2.602,.14,1.636][n]),
      foot:v(s*[1.765,2.70,2.62][n],.085,[-2.907,-.352,2.194][n]),
      toe:v(s*[.18,.42,.294][n],0,[-.407,-.12,.373][n]),
      phase:((n+(s>0?1:0))%2)*PI,
    });
  }
  // Large enough for the antennae at both extremes of their sweep.
  parts.boundingSphere = new T.Sphere(v(0,0,0),5.3);
  let initialized=false;
  const footWorld=v(0,0,0);
  function seat(point,surface,clearance) {
    // Re-sample after adjusting for the body's tilt on the curved leaf.
    for(let i=0;i<2;i++) {
      footWorld.copy(point).applyMatrix4(body.matrixWorld);
      const y=surface(footWorld.x,footWorld.z);
      if(y< -20)return;
      point.y+=(y+clearance-footWorld.y)/body.matrixWorld.elements[5];
    }
  }
  function update(time,walk=0,surface) {
    count=0;
    const stride=time*15;
    body.position.y=.004*sin(3*time) + walk*.021*sin(2*stride);
    body.rotation.z=.012*walk*sin(stride);
    if(surface)body.updateWorldMatrix(true,false);
    for(const {s,n,hip,knee,foot,toe,phase} of gait) {
      const t=stride+phase, swing=.365*walk*cos(t), lift=.228*walk*max(0,sin(t));
      const h=knee.clone().add(v(s*.039*sin(t)*walk,lift*.425,swing*.44));
      const f=foot.clone().add(v(0,lift-body.position.y-body.rotation.z*foot.x,swing));
      if(surface)seat(f,surface,.074+lift);
      const ankle=f.clone().add(v(0,-.034,0));
      const tip=ankle.clone().add(toe);
      if(surface)seat(tip,surface,.045+lift);
      bead(hip,.169,dark);
      segment(hip,h,.136,dark,.96);
      bead(h,.099,coal);
      segment(h,f,.085,dark,.94);
      bead(f,.072,umber);
      segment(ankle,mix(ankle,tip,.6),.067,dark);
      segment(mix(ankle,tip,.51),tip,.05,umber);
      for(const d of [-1,1]) segment(tip,tip.clone().add(v(.094*d,-.03,.095*(n-1))),.019,coal);
    }
    for(const s of [-1,1]) {
      const wave=sin(3.4*time+s*1.3)+.38*sin(6.1*time+2*s);
      let p=v(s*.496,.782,-3.127);
      bead(p,.068,coal);
      for (let k=0;k<10;k++) {
        const t=k/9;
        const q=p.clone().add(v(s*(.048+.057*t+.029*wave),.005+.044*sin(t*PI)+.034*wave,-.113+.052*t+.017*wave));
        const radius=k<2?.039:k<7?.028:[.046,.066,.06][k-7];
        segment(p,q,radius,k<2?umber:k<7?amber:dark);
        p=q;
      }
      const palp=v(.452*s,.44,-3.188);
      const mid=palp.clone().add(v(.093*s,-.063,-.144));
      segment(palp,mid,.052,umber);
      segment(mid,mid.clone().add(v(-.041*s,.028*sin(8*time+s),-.11)),.061,amber);
    }
    parts.count=count;
    parts.instanceMatrix.needsUpdate=true;
    if (!initialized) {
      parts.instanceColor.needsUpdate=true;
      initialized=true;
    }
  }
  update(0);
  return {group,update};
}
