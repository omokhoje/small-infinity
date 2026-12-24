// Small Infinity. Procedural portraits, lit from the upper left.
// Everything is drawn into a transparent image once per destination.
const portraits = new Map();
const {sin,cos,sqrt,hypot,abs,min,max,floor,PI,exp,atan2,pow}=Math;
const N=320, clamp=x=>min(1,max(0,x)), mix=(a,b,t)=>a+(b-a)*t;
const fade=x=>x*x*(3-2*x), step=(a,b,x)=>fade(clamp((x-a)/(b-a)));
let seed=2597;
function random(){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 return seed/4294967296;
}
const tile=Float32Array.from({length:65536},()=>random()*2-1);
function noise(x,y){
 const a=floor(x),b=floor(y),u=fade(x-a),v=fade(y-b);
 const i=(b&255)<<8,j=((b+1)&255)<<8,k=a&255,l=(a+1)&255;
 return mix(mix(tile[i+k],tile[i+l],u),mix(tile[j+k],tile[j+l],u),v);
}
function field(x,y){
 return noise(x,y)+.52*noise(y*2.23+17,x*2.23)+.27*noise(x*4.64,y*4.64-8)+.15*noise(y*9.35,x*9.35);
}

// A small longitude-latitude mask. Coordinates sketch the visible hemisphere.
let coasts;
function coastline(){
 if(coasts)return coasts;
 const data=new Uint8Array(1024*512);
 const shapes=[
  [[-17,15],[-16,22],[-9,31],[-5,36],[10,37],[12,32],[21,33],[25,31],[33,31],[40,17],[44,12],[52,12],[49,5],[42,-2],[40,-13],[34,-20],[32,-29],[19,-35],[14,-27],[11,-17],[13,-11],[8,2],[10,4],[4,6],[-7,5],[-12,8]],
  [[46,-14],[50,-12],[49,-20],[44,-26],[43,-22]],
  [[-10,36],[-9,44],[-1,44],[-5,49],[5,51],[9,55],[11,58],[13,54],[20,55],[23,59],[29,60],[24,62],[23,66],[18,64],[16,58],[10,58],[5,61],[8,65],[17,69],[28,71],[36,69],[41,67],[35,66],[43,64],[54,69],[63,68],[68,74],[73,73],[74,68],[88,73],[107,77],[145,71],[140,36],[100,21],[94,23],[87,21],[80,8],[76,9],[69,22],[61,25],[52,27],[49,30],[51,26],[56,26],[59,22],[57,18],[46,14],[43,13],[36,28],[33,31],[36,36],[27,36],[26,40],[24,41],[23,36],[18,41],[14,45],[13,43],[18,40],[16,38],[12,41],[10,44],[5,44],[3,41],[-3,36]],
  [[-6,50],[1,51],[1,53],[-2,56],[-4,59],[-7,57],[-4,54]], [[-11,52],[-6,55],[-6,52]],
  [[-25,65],[-15,64],[-13,66],[-23,67]], [[-53,60],[-42,59],[-35,64],[-22,69],[-14,76],[-19,82],[-52,83],[-70,78],[-55,72]],
  [[-90,50],[-81,25],[-73,19],[-77,11],[-70,12],[-50,2],[-35,-6],[-41,-21],[-51,-28],[-62,-45],[-66,-56],[-75,-52],[-72,-20],[-81,-7],[-78,9],[-90,15]],
  [[8,42],[10,43],[10,39],[8,39]], [[12,38],[16,38],[15,36]]
 ];
 for(const shape of shapes){
  for(let row=0;row<512;row++){
   const lat=row*180/512-90,cuts=[];
   for(let i=0,j=shape.length-1;i<shape.length;j=i++){
    const [a,b]=shape[j],[c,d]=shape[i];
    if((b>lat)!==(d>lat))cuts.push(Math.round((a+(lat-b)*(c-a)/(d-b)+180)*1024/360));
   }
   cuts.sort((a,b)=>a-b);
   for(let i=1;i<cuts.length;i+=2)data.fill(1,1024*row+cuts[i-1],1024*row+cuts[i]);
  }
 }
 coasts=data;
 return data;
}
function earth(x,y,z,r,light,grain,out,i){
 const X=x*.975-y*.222,Y=-y*.975-x*.222;
 const lat=Math.asin(max(-1,min(1,Y*.966+z*.259)))*57.296,lon=15+atan2(X,z*.966-Y*.259)*57.296;
 const rough=field(X*24,Y*24);
 const k=floor((lat+90+rough*.74)*2.84444)*1024+floor((lon+180+field(X*18+21,Y*18)*.91)*2.84444);
 const blackSea=(lon-34)**2/61+(lat-43)**2/5<1, caspian=(lon-51)**2/10+(lat-42)**2/42<1;
 const land=coasts[k]&&!blackSea&&!caspian;
 const warmth=field(X*8,Y*8),edge=(1-z)**3;
 const shade=.08+.92*sqrt(clamp(light+.034))*(.84+.16*clamp(light+.034));
 let red,green,blue;
 if(land){
  const sand=step(10,19,lat+3*warmth)*(1-step(29,40,lat+warmth*4))+.36*step(-13,-23,lat);
  const relief=rough*18+grain*12+11*warmth;
  red=73+sand*164+relief;
  green=132+sand*53+relief*.92;
  blue=85+sand*30+relief*.63;
 }else{
  const shoal=(coasts[k+3]+coasts[k-3]+coasts[k+3072]+coasts[k-3072]||0)*.31;
  const gleam=max(0,-X*.21+Y*.35+z*.913)**2;
  const glint=gleam>.46?gleam**19:0;
  red=12+glint*123;
  green=69+shoal*92+glint*123+warmth*14;
  blue=134+shoal*53+glint*85+warmth*17;
 }
 // Clouds have a more elongated scale and a separate terrain-independent warp.
 let u=X+.09*noise(X*5+11,Y*4),v=Y+.054*noise(X*7,Y*7+21);
 const clouds=field(u*9+8,v*17+15)+.25*field(u*28,v*48)+.45*noise(u*5+1,v*9);
 const ice=step(67,75,abs(lat)+rough*4);
 const cloud=max(ice,step(.06,1.23,clouds+grain*.11)*.95);
 const air=(.24*step(.65,1,r)+1.1*edge)*clamp(light+.55);
 const city=land&&lat>0&&light<0&&grain>.79?24:0;
 out[i]=mix(red,254,cloud)*shade+air*82+city;
 out[i+1]=mix(green,255,cloud)*shade+air*163+city*.6+4;
 out[i+2]=mix(blue,255,cloud)*shade+air*210+16+city*.3;
}

// Emboss lunar basins in sphere coordinates so craters foreshorten at the limb.
function impacts(radius){
 const heights=new Float32Array(N*N),distance=N/2;
 seed=8199;
 function crater(cx,cy,size){
  const cz=sqrt(max(0,1-cx*cx-cy*cy)),R=size*radius;
  const a=distance+radius*cx,b=distance+radius*cy;
  for(let v=max(0,floor(b-1.6*R));v<min(N,b+1.6*R);v++){
   for(let u=max(0,floor(a-1.6*R));u<min(N,a+1.6*R);u++){
    const x=(u+.5-distance)/radius,y=(v+.5-distance)/radius;
    const z=sqrt(max(0,1-x*x-y*y));
    const d=sqrt((x-cx)**2+(y-cy)**2+(z-cz)**2)/size;
    if(d>1.4)continue;
    const index=v*N+u;
    const floor=-.165+.165*step(.5,.97,d);
    const rim=.079*step(.7,.98,d)*step(1.36,.98,d);
    const hill=size>.034?.075*step(.29,0,d):0;
    heights[index]=heights[index]*step(.5,1,d)+R*(rim+floor+hill);
   }
  }
 }
 for(const c of [[-.27,-.31,.125],[.68,-.28,.125],[-.32,.12,.087],[-.44,.29,.073],[-.20,.64,.078],[.37,.6,.12],[.62,.28,.085],[-.49,-.67,.062],[.14,-.67,.058]])crater(...c);
 for(let j=0;j<1330;j++){
  const a=random()*2*PI,r=sqrt(random())*.985;
  const x=cos(a)*r,y=sin(a)*r;
  crater(x,y,(.006+pow(random(),10)*.041)*(y<.05&&abs(x)<.6?.53:1));
 }
 return heights;
}
const seas=[[-.28,-.34,.29,.29],[-.62,-.13,.24,.36],[-.15,.09,.18,.13],[-.56,.24,.16,.15],[.24,-.33,.19,.21],[.4,-.12,.24,.19],[.57,.09,.16,.18],[.74,-.28,.13,.095]];
function moon(x,y,z,r,light,grain,out,i,h){
 const n=field(x*11,y*11),g=field(x*46,y*46);
 let d=8;
 for(const [mx,my,w,v] of seas)d=min(d,((x-mx)/w)**2+((y-my)/v)**2);
 const sea=step(1.24,.52,d+.56*n+.21*g);
 const p=i>>2;
 const relief=(h[p+1]-h[p-1])*.63+(h[p+N]-h[p-N])*.54;
 const ray=atan2(y-.64,x+.2),distance=hypot(x+.2,y-.64);
 const rays=pow(max(0,noise(ray*27,distance*1.6)),3)*36*step(1.25,.04,distance);
 const slope=clamp(.19+light*3);
 const diffuse=pow(clamp(light+.02),.54)+clamp(relief)*slope*.56-clamp(-relief)*slope*.71;
 const dust=210-81*sea+n*16+g*13+grain*13+rays+min(h[p]*13,26);
 const brightness=.065+max(0,diffuse)*.96;
 out[i]=dust*brightness+4;
 out[i+1]=(dust-6+sea*5)*brightness+6;
 out[i+2]=(dust-14+sea*16)*brightness+12;
}
function mars(x,y,z,r,light,grain,out,i){
 const X=x*.948+y*.318, Y=y*.948-x*.318;
 const v=field(X*4,Y*5),detail=field(X*25,Y*23);
 const stripe=field(1.4+X*4,Y*8+.31*v);
 const belt=step(-.2,.75,.53*noise(X*4+1.71,Y*3+.2)+.4*stripe+.07+.16*detail)*step(-.22,.08,Y+.14*v);
 const valley=step(.073,.008,abs(Y-.12+.075*X+.039*stripe+.017*detail))*step(.6,0,abs(X+.08));
 const ice=step(.885,.939,abs(Y)+.02*detail+v*.02);
 const dust=stripe*17+v*13+grain*9+detail*12-belt*82-valley*91;
 const air=step(.56,.98,r)*clamp(light+.3),shade=.07+.94*pow(clamp(light+.06),.58);
 out[i]=mix(221+dust,246,ice)*shade+air*50+12;
 out[i+1]=mix(103+dust*.65,234,ice)*shade+air*32+5;
 out[i+2]=mix(62+dust*.48,223,ice)*shade+air*20+6;
}

function star(x,y,z,r,light,grain,out,i){
 const a=atan2(y,x),b=cos(a),c=sin(a);
 const plasma=field(b*22+r*3,c*22-r*3)+.5*noise(b*89,c*89);
 const flare=field(x*7+noise(x*6,y*7),y*7+noise(y*6,x*9));
 if(r>1){
  const ray=clamp(.59+.49*plasma+.32*flare);
  const gas=exp(-8*(r-1))*(.70+ray*.64);
  const arcs=exp(-17*(r-1))*clamp(flare+.32*plasma+.08);
  out[i]=255;out[i+1]=42+arcs*170+gas*54;out[i+2]=10+arcs*65;
  out[i+3]=255*clamp(gas+arcs)*step(1.47,1.25,r);
  return;
 }
 const fieldlines=field(x*26+flare*.7,y*27+plasma*.2);
 const texture=flare*19+fieldlines*24+grain*24;
 const edge=step(.86,1,r)*clamp(.59+.49*plasma+.32*flare);
 const flame=step(.34,1.83,flare+fieldlines*.55)*.98;
 const f=clamp(.05+.76*z-.1*x-.09*y);
 out[i]=218+f*77+texture*.43+flame*53+edge*45;
 out[i+1]=47+f*118+texture+flame*91+edge*64;
 out[i+2]=10+f*28+texture*.32+flame*77;
 out[i+3]=255;
}

export function orb(name){
 if(portraits.has(name))return portraits.get(name);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=N;
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(N,N),out=image.data;
 const sun=name==='proxima',R=sun?109:136;
 const renderer=sun?star:name==='moon'?moon:name==='mars'?mars:earth;
 const craters=name==='moon'?impacts(R):null;
 if(renderer===earth)coastline();
 const halo=name==='moon'?[185,210,238,42]:name==='mars'?[255,143,81,125]:[92,205,255,188];
 seed=75;
 for(let row=0;row<N;row++)for(let col=0;col<N;col++){
  const x=(col+.5-N/2)/R,y=(row+.5-N/2)/R,r2=x*x+y*y;
  const r=sqrt(r2),i=4*(row*N+col);
  if(!sun&&r>1){
   if(r>1.175)continue;
   const alpha=halo[3]*exp(-23*(r-1))*clamp(.71-.34*x-.22*y);
   out[i]=halo[0];out[i+1]=halo[1];out[i+2]=halo[2];out[i+3]=alpha;
   continue;
  }
  const z=sqrt(max(0,1-r2));
  const light=-.602*x-.49*y+.63*z;
  out[i+3]=255*clamp(.5+R*(1-r));
  renderer(x,y,z,r,light,random()*2-1,out,i,craters);
 }
 ctx.putImageData(image,0,0);
 portraits.set(name,canvas);
 return canvas;
}
