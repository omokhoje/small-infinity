// Garden crossover. Coordinates are in millimetres, with the nose toward -X.
import * as T from './three.module.js';

const {PI,abs,min,max,cos,sin,sqrt}=Math, tau=2*PI;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const tint=(c,f=1)=>new T.Color(c).multiplyScalar(f);
const mix=(a,b,t)=>a+(b-a)*t;
const curve=(pts,x)=>{
  for(let i=1;i<pts.length;i++){
    const [x1,y1]=pts[i];
    if(x<=x1){
      const [x0,y0]=pts[i-1],t=max(0,(x-x0)/(x1-x0));
      return mix(y0,y1,t)
    }
  }
  return pts.at(-1)[1]
};
// Each finish is one mesh, including all repeated hardware.
class Parts{
  p=[];col=[];idx=[];
  add(g,color){
    const n=this.p.length/3,pos=g.attributes.position;
    this.p.push(...pos.array);
    const c=tint(color);
    for(let i=0;i<pos.count;i++)this.col.push(c.r,c.g,c.b);
    if(g.index)for(const k of g.index.array)this.idx.push(n+k);
    else for(let i=0;i<pos.count;i++)this.idx.push(n+i);
  }
  grid(nx,ny,at,color){
    const c=typeof color==='function'?null:tint(color);
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      let u=i/nx,v=j/ny,k=this.p.length/3,p=at(u,v,i,j);
      this.p.push(p.x,p.y,p.z);
      const col=c||color(u,v,i,j,p);
      this.col.push(col.r,col.g,col.b);
      if(i*j)this.idx.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1);
    }
  }
  box(x,y,z,w,h,d,color,angle=0){
    this.add(new T.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z),color)
  }
  egg(x,y,z,w,h,d,color,angle=0){
    this.add(new T.SphereGeometry(1,20,10).scale(w,h,d).rotateZ(angle).translate(x,y,z),color)
  }
  strip(points,r,color,n=5){
    this.add(new T.TubeGeometry(new T.CatmullRomCurve3(points),max(4,points.length),r,n,false),color)
  }
  finish(group,name,specular,shininess){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));
    g.setIndex(this.idx);g.computeVertexNormals();
    const m=new T.Mesh(g,new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,specular,shininess}));
    m.name=name;group.add(m);return m;
  }
}
function sample(n,fun){return Array.from({length:n+1},(_,i)=>fun(i/n))}
export function makeCar(){
  const group=new T.Group(),paint=new Parts(),metal=new Parts(),rubber=new Parts(),glass=new Parts(),headlamps=new Parts(),taillamps=new Parts();
  group.name='Persimmon crossover';
  const red=0xd84121,shadow=0x831b10,ink=0x0c1219,chrome=0xc3cbcc;
  const halfWidth=x=>curve([[-2225,575],[-2207,672],[-2164,742],[-2090,803],[-1900,860],[-1690,892],[-1360,905],[-980,893],[-650,882],[320,877],[900,893],[1320,905],[1710,900],[2000,861],[2120,821],[2190,750],[2225,648]],x);
  const belt=x=>curve([[-2225,784],[-2140,808],[-1810,872],[-1250,927],[-950,953],[-490,975],[480,992],[1380,1015],[1790,1044],[2225,1055]],x);
  const archX=x=>abs(x)-1360;
  const bottom=x=>{
    const d=abs(archX(x));
    return d<366?340+sqrt(366**2-d*d):d<407?mix(340,180,(d-366)/41):180;
  };
  const flare=(x,y)=>curve([[180,-85],[221,-28],[286,-4],[330,0],[480,-15],[615,-13],[765,-4],[840,0],[1010,-38],[1060,-54]],y);
  function side(x,y,s,gap=0){
    return V(x,y,s*(halfWidth(x)+flare(x,y)+gap))
  }
  const top=x=>curve([[-2225,811],[-2200,836],[-2100,865],[-1820,920],[-1320,966],[-1040,996],[-950,1017],[-485,1336],[-325,1426],[-205,1465],[20,1485],[455,1496],[1040,1486],[1380,1466],[1490,1445],[1620,1394],[2095,1107],[2225,1089]],x);
  const eave=x=>curve([[-2225,470],[-2090,685],[-1850,755],[-1040,795],[-920,774],[-320,657],[-110,642],[1220,632],[1510,646],[1890,714],[2110,748],[2225,548]],x);
  // Roof, hood and rear hatch share a shallow crown.
  const roof=(x,w,gap=0)=>V(x,top(x)-22*w*w+gap,eave(x)*w);
  const shoulder=(x,t,s,gap=0)=>{
    const p=side(x,belt(x),s),q=roof(x,s);
    return p.lerp(q,t).add(V(0,12*sin(PI*t),s*(23*sin(PI*t)+gap)))
  };
  // Pair each edge of the glazing with a flared gasket that ends inside
  // the body. The perimeter shares the pane's exact sample positions.
  function pane(nx,ny,at,color,foot){
    glass.grid(nx,ny,at,color);
    for(const e of [0,1]){
      rubber.grid(nx,1,(t,v)=>v?foot(t,e):at(t,e),ink);
      rubber.grid(ny,1,(t,v)=>v?foot(e,t):at(e,t),ink);
    }
  }
  const xs=[-2225,-2207,-2164,-2090,-1900,-1800,-1767];
  for(let i=0;i<=24;i++)xs.push(-1360-366*cos(i*PI/24));
  xs.push(-953,-780,-490,-120,260,630,800,953);
  for(let i=0;i<=24;i++)xs.push(1360-366*cos(i*PI/24));
  xs.push(1767,1900,2000,2120,2190,2225);
  const upperX=[-2225,-2207,-2164,-2100,-1900,-1820,-1640,-1360,-1200,-1040,-950,-900,-750,-600,-485,-325,-205,-110,20,455,815,1040,1220,1380,1490,1620,1750,1890,1980,2095,2120,2190,2225];
  // Reuse the same stations across the body so adjoining panels share edges.
  const shellX=[...new Set([...xs,...upperX])].sort((a,b)=>a-b);
  const lowerTint=t=>curve([[0,.37],[.13,.56],[.24,1.19],[.31,.85],[.51,.68],[.72,.83],[.83,1.12],[.93,1.25],[1,.83]],t);
  for(let s of [-1,1]){
    paint.grid(shellX.length-1,11,(u,v,i)=>side(shellX[i],mix(bottom(shellX[i]),belt(shellX[i]),v),s),(u,v,i,j,p)=>tint(red,lowerTint((p.y-180)/(belt(p.x)-180))));
    paint.grid(shellX.length-1,5,(u,v,i)=>shoulder(shellX[i],v,s),(u,v)=>tint(red,.91+.35*v));
    // Dark sill skirts, with a thin metallic upper trim strip.
    for(let [a,b] of [[-2225,-1767],[-953,953],[1767,2225]]){
      rubber.grid(18,4,(u,v)=>side(mix(a,b,u),180+80*v,s,6),ink);
      metal.strip(sample(18,u=>side(mix(a+11,b-11,u),267,s,6)),5,0x8b9aa2);
    }
    // Door cuts and recessed handles.
    for(let [xb,xt] of [[-821,-900],[310,272],[918,1348]]){
      const line=sample(19,t=>{
        const x=mix(xb,xt,t)+(xb>500?46:13)*sin(t*PI);
        return side(x,mix(265,belt(x),t),s,2.9)
      });
      rubber.strip(line,4.9,0x441309);
    }
    for(let x of [84,1100]){
      const y=belt(x)-92,z=side(x,y,s).z;
      rubber.egg(x,y,z,103,21,7,shadow);
      metal.egg(x,y+3,z+s*6,85,13,14,0xaebcb9);
    }
    paint.strip(sample(28,t=>side(-1840+3690*t,758+102*t,s,1)),4.2,0xf5653f);
    // Tinted side glass, black frames, A, B and C pillars.
    const w=(u,v,gap=9)=>{
      const lo=mix(-908,-218,v)+14*(1-v)**8;
      const hi=mix(1802,1419,v)-32*v**6;
      return shoulder(mix(lo,hi,u),.068+.819*v,s,gap);
    };
    const inset=(u,v)=>{
      const p=w(u,v,-18);
      p.y-=8;
      return p
    };
    pane(36,10,(u,v)=>w(u,v,7),(u,v)=>tint(0x345969,.24+.65*v+.29*Math.pow(v,7)+.2*cos(u*14+v*3)),
      (u,v)=>inset(1.008*u-.004,1.02*v-.01));
    for(let edge of [0,1]){
      rubber.strip(sample(30,u=>w(u,edge)),16,ink);
      metal.strip(sample(30,u=>w(u,edge,23)),4.7,chrome);
      rubber.strip(sample(12,v=>w(edge,v)),15,ink);
    }
    for(let [u0,u1,width] of [[.436,.35,.047],[.818,.873,.026]]){
      const pillar=(u,v)=>mix(u0,u1,v)+(u-.5)*width;
      pane(2,10,(u,v)=>w(pillar(u,v),v,18),0x080f18,
        (u,v)=>inset(pillar(u,v)+(u-.5)*.012,v));
    }
    // Outside mirror stalk and distinct two-piece shell.
    rubber.strip([V(-697,981,s*825),V(-650,1028,s*935),V(-635,1059,s*1000)],19,ink,8);
    rubber.egg(-632,1062,s*1008,96,49,112,ink);
    paint.egg(-635,1085,s*1008,96,44,112,red);
    glass.egg(-567,1071,s*1008,45,34,86,0x789395);
    metal.strip([V(-712,1067,s*942),V(-732,1068,s*1010),V(-705,1066,s*1084)],6,chrome);
  }
  paint.grid(shellX.length-1,14,(u,v,i)=>roof(shellX[i],v*2-1),(u,v)=>tint(red,1.13+.08*cos(v*4*PI)));
  for(let [x0,x1,light] of [[-931,-229,1],[1555,2082,.65]]){
    const screen=(u,v,gap=8)=>{
      const t=u*2-1;
      return roof(mix(x0,x1,v)+t*t*(x0<0?46:-28)*(1-v),t*.96,gap)
    };
    pane(16,34,(u,v)=>screen(u,v),(u,v)=>tint(0x2d4c59,light*(.45+.68*v+.15*cos(u*7))),
      (u,v)=>screen(1.035*u-.0175,1.10*v-.05,-3.5));
    // Bond the heating lines to the rear window along its mesh rows.
    if(x0>0)for(let i=1;i<9;i++){
      const row=Math.round((.1+i*.09)*34);
      metal.grid(16,2,(u,v,j,k)=>screen(u,(row+.5*(v-.5))/34,
        k===1&&j>0&&j<16?8.8:6.4),0x695b4c);
    }
  }
  // A panoramic sunroof, slender roof rails and pressed hood creases.
  pane(20,10,(u,v)=>roof(-110+1350*u,(v-.5)*1.63,2.8),0x1a323d,
    (u,v)=>roof(-124+1378*u,(v-.5)*1.674,-2));
  const rail=[[-20,-2],[-11,9],[-6,15],[-3,18],[0,19],[3,18],[6,15],[11,9],[20,-2]];
  for(let s of [-1,1]){
    // The raised rail returns to the roof at both ends and along both sides.
    metal.grid(24,rail.length-1,(u,v,i,j)=>{
      const x=-118+1410*u,[offset,rise]=rail[j];
      return roof(x,s*.917+offset/eave(x),i===0||i===24?-2:rise)
    },0x56646c);
    // A crease is a raised fold in the hood. Its sides and ends return
    // into the panel so even a cell can traverse it from either side.
    paint.grid(48,6,(u,v,i)=>{
      const x=-2120+1110*u,w=v*2-1;
      return roof(x,s*(.78-.13*u)+w*13/eave(x),i===0||i===48?-3:7.4-10.4*abs(w))
    },0xed5331);
  }
  for(let e of [-1,1]){
    let x=e*2225;
    paint.grid(14,11,(u,v)=>{
      const y=mix(180,belt(x),v);
      return V(x,y,side(x,y,1).z*(2*u-1))
    },(u,v)=>tint(red,lowerTint(v)));
    paint.grid(14,5,(u,v)=>{
      const p=shoulder(x,v,1),w=2*u-1;
      p.z*=w;p.y+=22*(1-w*w)*v;
      return p
    },red);
    // Upper and lower fascia. The lamp housings wrap along the fenders.
    const lens=(u,v,s,g=10)=>{
      const k=-2225+368*max(0,(u-.22)/.78)**2;
      const xp=-e*k;
      const y=belt(xp)-(e<0?165:139)+v*(109-45*u)+45*u;
      const p=side(xp,y,s,g);
      if(u<=.22){p.z-=s*186*(1-u/.22);p.x+=e*g}
      else p.x+=e*g*max(0,1-(u-.22)*3.4);
      return p
    };
    for(let s of [-1,1]){
      const lamp=e<0?headlamps:taillamps;
      glass.grid(42,4,(u,v)=>lens(u,v,s),e<0?0x152936:0x5e0706);
      for(let j=0;j<2;j++){
        lamp.strip(sample(35,u=>lens(.036+.905*u,j?.77:.31,s,20)),j?12:6,e<0?0xefecce:0xf12f16);
      }
      lamp.strip(sample(8,v=>lens(.054,.3+.5*v,s,20)),8,e<0?0xbecbd1:0xfc2710);
      if(e<0){
        for(let z of [461,534])glass.egg(-2238,665,s*z,13,23,28,0x5b8296);
        const vent=(u,v,g)=>side(-2188+92*u+62*v,309+194*v,s,g).add(V(-g*.62,0,0));
        rubber.grid(6,3,(u,v)=>vent(u,v,12),ink);
        for(let n=0;n<3;n++)metal.strip(sample(4,t=>vent(.1+.8*t,.27+n*.22,18)),6,0x4a5057)
      }
    }
    rubber.grid(2,3,(u,v)=>V(x+e*4,180+v*80,(2*u-1)*(halfWidth(x)+flare(x,180+v*80)+7)),ink);
    if(e>0){
      glass.box(x+2,963,0,6,69,850,0x640a0c);
      taillamps.box(x+8,978,0,8,17,870,0xff2612);
      rubber.box(x+3,260,0,8,115,1020,ink);
      for(let s of [-1,1]){
        metal.egg(x+5,257,s*415,16,42,78,0x898888);
        rubber.egg(x+13,257,s*415,14,35,69,ink);
      }
    }
    else {
      // Hexagonal intake and slim grille blades.
      const grill=(u,v,xoff)=>{
        let w=curve([[0,375],[.13,456],[.84,400],[1,353]],v);
        return V(x-xoff,279+306*v,w*(2*u-1));
      };
      rubber.grid(3,16,(u,v)=>grill(u,v,4),0x090d12);
      for(let end of [0,1]){
        metal.strip(sample(16,t=>grill(end,t,8)),7,0x798080);
        metal.strip(sample(7,t=>grill(t,end,8)),7,0x798080);
      }
      for(let j=0;j<8;j++)metal.strip(sample(3,t=>grill(.026+.948*t,.084+j*.12,9)),5,0x313840);
      rubber.box(x-4,673,0,14,90,762,ink);
      metal.box(x-13,698,0,13,9,809,0xa6b0ad);
      metal.egg(x-16,673,0,18,41,51,chrome);
      rubber.egg(x-21,673,0,17,32,42,ink);
      metal.strip([V(x-43,666,-31),V(x-43,688,0),V(x-43,666,31)],4,0xe6e1d3);
    }
    const plateY=e<0?438:682;
    rubber.box(x+e*16,plateY,0,14,149,349,ink);
    metal.box(x+e*24,plateY,0,10,132,333,0xe9e3c9);
    // The plate reads the car's length in mm.
    const digits=['bcfg','bcfg','acdfg','abcdef'];
    const segs=[[0,37,30,7],[16,18,7,33],[16,-18,7,33],[0,-37,30,7],[-16,-18,7,33],[-16,18,7,33],[0,0,30,7]];
    for(let n=0;n<4;n++)for(const char of digits[n]){
      const [z,y,w,h]=segs[char.charCodeAt(0)-97];
      rubber.box(x+e*32,plateY+y,-e*(z+(n-1.5)*57),8,h,w,0x162127)
    }
    for(let s of [-1,1])rubber.egg(x+e*32,plateY+35,146*s,6,7,7,ink);
  }
  // Close the underside at the sills and up inside the wheel wells, keeping
  // the clearance beneath the pan open to smaller visitors.
  rubber.grid(shellX.length-1,14,(u,v,i,j)=>{
    const x=shellX[i],base=bottom(x),edge=side(x,base,1).z;
    if(abs(x)===2225||j===0||j===14)return V(x,base,edge*(2*v-1));
    const inner=min(544,edge*.82);
    if(j===1||j===13)return V(x,max(base,184),j===1?-inner:inner);
    return V(x,188,inner*(j-7)/5)
  },0x171b1c);
  // Continuous floor pan, engine shield, stiffeners, suspension and axles.
  rubber.box(0,338,0,4400,263,1150,0x171b1e);
  rubber.box(0,195,0,4180,30,1088,0x191c20);
  for(let s of [-1,1]){
    rubber.box(0,208,s*680,1880,57,282,0x191b1b);
    rubber.box(0,198,s*482,4230,36,118,0x2f3231);
    metal.box(0,191,s*238,3500,18,42,0x393a3c);
    rubber.box(s*1360,341,0,73,72,1490,0x202020);
    for(let t of [-1,1])rubber.box(s*1988,250,t*595,445,99,150,0x1a2026);
  }
  // Tire cross sections are revolved about Z. The outer profile includes a
  // raised bead, chamfered shoulder and four continuous rain grooves.
  for(let sx of [-1,1])for(let s of [-1,1]){
    const x=1360*sx;
    // Flatten the loaded tread across a contact patch, tapering back into
    // the curved sidewall. A slight overlap keeps it seated in the soil.
    const W=(a,r,w)=>{
      const dx=r*cos(a),h=340+r*sin(a);
      const contact=max(0,min(1,(90-abs(dx))/45,(106-abs(w))/19,(80-h)/60));
      return V(x+dx,mix(h,-.02,contact),s*(763+w))
    };
    const lathe=(part,profile,col,n=48)=>part.grid(n,profile.length-1,(u,v,i,j)=>W(tau*u,...profile[j]),col);
    const tire=[[228,103],[240,112],[260,109],[297,114],[321,105],[336,87]];
    for(let j=0;j<3;j++){
      const p=50-50*j;
      tire.push([336,p+5],[323,p],[336,p-5]);
    }
    tire.push([336,-87],[321,-105],[290,-114],[238,-110],[226,-101],[226,103]);
    lathe(rubber,tire,0x232527,48);
    for(let r of [249,304]){
      lathe(rubber,[[r-2,109],[r,115],[r+2,109]],0x353638);
    }
    // Alternating chevrons grip the road. Lower shoulders are visible from underneath.
    for(let j=0;j<48;j++){
      const a=j*tau/48-.051;
      for(let sign of [-1,1]){
        const P=(u,v)=>{
          let w=(v-.5)*2;
          return W(a+.102*u+.032*v,340-4*abs(w)**3,sign*(64+v*29))
        };
        rubber.grid(1,2,P,j%2?0x25272b:0x1e1f22);
        rubber.grid(1,1,(u,v)=>W(a+.102*u+.032,336-16*v,sign*(93+v*14)),0x2a2b2d);
        rubber.grid(1,1,(u,v)=>W(a+.102*u+.032*v,337,sign*(15+36*v)),0x222425);
      }
    }
    // Wheel-well liner, molded fender and dark flare lip.
    rubber.grid(36,2,(u,v)=>W(PI*u,361,mix(-207,125,v)),0x0d1419);
    const arch=(u,v)=>{
      let a=PI*u,r=365+v*39;
      let px=x+r*cos(a),py=340+r*sin(a);
      return side(px,py,s,4+7*sin(PI*v))
    };
    rubber.grid(42,4,arch,0x1c2022);
    paint.strip(sample(36,t=>arch(t,1)),5.5,0xe75734,5);
    // Brake disc, contrasting caliper, five paired spokes and a turned alloy rim.
    lathe(metal,[[221,-101],[221,95],[229,116],[241,117],[237,98],[237,-102],[221,-101]],chrome);
    lathe(rubber,[[0,42],[219,42],[219,48],[0,48]],0x121a1e,36);
    lathe(metal,[[38,55],[194,55],[194,60],[38,60]],0x485055,32);
    lathe(metal,[[156,61],[168,61]],0x737d7f,32);
    lathe(rubber,[[0,-98],[210,-98],[220,-95]],0x1c2329,32);
    paint.box(x+146,340,s*833,55,154,25,0xc13312);
    for(let j=0;j<5;j++){
      const a=(j+.25)*tau/5;
      for(let t of [-1,1]){
        const p=(u,v,deep)=>{
          const r=48+175*u;
          return W(a+t*(.016+.211*u)+(v-.5)*(30-8*u)/r,r,113+8*sin(u*PI)-deep);
        }
        metal.grid(5,1,(u,v)=>p(u,v,0),0xc8d1d1);
        for(let e of [0,1])metal.grid(5,1,(u,v)=>p(u,e,v*18),0x525f62);
      }
      const b=W(a,45,116);
      metal.add(new T.CylinderGeometry(8,10,14,6).rotateX(PI/2).translate(b.x,b.y,b.z),0x30383d);
    }
    lathe(metal,[[58,96],[65,111],[57,116],[32,118],[32,98]],0xb2b9b8,24);
    lathe(rubber,[[0,119],[33,119],[33,98]],0x172129,20);
    lathe(metal,[[0,121],[16,121]],0xb6bcbc,18);
  }
  paint.finish(group,'Vermilion enamel',0xfbcbb6,47);
  metal.finish(group,'Machined trim and alloys',0xe3edff,34);
  rubber.finish(group,'Weather seals and tires',0x212423,26);
  glass.finish(group,'Solar glass',0x9dc9ca,95);
  const head=headlamps.finish(group,'Daylight strips',0xe3e2cd,15),tail=taillamps.finish(group,'Rear lamps',0xf9874a,18);
  group.userData.setLights=on=>{
    head.material.emissive.setHex(on?0xffeeaa:0x394546).multiplyScalar(on?4:1);
    tail.material.emissive.setHex(on?0xff2004:0x360201).multiplyScalar(on?2:1);
  };
  // Include the number plates and projecting trim in the overall length.
  const bounds=new T.Box3().setFromObject(group);
  for(const child of group.children){
    const geom=child.geometry,attr=geom.attributes.position;
    for(let i=0;i<attr.count;i++){
      const x=attr.getX(i),y=attr.getY(i);
      // Keep all four wheel positions and diameters fixed.
      const end=x<0?bounds.min.x:bounds.max.x;
      const newX=abs(x)>1780?x+(abs(x)-1780)/(abs(end)-1780)*(Math.sign(end)*2225-end):x;
      attr.setXY(i,newX,y>1498?1500:y);
    }
    geom.computeBoundingBox();geom.computeBoundingSphere();
  }
  group.userData.setLights(false);
  return group;
}
