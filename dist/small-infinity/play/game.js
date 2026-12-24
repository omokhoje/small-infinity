import {makeIntro} from './intro.js?v=aeb15f3aae43';
import {imperial,measureMM,meters,bodyText,speedText,num,foot} from './units.js';
import {makeClimber} from './climb.js';
import {makeRig} from './rig.js';
import {makeVisibility} from './visibility.js';
import {TravelClock,makeSpeedPicker} from './travel.js';
import {setupLandmarks,landmarkFocus,standInDistance} from './landmark-geometry.js';
import {Steering,angleDiff} from './steering.js';
import {sizes,toSlider,fromSlider,shapeFor,groundSpeed,flightSpeed,precisionAt,flightPace,rideDuration,sizeDuring,Flight} from './scale.js';
import {makeHuman} from './walker.js';
import {createScore} from './score.js';
import * as T from './three.module.js';
import {buildGarden,sites,sat,sun,floorAt} from './garden.js';
import {lighting} from './light.js';
import {makeFairy} from './fairy.js';
import {makeCell,makeCrawler} from './players.js';
import {makeAtlas} from './atlas.js';
import {makeJourneys} from './voyage.js';
import {restore,carStartX,carEndX,carX,carZ} from './land.js';
import {landmarkPose,humanFactor,eyeHeight,boomOffset,sightRange,worldFar,scaleBlend,smooth} from './optics.js';
import {makeSolids} from './solids.js';
import {makeHorizon,outer,nearTest} from './horizon.js';

import {people} from './person.js';
const $=id=>document.getElementById(id);
const {sin,cos,max,min,abs,PI,hypot}=Math;
const clamp=(n,a,b)=>max(a,min(b,n));
const vec=(...a)=>new T.Vector3(...a);
const renderer=new T.WebGLRenderer({canvas:$('world'),logarithmicDepthBuffer:true,powerPreference:'high-performance'});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.015,worldFar);
const light=lighting(scene,camera,renderer),clock={value:0};
const garden=buildGarden(scene,renderer,clock);

const refreshVisibility=makeVisibility(scene);
const outside=makeHorizon(scene,garden.softness);
setupLandmarks(outside.surfaces);
const figures=Object.fromEntries(outside.figures.map((group,i)=>[30+i,group]));
const solids=makeSolids({...outside.surfaces,...garden.parts,24:outside.verge,...figures},outside.closeDetails);
const {surface,blocked}=solids;
const grip=makeClimber({...outside.surfaces,4:garden.coin,...figures},floorAt);
const rig=makeRig();
sites.push(...outer);
const players={human:makeHuman(),fly:makeFairy(),crawl:makeCrawler(),cell:makeCell()};
for(let x of Object.values(players))scene.add(x.group);
const shadow=new T.Mesh(new T.PlaneGeometry(.93,.69,12,10),new T.MeshBasicMaterial({color:0x071507,transparent:true,opacity:.84,map:garden.softness,depthWrite:false}));
shadow.rotation.x=-PI/2;scene.add(shadow);
const clingShade=new T.Mesh(new T.PlaneGeometry(.5,.78),shadow.material.clone());
clingShade.visible=false;scene.add(clingShade);
const p=vec(0,surface(0,4),4);
const drive=new Steering(),flight=new Flight(),travel=new TravelClock();
let trip=null,run=null,autoLift=0,actualSpeed=0,fixedReference=1;
let follow=true,freeUntil=0,settling=false;
function face(a){
 rig.reset();
 drive.yaw=yaw=a;
 freeUntil=0;follow=true;settling=false;
}
let cameraHeading=0,yaw=0,pitch=-.079,first=false,air=false,walk=0,zoom=2.37,dist=0,tripMeters=0;
let mode='human',size=sizes.human,pace=1,sensing=false,wide=0,frame=-1,viewAnchor=null;
let onStepVisit=false,stepShortcut=false;
let inReach=-1,target=-1,marked=-1,lesson=false,lastBlock=0,blockType='',crossed=false;
const icons=['drop','beetle','flower','seed','penny','key','pencil','mug','table','tree','gate','car','house','fence'];
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const panel=$('panel'),mark=$('marker'),keys=new Set();
const human=(mm,S=size)=>meters(mm*1.75/S);
const bodies=mm=>num(mm/size);
const timeStr=sec=>sec<60?num(sec,3)+' s':sec<3600?num(sec/60,3)+' min':sec<86400?num(sec/3600,3)+' h':sec<31557600?num(sec/86400,3)+' days':num(sec/31557600,3)+' yr';
const speed=()=>mode==='fly'&&air?flightSpeed(size):groundSpeed(mode,size);
const levels=[.025,.25,3,20,110,450,3500,19800];
const scenic=i=>i>=5&&i!==10;
let fixed=false,dive=null,scaleEase=null,returnPose=null;

let lookingUp=false,pan=null,basePitch=.27,baseYaw=0;
// Human-scale inspection uses the actual object at its fixed position.
// Moving the lens for a closer look never moves the body or adds distance.
const smallLandmark=i=>i>=0&&i<=7;
const centreOf=i=>i===7?vec(-135,40,-105):i===6?vec(58,-2,-57):i===5?vec(65,-3,48):sites[i].p.clone();
const atFeet=()=>!wide&&!fixed&&!sensing&&size>=260&&smallLandmark(target)&&p.distanceTo(centreOf(target))<max(1300,size);
const shortNames=['dewdrop','ladybug','daisy','seed','penny','key','pencil','mug','table','oak','gap','car','house','fence'];
const nearPenny=()=>target===4&&size<260;
const targetPoint=vec();
function clearance(limit=105){
 let best=standInDistance(p,limit);
 for(let i=0;i<sites.length;i++){
  if(best<=.001)break;
  best=min(best,landmarkFocus(i,p,null,min(limit,best)))
 }
 return best
}
const precision=()=>precisionAt(clearance());
// A tracked point on the visible side of the object can remain close even
// if the map pin at its center is thousands of body lengths out of sight.
function focusPoint(i,out){
 const site=sites[i],d=landmarkFocus(i,p,out);
 if(!Number.isFinite(d)){out.copy(site.p);return p.distanceTo(out)}
 if(i<=4||i===10)out.copy(site.p);
 else if(i===6)out.set(clamp(p.x,-23,145),-2,-57);
 else if(i===5&&d<16&&p.x<69)out.set(clamp(p.x,40,68),-3,48);
 else if(i===7&&d<30&&p.y<80)out.y=max(out.y,p.y+min(3,d*.25));
 else if(i===9&&d<80)out.y=max(out.y,p.y+min(.6*size,.2*d));
 else if(d<.05&&i!==11)out.copy(site.p);
 return d
}
const overCarRoof=()=>target===11&&p.y>1350&&abs(p.x-carX)<1000&&abs(p.z-carZ)<650;
// At contact the nearest point can be directly underneath the player.
// Use the same bearing for the action and its label, even on the roof.
function landmarkBearing(aim){
 const dx=aim.x-p.x,dz=p.z-aim.z;
 return overCarRoof()||hypot(dx,dz)<=.00001?drive.yaw:Math.atan2(dx,dz)
}
function faceLandmark(animate=false){
 if(target<0||fixed||grip.active||sensing||wide)return;
 const aim=vec(),gap=focusPoint(target,aim);
 const flat=hypot(aim.x-p.x,p.z-aim.z);
 const fromYaw=yaw,fromPitch=pitch;
 let tilt=clamp(Math.atan2(aim.y-p.y-.42*size,flat),-.93,air?.79:.26);
 const [sx,sz,bearing]=sites[target].start;
 if(hypot(p.x-sx,p.z-sz)<.01&&!air&&target!==13){
  face(bearing);
  tilt=[.02,.15,-.06,.065,-.065,.08,.13,.09,.04,.04,-.17,.065,.065,.015][target]
 }else{
  face(landmarkBearing(aim));
  if(gap<size*.2&&target>4)tilt=-.18;
  if(target===4&&!air)tilt=-.065;
  if(target===11&&size<.02&&p.z<carZ+877&&p.y<0)tilt=.22
 }
 if(target===10&&nearTest(p.x,p.z)){face(0);tilt=-.17}
 if(target===9&&p.x===3900&&p.z===-4681){face(0);tilt=.04}
 if(target===11&&p.x===carX-1360&&p.z===carZ+854){face(0);tilt=.22}
 if(overCarRoof())tilt=-.24;
 if(target===13&&size>=260&&hypot(p.x-sx,p.z-sz)<.01){face(bearing);tilt=.015}
 pitch=tilt;zoom=2.37;rested=false;
 if(animate&&!reduced.matches&&(abs(angleDiff(yaw,fromYaw))>.06||abs(tilt-fromPitch)>.06)){
  basePitch=tilt;baseYaw=yaw;
  pan={t:performance.now(),y:fromYaw,k:fromPitch,toPitch:tilt,delta:angleDiff(yaw,fromYaw),duration:610};
  follow=false
 }
}
function focusAfterResize(){
 if(target<0||fixed||sensing||wide||grip.active)return;
 leaveGroundView(true);cancelPan();
 if(atFeet()){faceLandmark();pitch=-.32;groundLook(target)}
 else faceLandmark(true)
}
let groundView=null;
function leaveGroundView(restore=false){
 if(!groundView)return;
 if(restore)pitch=groundView.oldPitch;
 groundView=null;rested=false
}
function groundLook(i,close=false){
 const aim=centreOf(i),a=aim.x-p.x,b=p.z-aim.z;
 const theta=hypot(a,b)>1?Math.atan2(a,b):yaw;
 cancelPan();dive=null;
 if(!groundView)groundView={oldPitch:pitch,progress:0,panX:0,panY:0};
 Object.assign(groundView,{i,aim,theta,close});
 if(close){groundView.panX=0;groundView.panY=0}
 yaw=theta;follow=settling=false;rested=false;
}
function toggleGroundLook(){
 if(!atFeet())return;
 resetKeys();cancelTrip();
 groundLook(target,!groundView?.close)
}
function cancelPan(){
 pan=null;lookingUp=false
}
function turnedAway(){
 if(target<0)return false;
 focusPoint(target,targetPoint);
 return abs(angleDiff(landmarkBearing(targetPoint),yaw))>.7
}
function lookHigh(){
 if(atFeet()){toggleGroundLook();return}
 if(target>=0&&!sensing&&!wide&&!grip.active){
  // Stop the interpolation without discarding the saved return pose.
  // This also handles a second tap before the first pan finishes.
  resetKeys();cancelTrip();pan=null;if(fixed)setFixed(false);
  if(!lookingUp&&focusPoint(target,targetPoint)>sightRange(size)){
   if(target===12&&!onStepVisit)goToStep();else goto(target,false,true);
   return
  }
  if(!lookingUp&&(!scenic(target)||size<260&&smallLandmark(target)||turnedAway())){
   faceLandmark(true);return
  }
 }
 if(wide||sensing||grip.active||!scenic(target))return;
 dive=null;
 let toPitch=basePitch;
 if(!lookingUp){
  basePitch=pitch;baseYaw=yaw;
  const site=sites[target],aim=site.p.clone();
  if(target===13){
   const [x,z]=people[13];aim.set(x,1575,z)
  }else if(target===12)aim.set(-6400,3660,-7700);
  else if(target===11)aim.y=815;
  else if(target===9)aim.set(3800,12000,-5400);
  else if(target===8)aim.set(620,742,-2220);
  else aim.y+=site.offset;
  // Face handles horizontal aiming. Look up only tilts the view, even
  // when the map pin is off to one side or below a hovering fly.
  const eye=p.y+eyeHeight(size/sizes.fly)*size/sizes.fly;
  const elevation=Math.atan2(aim.y-eye,hypot(aim.x-p.x,aim.z-p.z));
  toPitch=min(1.535,max(.56,pitch+.45,elevation))
 }
 lookingUp=!lookingUp;follow=settling=false;rested=false;
 pan={t:performance.now(),y:yaw,k:pitch,toPitch,delta:0,duration:lookingUp?950:700}
}
function panTick(){
 if(!pan)return;
 const u=reduced.matches?1:clamp((performance.now()-pan.t)/(pan.duration||1350),0,1);
 yaw=pan.y+pan.delta*smooth(u);pitch=pan.k+(pan.toPitch-pan.k)*smooth(u);
 if(u===1)pan=null;
}

const touchUI=window.matchMedia('(pointer: coarse), (max-width: 680px), (max-width: 1000px) and (max-height: 550px)');
const landHint=()=>touchUI.matches?'Hold the down arrow to land':'Hold C to land';
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
function viewScale(){
 const end=fixed?fixedReference:size/sizes.fly;
 if(!scaleEase)return end;
 const u=(performance.now()-scaleEase.t)/scaleEase.duration;
 if(u>=1){scaleEase=null;return end}
 return scaleBlend(scaleEase.from,end,u)
}
function easeScale(from,ms){
 scaleEase=null;
 if(!reduced.matches&&Math.abs(from-viewScale())>.000001)
  scaleEase={t:performance.now(),from,duration:ms};
 rested=false;
}
function viewControls(){
 $('normal').hidden=!wide;
 $('viewText').textContent=wide?'Overview':scenic(target)?'Overview':'Pull back';
 $('out').hidden=!!wide;
 $('out').title=$('viewText').textContent+' (O)';
}
function setFixed(on){
 leaveGroundView(true);cancelTrip();cancelPan();if(on)fixedReference=Math.max(1,size/sizes.fly);fixed=on;scaleEase=null;rested=false;dive=null;
 $('fixZoom').setAttribute('aria-pressed',String(fixed));
 if(on){if(wide)bodyView();first=false;zoom=2.37;pitch=-.13}
}
function approach(){
 if(!wide)return;
 const from=camera.position.clone(),angle=camera.rotation.x,heading=-camera.rotation.y,mag=camera.zoom;
 bodyView();setFixed(false);
 if(!reduced.matches&&!grip.active&&!grip.tilted)dive={from,angle,heading,mag,t:performance.now()};
}
const voyages=makeJourneys({getBody:()=>({size,mode,air}),timeStr,meters,measureMM,num,reset:()=>{picker.close();resetKeys()},
 onExit(){rested=false;moveClock=performance.now();world.focus({preventScroll:true})},
 bell:()=>{chime(520);chime(780,.09,1,.2)}});

function draw(){
 const sc=size/sizes.fly,cell=mode==='cell',lens=viewScale();
 const tall=humanFactor(lens),portrait=camera.aspect<1;
 const focus=.135+.133*tall+.115*sat(Math.log(1/lens)/Math.log(50));
 // The overhead map has a finite extent. Body scale remains unconstrained.
 const range=wide;
 // Eye view uses the same projection for all bodies. In follow view
 // only a physical obstruction can shorten the camera boom.
 const rigFrame=rig.frame(mode+(first?'eye':'back')+(wide?'wide':''),yaw,pitch,zoom,p.y,lens,!!(pan||wide||dive||scaleEase||trip||fixed||groundView),mode==='human');
 grip.moveView(rigFrame.dt);
 const riding=mode==='crawl'&&(grip.active||grip.tilted);
 let mag=1,viewYaw=rigFrame.yaw-(run&&!first ? (portrait?.125:.23) : 0);
 const player=players[mode];
 const showFeet=first&&mode==='human'&&!wide&&!sensing&&groundView&&groundView.progress<.045&&p.distanceTo(groundView.aim)>size*.26;
 players.human.eyeView(!!showFeet);
 for(const [key,body] of Object.entries(players))body.group.visible=key===mode&&(!first||!!showFeet)&&!(groundView?.progress>.5)&&!sensing&&(!wide||range<sc*45);
 // Keep a growing body in front of the lens during the short camera ease.
 // Physics, contact geometry and distances use the new size immediately.
 const visibleSize=min(sc,lens);
 player.group.scale.set(visibleSize*(mode==='crawl'?.65:1),visibleSize,visibleSize);
 player.group.position.copy(p);
 const bank=air?drive.turn*(.05+.17*abs(drive.forward)):0;
 player.group.rotation.set(air?.096*drive.lift:0,-drive.yaw,-bank,'YXZ');
 player.update(clock.value,walk,air?1:0,drive.turn,drive.forward,cell&&size<.003);
 if(riding){
  // Rotate about the rolling support center, independent of the view.
  player.group.quaternion.premultiply(grip.renderBasis);
  player.group.position.addScaledVector(grip.up,grip.radius).sub(vec(0,grip.radius,0).applyQuaternion(grip.renderBasis))
 }
 // A short, soft contact shadow on the supporting face. Fade it as
 // the body rolls over a convex edge to avoid projecting into empty air.
 clingShade.visible=riding&&player.group.visible&&grip.active;
 if(clingShade.visible){
  clingShade.scale.setScalar(visibleSize);
  clingShade.position.copy(p).addScaledVector(grip.up,.004*visibleSize);
  clingShade.rotation.set(-PI/2,-drive.yaw,0,'YXZ');
  clingShade.quaternion.premultiply(grip.basis);
  clingShade.material.opacity=.66*max(0,1-grip.basis.angleTo(grip.renderBasis)*2.1)
 }
 shadow.visible=player.group.visible&&!riding;
 if(shadow.visible){
  shadow.scale.setScalar(visibleSize*(mode==='human'?.38:1));shadow.position.set(p.x,surface(p.x,p.z,p.y+min(size*.04,40))+.003*visibleSize,p.z+.03*visibleSize);
  const attr=shadow.geometry.getAttribute('position');
  for(let i=0;i<attr.count;i++){
   const y=surface(shadow.position.x+attr.getX(i)*shadow.scale.x,shadow.position.z-attr.getY(i)*shadow.scale.x,p.y+.33*sc);
   attr.setZ(i,clamp((y-shadow.position.y)/shadow.scale.x+.004,-.22,.19));
  }
  attr.needsUpdate=true;shadow.material.opacity=.75*max(0,1-abs(shadow.position.y-p.y)*.5/sc)
 }
 camera.near=wide?max(.000001,range*.0005):.012*min(sc,lens);
 let angle=rigFrame.pitch;
 if(wide){
  const pose=landmarkPose(p,viewAnchor,yaw,pitch,wide,camera.aspect,1);
  camera.position.copy(pose.position);angle=pose.angle;
 }else{
  const eye=eyeHeight(lens);
  camera.position.copy(p);
  camera.position.y=rigFrame.feet;
  if(riding&&!fixed){
   camera.position.addScaledVector(grip.up,min(grip.radius,lens*(first?eye:focus)));
  }else camera.position.y+=lens*(first?eye:focus);
  if(groundView&&first){
   const {aim,theta}=groundView;
   const d=hypot(aim.x-p.x,aim.z-p.z);
   camera.position.addScaledVector(vec(sin(theta),0,-cos(theta)),min(.043*lens,d*.3));
   angle=clamp(Math.atan2(aim.y-camera.position.y,hypot(aim.x-camera.position.x,aim.z-camera.position.z)),-1.57,1.53);
   viewYaw=theta
  }
  if(!first){
   const offset=boomOffset(lens),clinging=mode==='crawl'&&(grip.active||grip.tilted)&&!fixed;
   const desired=rigFrame.zoom*lens*(portrait?1.24:1);
   const incline=rig.incline(clinging,rigFrame.dt,rigFrame.fresh);
   let k=clamp(angle-offset-.385*incline,-1.532,1.51);
   const origin=camera.position.clone(),dir=vec();
   const setArc=a=>{
    dir.set(-sin(viewYaw)*cos(a),-sin(a),cos(viewYaw)*cos(a));
    if(clinging)dir.applyQuaternion(grip.renderBasis)
   };
   setArc(k);
   // Stop the boom before the first real surface, even across thin
   // panels. Retract a little early when backing up against a wall.
   const adult=mode==='human'&&lens>450;
   const sweep=pad=>{
    const d=solids.cast(origin,dir,desired+pad);
    let safe=min(desired,d-pad-.014*lens);
    if(clinging&&dir.y<0)safe=min(safe,(origin.y+5-pad)/-dir.y);
    return max(.02*lens,safe)
   };
   let safe=sweep((adult?.015:clinging?.021:.006)*min(sc,lens));
   if(clinging&&safe<desired*.83){
    // Sweep the lens out around a corner before shortening the boom.
    // This keeps the view above the ground at the foot of a riser.
    const base=k;
    for(let i=1;i<13&&safe<desired*.92;i++){
     const a=max(-1.52,base-i*.14);
     setArc(a);
     const d=sweep(.021*min(sc,lens));
     if(d>safe+.05*lens){k=a;safe=d}
     if(a<=-1.52)break
    }
    setArc(k);
   }
   // Aim back toward the beetle as the boom swings clear of an edge.
   // Retain a little room ahead of the head in the direction of travel.
   if(clinging||incline)angle=k+offset*(1-.36*incline);
   const cushion=adult?sweep(.095*min(sc,lens)):safe;
   const goal=min(safe,cushion+(safe-cushion)*.44);
   let D=min(safe,rig.limit(goal/lens,rigFrame.dt,rigFrame.fresh)*lens);
   const fraction=D/desired;
   if(adult)mag=1-.34*smooth(sat((1.37-D/lens)/.95));
   if(clinging)mag=max(.52,min(1,D/(.92*lens)));
   camera.position.addScaledVector(dir,D);
   if(!clinging){
    const ground=surface(camera.position.x,camera.position.z,origin.y);
    camera.position.y=max(camera.position.y,ground+.125*lens);
    const adjusted=Math.atan2(origin.y-camera.position.y,D*cos(k))+offset;
    const correction=smooth(sat((.39-angle)/.29));
    angle-=max(0,angle-adjusted-.075/mag)*correction
   }
   // A very close obstacle can put the camera inside the avatar.
   if(fraction<.1&&D<.32*lens)player.group.visible=clingShade.visible=shadow.visible=false;
  }
  // Inspect is a temporary lens move. Leave the selected body camera
  // alone so a size change can never inherit the close-up.
  if(groundView?.progress){
   const {aim,theta,i,progress,panX,panY}=groundView,u=smooth(progress);
   const d=hypot(aim.x-p.x,aim.z-p.z);
   const height=clamp(sites[i].size*2.9,112,320);
   const back=min(height*(i===4?.31:.79),d*.82);
   const detail=aim.clone().add(vec(-sin(theta)*back,height,cos(theta)*back));
   const start=camera.position.distanceTo(aim);
   const end=detail.distanceTo(aim);
   const travel=start>1.01*end?(1-(end/start)**u)/(1-end/start):u;
   camera.position.lerp(detail,travel);
   const down=Math.atan2(aim.y-camera.position.y,hypot(aim.x-camera.position.x,aim.z-camera.position.z));
   angle=clamp(angle+(down-angle)*u+panY*u,-1.57,1.53);
   viewYaw=theta+panX*u
  }
 }
 camera.zoom=mag;
 // Overview alone uses the full map extent. Even a fixed follow camera
 // obeys the current body’s sight limit.
 const bodyRange=sightRange(scaleEase?lens*sizes.fly:size);
 let reach=wide?worldFar:min(worldFar,bodyRange);
 if(dive){
  let t=clamp((performance.now()-dive.t)/2750,0,1),u=t*t*(3-2*t);
  reach=reach*(worldFar/reach)**(1-u);
  const desiredAngle=angle;
  const dir=camera.position.clone().sub(p),from=dive.from.clone().sub(p);
  const distance=from.length()*(dir.length()/from.length())**u;
  const a=from.normalize().lerp(dir.normalize(),min(u*2,1)).normalize();
  camera.position.copy(p).addScaledVector(a,distance);
  const aim=1-(1-min(1,t*3))**3;
  const longYaw=Math.atan2(-a.x,a.z);
  viewYaw=dive.heading+angleDiff(longYaw,dive.heading)*aim;
  angle=dive.angle+(Math.asin(-a.y)-dive.angle)*aim;
  const close=max(0,(u-.72)/.28);
  angle=angle*(1-close)+desiredAngle*close;
  camera.zoom=dive.mag+(mag-dive.mag)*u;
  if(t>=1)dive=null;
 }
 camera.far=reach;
 camera.updateProjectionMatrix();
 cameraHeading=viewYaw;
 camera.rotation.set(angle,-viewYaw,0,'YXZ');
 if(riding&&!wide&&!fixed)camera.quaternion.premultiply(grip.renderBasis);
 camera.updateMatrixWorld();
 $('trueScale').hidden=!fixed||wide>0||sensing||first||!$('action').hidden||!$('free').hidden;
 if(!$('trueScale').hidden){
  const d=vec(0,focus*lens,0).add(p).applyMatrix4(camera.matrixWorldInverse);
  const ref=fixedReference*.5,w=innerHeight*.5*ref*mag/max(.001,-d.z)/Math.tan(camera.fov*PI/360);
  $('trueScale').querySelector('i').style.width=w+'px';
  $('sizeCaption').textContent=bodyText(ref)+' · '+num(ref/size,3)+' body '+(size===ref?'length':'lengths');
 }
 const broad=max(sat((lens-12)/180),sat((range-6)/60),sat((p.length()-27)/30),sat((p.y-12)/23));
 // The soil, penny, leaves and nearby objects remain in the scene at
 // every height. Hide only grass physically between the camera and avatar.
 garden.viewDistance(wide?0:min(15,first?.18*sc:camera.position.distanceTo(p)+.095*sc));
 garden.update(clock.value);solids.update();
 outside.update(clock.value,p,camera,range,frame);
 refreshVisibility(camera,renderer,outside.surfaces[10]);
 if(!sensing)light.draw(wide?max(.02,range/3):max(lens**.51,.034),broad,wide||fixed?1750:lens*sizes.fly);
 else {
  camera.updateMatrixWorld();
  const facing=camera.getWorldDirection(vec()),alignment=facing.dot(sun);
  // A directional receptor at body level. Test the line of sight to the sun against each jaw.
  const sensor=p.clone();sensor.y+=sc*(cell?.25:.16);
  const sunRay=new T.Ray(sensor,sun);
  const shade=nearTest(p.x,p.z)&&[-1,1].some(side=>{
   const a=-60+1.22*side;
   return sunRay.intersectsBox(new T.Box3(vec(a-1.18,-4,23.907),vec(a+1.18,-3.79,24.093)))
  });
  const lightPct=6+(shade?5:94)*(.5+.5*alignment)**2;
  $('signal').style.background='radial-gradient(circle at 50% 50%,hsl('+(187-139*lightPct/100)+' 48% '+(13+lightPct*.49)+'%),#061820 80%)';
  $('signalValue').textContent=Math.round(lightPct)+'%';
 }
}

let found=new Set();
try{found=new Set(JSON.parse(localStorage.getItem('smallInfinityExplored')||'[]').filter(i=>sites[i]))}catch{}
const count=()=>$('found').textContent=found.size+'/'+sites.length;
count();
let lastMotion=0,activeUntil=0,moveClock=0;
let timer=0,moveX=0,moveY=0,moveZ=0,look=null,stick=null,liftTouch=null;
function toast(s,ms=2500){
 $('message').textContent=s;$('message').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('message').hidden=true,ms)
}
function resetKeys(){drive.stop();flight.stop();travel.reset();walk=0;autoLift=0;actualSpeed=0;moveClock=performance.now();keys.clear();look=stick=liftTouch=null;moveX=moveZ=moveY=0;$('pad').firstElementChild.style.transform=''}
function cameraUI(){
 const temporary=wide?'Overview':sensing?'Light sensor':groundView?.close?'Inspect':fixed?'Fixed zoom':'';
 const name=temporary||(first?'First person':'Third person');
 const next=temporary?(wide?returnPose?.savedFirst:first):!first;
 const hint=name+' · '+(temporary?'Return':'Switch')+' to '+(next?'first':'third')+' person (V)';
 const button=$('change');
 if(button.getAttribute('aria-label')===hint)return;
 hudText('cameraMode',name);
 button.title=hint;button.setAttribute('aria-label',hint)
}
function toggleView(){
 rested=false;
 if(wide){approach();return}
 if(sensing){sense(false);return}
 if(fixed){setFixed(false);return}
 if(groundView?.close){toggleGroundLook();return}
 if(lookingUp){pitch=basePitch;yaw=baseYaw}
 cancelPan();first=!first;
 pitch=clamp(pitch,-1.3,.27);
 cameraUI()
}
let audio=null,master=null,score=null,musicBus=null,effectsBus=null,sound=false,wind=null;
let quietTimer=0,windAir=false;
const mix={music:26,effects:32,muted:false};
try{
 const saved=JSON.parse(localStorage.getItem('smallInfinityAudio'));
 if(saved){
  for(const k of ['music','effects'])if(Number.isFinite(saved[k]))mix[k]=clamp(Math.round(saved[k]),0,100);
  mix.muted=saved.muted===true;
 }
}catch{}
function saveMix(){
 try{localStorage.setItem('smallInfinityAudio',JSON.stringify(mix))}catch{}
}
function updateSound(){
 const btn=$('sound');
 btn.title=sound?'Mute music and garden sounds':'Play music and garden sounds';
 btn.setAttribute('aria-label',btn.title);
 btn.setAttribute('aria-pressed',String(sound));
 btn.innerHTML=icon(sound?'music':'muted');
 if($('toggleMix'))$('toggleMix').textContent=sound?'Mute all':'Play audio';
 if(!audio)return;
 const now=audio.currentTime;
 musicBus.gain.setTargetAtTime(mix.music*.024,now,.065);
 effectsBus.gain.setTargetAtTime(mix.effects*.009,now,.065);
 master.gain.setTargetAtTime(sound?1:0,now,sound?.22:.032);
}
function soundSettings(){
 const slider=(id,name)=>'<label class="level" for="'+id+'Level"><span>'+name+'</span><input type="range" id="'+id+'Level" min="0" max="100" value="'+mix[id]+'" data-level="'+id+'"><output id="'+id+'Value">'+mix[id]+'%</output></label>';
 return '<section id="mix"><div class="row"><strong>Audio</strong><button id="toggleMix" data-do="audio">'+(sound?'Mute all':'Play audio')+'</button></div>'+slider('music','Music')+slider('effects','Garden')+'</section>';
}
function chime(f=600,vol=.13,len=.55,delay=0){
 if(!sound)return;
 let osc=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;
 osc.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.018);g.gain.exponentialRampToValueAtTime(.0001,t+len);
 osc.connect(g).connect(effectsBus);osc.start(t);osc.stop(t+len+.05)
}
function startAudio(){
 clearTimeout(quietTimer);
 if(!audio){
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return toast('Audio is unavailable in this browser.');
  audio=new AC();master=audio.createGain();master.connect(audio.destination);master.gain.value=0;
  musicBus=audio.createGain();musicBus.gain.value=0;musicBus.connect(master);
  effectsBus=audio.createGain();effectsBus.gain.value=0;effectsBus.connect(master);
  score=createScore(audio,musicBus);score.setMode(mode==='human'?'fly':mode);
  const buf=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate),data=buf.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()-.5;
  const source=audio.createBufferSource(),b=audio.createBiquadFilter(),lfo=audio.createOscillator(),lfoGain=audio.createGain();
  source.buffer=buf;source.loop=true;b.type='lowpass';b.frequency.value=520;
  lfo.frequency.value=.17;lfoGain.gain.value=214;lfo.connect(lfoGain).connect(b.frequency);lfo.start();
  wind=audio.createGain();wind.gain.value=.17;source.connect(b).connect(wind).connect(effectsBus);source.start();
  setInterval(()=>{
   if(sound&&!panel.open&&!document.hidden){
    let f=1850+Math.random()*825;
    chime(f,.028,.15);chime(f*1.23,.023,.18,.14);chime(f*1.14,.022,.21,.35);
   }
  },7700);
 }
 sound=true;updateSound();
 audio.resume().catch(()=>{sound=false;updateSound()});
}
function audioSwitch(){
 mix.muted=sound;saveMix();
 if(sound){
  sound=false;updateSound();
  quietTimer=setTimeout(()=>{if(!sound)audio.suspend()},280);
 }else{
  if(!mix.music&&!mix.effects){mix.music=26;mix.effects=32;saveMix();
   for(const id of ['music','effects'])if($(id+'Level')){
    $(id+'Level').value=mix[id];$(id+'Value').textContent=mix[id]+'%';
   }
  }
  startAudio()
 }
}
// Start only after a genuine gesture. The speaker button handles its own first click.
function unlock(e){
 if(mix.muted||e.target.closest?.('#sound,#toggleMix')||e.metaKey||e.altKey||e.ctrlKey||e.repeat)return;
 if(!sound)startAudio();
 else if(audio.state!=='running')audio.resume().catch(()=>{});
}
document.addEventListener('keydown',unlock,true);
document.addEventListener('pointerdown',unlock,true);
document.addEventListener('touchend',unlock,true);
panel.addEventListener('input',e=>{
 const id=e.target.dataset.level;
 if(!id)return;
 mix[id]=Number(e.target.value);
 $(id+'Value').textContent=mix[id]+'%';
 if(!sound&&mix[id]){mix.muted=false;startAudio()}else updateSound();
 saveMix()
});
updateSound();
function interact(i=inReach){
 if(i<0||i!==inReach||sensing){toast('Move closer to a landmark in camera view.');return}
 const s=sites[i],was=found.has(i);
 activeUntil=performance.now()+([1800,3300,4200,6300,1800][i]||2500);
 found.add(i);count();try{localStorage.setItem('smallInfinityExplored',JSON.stringify([...found]))}catch{}
 if(i>=5)outside.activate(i,clock.value);else garden.interact(i,clock.value);
 if(target<0){target=i;viewControls();updatePlaces()}
 const note=[812,362,718,465,1205,960,235,578,153,173,683,446,659,194][i];
 chime(note);chime(note*1.5,.1,1.2,.12);chime(note*2,.06,1.3,.23);
 const msg=['The drop ripples','The ladybug turns','Pollen takes flight','The seed drifts upward','The penny rings','The key vibrates','The pencil resonates','The mug rings','The wood echoes','Leaves rustle','The beacon is lit','The headlights flash','The house lights switch','The fence vibrates'][i];
 if(i===10)crossed=true;
 toast((!was&&found.size===sites.length?'Every landmark discovered! ':msg+'  ·  ')+measureMM(s.size)+' ≈ '+human(s.size),3000)
}
function bodyView(){
 leaveGroundView(true);cancelPan();dive=null;scaleEase=null;
 if(wide&&returnPose){
  const {savedYaw,savedPitch,savedFirst,savedZoom}=returnPose;
  yaw=savedYaw;pitch=savedPitch;first=savedFirst;zoom=savedZoom;
 }else{first=false;zoom=2.37}
 wide=0;frame=-1;viewAnchor=null;returnPose=null;rested=false;
 viewControls()
}
function overview(d,idx=-1){
 leaveGroundView();
 if(lookingUp||pan){yaw=baseYaw;pitch=basePitch}
 cancelPan();dive=null;scaleEase=null;if(fixed)setFixed(false);
 if(sensing)sense(false);
 if(!d)return bodyView();
 if(!wide)returnPose={savedYaw:yaw,savedPitch:pitch,savedFirst:first,savedZoom:zoom};
 frame=idx;settling=false;first=false;wide=d;viewAnchor=null;rested=false;
 pitch=-.66;
 if(idx>=0){
  let a=sites[idx].p.clone();
  if(idx===5)a.set(65.5,-3,48);
  if(idx===6)a.set(58,-1.5,-57);
  if(idx===7)a.set(-135,35,-105);
  if(idx===8)a.set(0,385,-2600);
  if(idx===9)a.set(3800,6900,-5400);
  if(idx===10)a.set(-60,-4,23);
  if(sites[idx].center)a.set(...sites[idx].center);
  viewAnchor=a.sub(p);pitch=idx===9?-.187:idx===8?-.36:idx===7?-.32:-.78;
  yaw=idx===8?.47:idx===7?-.23:idx===9?-.24:0;
  if(sites[idx].center){pitch=sites[idx].pitch;yaw=sites[idx].yaw}

 }
 viewControls()
}
function pullback(){
 run=null;cancelTrip();
 if(atFeet()&&target>=4){
  const k=target;overview(k===4?29:sites[k].wide,k);return
 }
 if(wide){approach();return}
 if(scenic(target)&&p.distanceTo(sites[target].p)<sites[target].wide*.55){
  overview(sites[target].wide,target);return
 }
 overview(levels.find(k=>k>zoom*size/sizes.fly*1.06)||levels.at(-1))
}
function sense(on){
 if(on){run=null;cancelTrip();bodyView();face(drive.yaw)}
 sensing=on;$('signal').hidden=!on;$('sense').classList.toggle('on',on);
 $('sense').querySelector('span').textContent=on?'Camera':'Sense';
 $('sense').setAttribute('aria-pressed',on);
 $('atlasDock').hidden=on;rested=false;
}
function radius(){return size*(mode==='cell'?.5:mode==='crawl'?99/676:mode==='human'?.108:.25)}
function isInSlit(){return abs(p.z-24)<.093+radius()&&abs(p.x+60)<.33&&p.y< -3.79}
function journeyUI(){
 const running=trip&&!trip.paused;
 const to=trip?trip.to:size<=sizes.cell*1.000001?sizes.human:sizes.cell;
 const seconds=trip?trip.duration-trip.t:rideDuration(size,to);
 const label=running?'Pause':trip?'Resume':to===sizes.human?'Grow to human':'Shrink to cell';
 if($('journeyText').textContent!==label){
  $('journeyText').textContent=label;
  $('playShape').setAttribute('d',running?'M4 3h4v14H4zM12 3h4v14h-4z':'M5 3L16 10L5 17Z');
 }
 $('journeyTime').textContent=Math.ceil(seconds)+' s';
 $('journey').classList.toggle('running',!!running);
 $('journey').toggleAttribute('data-trip',!!trip);
 $('journey').style.setProperty('--elapsed',(trip?trip.t/trip.duration*100:0)+'%');
}
function cancelTrip(){
 if(!trip)return;
 trip=null;journeyUI()
}
function journeySwitch(){
 if(pendingGrowth)clearBlock();
 if(trip){
  trip.paused=!trip.paused;
  resetKeys();trip.last=performance.now();journeyUI();rested=false;return
 }
 if(sensing)sense(false);
 if(wide)bodyView();
 if(groundView)groundView.close=false;
 if(target>=0&&!atFeet())faceLandmark();
 if(lookingUp||pan){pitch=basePitch;yaw=baseYaw}cancelPan();
 if(fixed)setFixed(false);
 dive=null;scaleEase=null;run=null;
 if(air){p.y=surface(p.x,p.z,p.y+.000001);air=false;toast('Landed under your current position.')}
 resetKeys();clearBlock();togglePlaces(false);
 const to=size<=sizes.cell*1.000001?sizes.human:sizes.cell;
 trip={from:size,to,duration:rideDuration(size,to),t:0,paused:false,last:performance.now()};
 journeyUI();rested=false
}
function journeyStep(now){
 if(!trip||trip.paused)return;
 const dt=Math.max(0,(now-trip.last)/1000);
 trip.last=now;
 trip.t=min(trip.duration,trip.t+dt);
 const mm=sizeDuring(trip.from,trip.to,trip.t,trip.duration);
 const success=resizeHere(shapeFor(mm),mm);
 if(!success&&trip.to===sizes.human&&closeStarts[target])offerGrowth('human',sizes.human);
 if(!success||trip.t>=trip.duration)trip=null;
 if(!groundView&&atFeet()&&trip?.to===sizes.human)groundLook(target);
 if(groundView&&size<260)focusAfterResize()
 sizeUI()
}
function sizeUI(){
 score?.setMode(mode==='human'?'fly':mode);
 $('bodyRange').value=toSlider(size);
 $('bodyRange').style.setProperty('--v',Number($('bodyRange').value)/2+'%');
 $('bodyNumber').textContent=bodyText(size);
 $('bodyRange').setAttribute('aria-valuetext',bodyText(size));
 // The bacterium shares cell movement but has a distinct preset and icon.
 const selected=mode==='cell'&&size===sizes.micro?'micro':mode;
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===selected));
 for(const id of ['rise','fall','ascend'])$(id).hidden=mode!=='fly';
 $('rate').querySelector('span').textContent=num(pace)+'×';$('rate').classList.toggle('activeRate',pace!==1);
 journeyUI();
}
function resizeHere(next,mm){
 // On solid ground changing size never changes the world position or counts
 // as travel. If there isn't room to grow, keep the last size that fits.
 const old=mode,oldSize=size;
 mode=next;size=clamp(mm,sizes.micro,sizes.human);
 const r=radius();
 let obstruction=false;
 if(old==='crawl'&&grip.active&&next!=='crawl'){
  // Keep the foot point when possible. A flier lets go into the air,
  // while an animal without adhesion needs support below its feet.
  const spot=p.clone();
  const landing=(k)=>{
   spot.copy(p).addScaledVector(grip.up,k);
   const floor=surface(spot.x,spot.z,spot.y+.0001);
   spot.y=next==='fly'?max(spot.y,floor):floor;
   return solids.fits(spot.x,spot.y,spot.z,r,next,size)
  };
  if(!landing(0)&&!landing(r+.003)&&!landing(r+.35)&&!landing(r+1.8)){
   mode=old;size=oldSize;toast('No room to let go here. Back up or press B to move clear.');return false
  }
  if(spot.y<p.y-.01&&!trip)toast('Landed on the surface below. Trip unchanged.');
  p.copy(spot);air=next==='fly'&&p.y>surface(p.x,p.z,p.y+.0001)+.0001;
  const a=grip.direction(drive.yaw);grip.reset();face(a)
 }else if(size>oldSize&&!(old==='crawl'&&next==='crawl'&&grip.active)){
  const foot=air&&next!=='fly'?surface(p.x,p.z,p.y+.0000001):p.y;
  obstruction=!solids.fits(p.x,foot,p.z,r,next,size);
 }
 if(obstruction){
  mode=old;size=oldSize;
  toast('Too little room to grow here. Move into open space.');return false
 }
 if(next!=='crawl')grip.reset();
 return true
}
function transform(next,mm=sizes[next],fromSlider=false){
 cancelTrip();run=null;autoLift=0;
 if(lookingUp||pan){pitch=basePitch;yaw=baseYaw}cancelPan();
 if(sensing)sense(false);
 if(wide||target>=0)$('message').hidden=true;
 drive.stop();flight.stop();travel.reset();walk=0;actualSpeed=0;
 const enteringFlight=next==='fly'&&mode!=='fly';
 const refocus=!fromSlider||next!==mode||size>=260&&mm<260;
 if(pendingGrowth)clearBlock();
 const implicit=grip.active?grip.id:(target<0&&!mark.hidden?marked:-1);
 if(lesson&&next!==mode&&next!=='cell')pace=1;
 if(wide)bodyView();
 if(fixed&&(!fromSlider||mm>fixedReference*sizes.fly||sightRange(mm)<fixedReference*zoom*2))setFixed(false);
 const prev=mm<260&&groundView?.progress>.9?min(viewScale(),max(112,sites[groundView.i].size*2.9)/zoom):viewScale();
 dive=null;scaleEase=null;
 const airborne=air;
 const success=resizeHere(next,mm);
 if(!success){
  if(!fromSlider&&closeStarts[target]&&mm>size)offerGrowth(next,mm);
  sizeUI();return
 }
 if(implicit>=0&&sites[implicit]){target=implicit;updatePlaces()}
 if(groundView)groundView.close=false;
 if(enteringFlight&&!fromSlider&&pace===10&&onStepVisit)pace=1;
 if(!fixed&&!fromSlider)easeScale(prev,Math.min(825,280+90*abs(Math.log(prev/(size/sizes.fly)))));
 viewControls();
 if(mode!=='fly'&&airborne){
  const start=p.y;p.y=surface(p.x,p.z,p.y+.0000001);air=false;
  if(start-p.y>.02)toast('Landed on the surface below. Trip unchanged.');
  // As in resizeHere, a human can step over a low object beside the feet.
  if((mode!=='human'||blocked(p.x,p.y+size*.115,p.z,radius()))&&!restore(p,radius(),false,surface,blocked))stepAway();
 }
 if(refocus)focusAfterResize();
 else if(atFeet()&&!groundView)groundLook(target);
 if(isInSlit()&&abs(p.x+60)+radius()>.04){
  p.z=24+(p.z<24?-1:1)*(.094+radius());toast('Too wide for the slit. Moved to its nearest edge.')
 }
 clearBlock();
 if(!wide&&!fromSlider&&mode==='cell'&&!lesson&&!scenic(target))toast(bodyText(size)+(size===.001?' · Bacterial scale':' cell · 1/50 the length of a fairyfly'),2450);
 if(!wide&&!fromSlider&&mode==='crawl'&&!lesson)toast('Keep moving into a surface to climb. Back up to descend.',2400);
 sizeUI();rested=false;lastMotion=performance.now();moveClock=performance.now();
}
function changeSize(value){
 const mm=fromSlider(value);
 if(wide)bodyView();
 const next=lesson&&mm<=.5&&mode!=='human'?mode:shapeFor(mm);
 transform(next,mm,true)
}
const picker=makeSpeedPicker({
 read:()=>pace,
 change:value=>{
  if(run)return;
  advance(performance.now());
  pace=value;sizeUI();rested=false;lastMotion=performance.now()
 }
});
function rate(event){
 if(run){
  event.preventDefault();toast(touchUI.matches?'Flight test uses real time.':'Flight test uses real time. Hold Shift to boost.');return
 }
 togglePlaces(false)
}
function goToStep(){
 if(onStepVisit){goto(12);return}
 const eyes=first;
 cancelTrip();cancelPan();resetKeys();clearBlock();bodyView();
 grip.reset();air=false;first=eyes;onStepVisit=true;face(mode==='crawl'?0:.51);pitch=mode==='crawl'?-.15:.045;
 // Move only on this explicit jump. The step and this speck of mortar
 // stay at these coordinates through all subsequent size changes.
 p.set(-6400,-5,-7300+min(160,size*(mode==='crawl'?7:14)));
 lastSafe.copy(p);lastMotion=performance.now();$('message').hidden=true
}
function contextAction(){
 if(stepShortcut&&!$('action').hidden)goToStep();else interact()
}
// Jumping is explicit. A body change never uses a new landing point.
const closeStarts={8:[620,-1973,0],9:[3900,-4681,0],11:[carX-1360,carZ+854,0],12:[-6400,-7296,0],13:[9600,1164,0]};
function goto(i,leafShortcut=false,closer=false){
 grip.reset();
 leaveGroundView(true);cancelTrip();run=null;onStepVisit=false;stepShortcut=false;
 const tinyArrival=leafShortcut&&mode==='human'&&i===0;
 if(tinyArrival){mode='fly';size=sizes.fly;sizeUI()}
 const keepEyes=wide?returnPose?.savedFirst:first;
 if(sensing)sense(false);if(fixed)setFixed(false);bodyView();first=!!keepEyes;lesson=i===10;crossed=false;blockType='';
 let [x,z,theta,h]=sites[i].start;
 const standing=smallLandmark(i)&&size>=260;
 const local=closeStarts[i]&&(closer||size<=.057||mode==='fly'&&[8,9,11,13].includes(i));
 if(local){
  [x,z,theta]=closeStarts[i];
  if(mode==='fly'&&i===11){z=carZ+882;h=31}
 }else if(mode==='crawl'){
  const curb={8:[620,-2034],9:[3900,-4600],11:[carStartX+865,carZ+890],13:[9600,1163]};
  if(curb[i]){[x,z]=curb[i];theta=0}
 }
 if(i===8&&mode==='human'&&size>300)z=-1400;
 if(mode!=='fly')h=undefined;
 target=i;zoom=2.37;
 p.set(x,h??surface(x,z,i===10?-4:i>=5?-5:i===4?-4.2:undefined),z);face(theta);air=h!==undefined;
 faceLandmark();
 if(standing){pitch=-.32;groundLook(i)}
 $('message').hidden=true;togglePlaces(false);updatePlaces();
 viewControls();
 if(lesson){air=false;pace=1;transform('crawl');$('cross').innerHTML=icon('gate')+'Restart test';}
 else $('cross').innerHTML=icon('gate')+'Try the crossing';

 resetKeys();clearBlock();lastSafe.copy(p);if(panel.open)panel.close();
 if(tinyArrival)toast((i===0?'Leaf':sites[i].name)+' · Switched to fairyfly scale',2200);
 else if(!lesson&&!wide&&mode!=='human'&&!scenic(i))toast(i===0?'Back on the leaf':sites[i].name+'  ·  '+measureMM(sites[i].size)+' ≈ '+human(sites[i].size));
}
let lastSafe=p.clone();
let pendingGrowth=null;
function clearBlock(){
 blockType='';$('free').hidden=true;
 if(pendingGrowth){pendingGrowth=null;$('free').innerHTML='Move clear <kbd>B</kbd>'}
}
function offerGrowth(next,mm){
 pendingGrowth={next,mm,i:target};lastBlock=performance.now();
 $('free').hidden=false;
 const name=next==='human'?'Human':next==='fly'?'Fly':next==='crawl'?'Beetle':'Cell';
 $('free').innerHTML='Jump to '+shortNames[target]+' viewpoint as '+name+' <kbd>B</kbd>';
 toast('Too little room to grow at this spot.',2800)
}
function recover(){
 if(!pendingGrowth||pendingGrowth.i!==target)return stepAway();
 const {next,mm,i}=pendingGrowth;
 mode=next;size=mm;sizeUI();goto(i);
 toast('Moved to the '+shortNames[i]+' viewpoint. Trip unchanged.')
}
function stepAway(){
 grip.reset();rig.reset();
 leaveGroundView(true);cancelTrip();run=null;cancelPan();
 resetKeys();clearBlock();
 if(wide)bodyView();
 if(sensing)sense(false);
 if(p.x>=-33&&p.x<=149&&abs(p.z+57)<5){
  const side=p.z>=-57?1:-1;p.z=-57+side*4.6;p.y=surface(p.x,p.z);face(side>0?PI:0);
 }else{
  const ox=p.x,oz=p.z;
  if(!grip.active&&lastSafe.distanceTo(p)>max(.001,size))p.copy(lastSafe);
  else{
   // If the current position was itself the last valid sample, try
   // backing up before looking for a clear point to either side.
   for(const delta of [0,-PI/4,PI/4,-PI/2,PI/2,PI]){
    const a=drive.yaw+delta,d=max(.025,size*3);
    const x=ox-d*sin(a),z=oz+d*cos(a),floor=surface(x,z,p.y+size*.69);
    const y=air?max(p.y,floor):floor;
    if(hypot(x,z)<20000&&!blocked(x,y,z,radius())&&(air||abs(y-p.y)<size*1.5)){
     p.set(x,y,z);break
    }
   }
  }
  face(Math.atan2(p.x-ox,oz-p.z)||0);
  if(!restore(p,radius(),mode==='fly',surface,blocked)){p.set(0,surface(0,4),4);face(0)}
 }
 if(mode!=='fly')p.y=surface(p.x,p.z,p.y+.0001);
 air=mode==='fly'&&p.y>surface(p.x,p.z,p.y+.0001)+.0001;
 pitch=-.06;rested=false;lastMotion=performance.now();pace=1;sizeUI();
 toast('Moved to clear ground. Trip unchanged.')
}
function hint(type){
 if(pendingGrowth)clearBlock();
 if(blockType===type&&performance.now()-lastBlock<3000)return;
 blockType=type;lastBlock=performance.now();if(!['surface','tree','wall','rim','slit'].includes(type))$('free').hidden=false;
 const text={edge:'No connected surface. Switch to Fairyfly and rise.',slit:'The slit is 3.1 thou wide. Try a smaller body or fly over it.',wall:mode==='fly'?'Surface reached · Back up or rise with Space':'Surface reached · Back up or turn',tree:mode==='fly'?'At the bark · Back up, rise or choose Beetle':'At the bark · Choose Beetle to climb',rim:mode==='fly'?(air?'Rise above the rim.':'Choose Take off to clear the rim.'):'A raised edge blocks this path. Try flying.',limit:'World boundary. Turn around or pick a landmark.',surface:'Surface travel only. Switch to Fly to leave the ground.'};
 toast(text[type]||text.wall,2250)
}
function advance(t){
 // A slow render must not slow a real-time flight. Use small physics
 // substeps for the full interval. Blur and visibility changes reset the clock.
 const dt=clamp((t-moveClock)/1000,0,run?30:3);moveClock=t;
 if(!dt)return;
 if(keys.size||moveX||moveZ||moveY||drive.active)lastMotion=t;
 const n=Math.ceil(dt/.012);for(let i=0;i<n;i++)move(dt/n);
}
function move(dt){
 const held=k=>keys.has(k)?1:0;
 const f=max(held('KeyW'),held('ArrowUp'))-max(held('KeyS'),held('ArrowDown'))+moveZ;
 const steer=max(held('KeyD'),held('ArrowRight'))-max(held('KeyA'),held('ArrowLeft'))+moveX;
 let rise=clamp(held('Space')-held('KeyC')-held('ControlLeft')+moveY,-1,1);
 if(trip&&(rise||steer||f))cancelTrip();
 if(groundView&&(rise||steer||f))leaveGroundView();
 const assisting=autoLift>0;
 if(assisting){if(!rise)rise=1;autoLift=max(0,autoLift-dt)}
 if(mode!=='fly'&&rise){hint('surface');rise=0}
 const boost=!!(held('ShiftLeft')||held('ShiftRight'));
 const lifting=mode==='fly'&&(air||rise>0);
 const mult=travel.step(dt,pace*(boost&&!lifting?2:1));
 if((f||steer||rise)&&(pan||lookingUp)){
  cancelPan();pitch=basePitch;follow=true;freeUntil=0
 }
 drive.step(dt,f,steer,rise,air,mult);
 if(mode==='fly'&&(air||rise>0))flight.step(dt,f,rise,boost);
 else flight.stop();
 if(run&&(steer||f<0||rise))run=null;
 if(run&&(f||run.time))run.time+=dt;
 // Free look is independent of the travel direction. Ease back behind the body
 // when steering or traveling, leaving a stationary inspection view undisturbed.
 if(!look&&!wide){
  if((steer||f||rise)&&moveClock>=freeUntil)follow=true;
  if(follow){
   const gap=angleDiff(drive.yaw,yaw);
   const step=clamp(gap*(1-Math.exp(-dt*(first||sensing?20:8.8))),-4.4*dt,4.4*dt);
   settling=abs(gap)>.00035;
   yaw=settling?yaw+step:drive.yaw;
  }
 }
 const pivot=abs(drive.turn)*.48;
 if(!drive.forward&&!drive.lift){walk=air?0:pivot;actualSpeed=0;return}
 if(dive)dive=null;
 if(wide)bodyView();
 if(drive.lift>0)air=true;
 const flying=mode==='fly'&&air;
 const gap=flying?clearance(mult>1?Infinity:105):Infinity;
 const fine=precisionAt(gap),effective=flying?flightPace(mult,gap,flight.accelerator):mult;
 if(flying)flight.rates(dt,size,fine);
 const velocity=(flying?flight.hRate:groundSpeed(mode,size))*effective;
 const dx=drive.dx*dt*velocity,dz=drive.dz*dt*velocity,dy=flying?dt*drive.lift*flight.vRate*(assisting?1:effective):0;
 // Step through fast-forward travel in world units so walls still stop a walker.
 let length=hypot(dx,dy,dz),moved=0,left=length;
 while(left>1e-8){
  const local=nearTest(p.x,p.z)||p.length()<43;
  const stepH=size*(mode==='human'?.115:mode==='fly'?.44:.69);
  let step=min(left,local?.035:p.length()<220?.21:p.length()<4000?5:24);
  // A walker can follow a long continuous incline even at fast-forward
  // speed. Shorten the stride only if the support layer changes too far.
  if(!air&&mode!=='crawl'&&step>size*.38){
   while(step>size*.38){
    const floor=surface(p.x+dx*step/length,p.z+dz*step/length,p.y+stepH);
    if(abs(floor-p.y)<=stepH)break;
    step*=.5
   }
  }
  if(mode==='crawl'){
   const arc=grip.step(p,dx,dz,step,size);
   if(arc!==null){
    if(!arc){hint('edge');break}
    moved+=arc;left-=arc;
    continue
   }
  }
  const q=step/length;
  let x=p.x+dx*q,z=p.z+dz*q,y=min(19000,p.y+dy*q);
  if(run&&x>=carEndX){x=carEndX;left=step}
  if(hypot(x,z)>20000){hint('limit');break}
  const hit=solids.solve(p,x,y,z,air,radius(),stepH,mode,size);
  const d=p.distanceTo(hit.position);
  moved+=d;p.copy(hit.position);left-=step;
  if(hit.air&&!air)toast('Gliding  ·  Descend to land',1600);
  const landed=air&&!hit.air;
  air=hit.air;
  if(hit.edge){hint('edge');break}
  if(hit.wall>=0){
   if(d<1e-8&&!(target===hit.wall&&target>=5&&size<5&&target!==10))hint(hit.wall===9?'tree':hit.wall===10?'slit':hit.wall===4?'rim':'wall');
   break
  }
  if(landed||d<1e-9)break
 }
 if(mode==='crawl'){
  const da=grip.flatten();if(da){drive.yaw+=da;yaw+=da;rig.rotate(da)}
 }
 actualSpeed=moved/max(.000001,dt);
 if(run&&p.x>=carEndX){
  const elapsed=run.time;
  run=null;resetKeys();toast('Car length · 14.6 ft in '+num(elapsed,3)+' s',4500)
 }
 if(moved>1e-7){
  dist+=moved;tripMeters+=voyages.add(moved);
  if(!grip.active&&lastSafe.distanceTo(p)>max(size*3,1)&&!blocked(p.x,p.y,p.z,max(.26,radius()*2)))lastSafe.copy(p);
  if(performance.now()-lastBlock>400)clearBlock();
 }
 walk=air?0:max(pivot,sat(moved/max(.00001,dt)/max(.001,velocity)));
 if(wind&&windAir!==air){windAir=air;wind.gain.setTargetAtTime(air?.26:.17,audio.currentTime,.2)}
 if(lesson&&!nearTest(p.x,p.z)){lesson=false;$('cross').innerHTML=icon('gate')+'Try the crossing'}
}

const compassPoints=['N','NE','E','SE','S','SW','W','NW'];
for(let i=-36;i<109;i++){
 const a=i*5,left=a*2.68;
 $('marks').insertAdjacentHTML('beforeend','<i style="left:'+left+'px" class="'+(i%3?'':'long')+'"></i>'+(i%9?'':'<span style="left:'+left+'px" class="'+(i%18?'':'major')+'">'+compassPoints[(i/9+8)%8]+'</span>'))
}


const compassYaw=(a,view=false)=>mode==='crawl'&&(grip.active||grip.tilted)?grip.direction(a,view):a;
const atlas=makeAtlas({sites,p,drive:{get yaw(){return compassYaw(drive.yaw)}},current:()=>({size,target,yaw:compassYaw(cameraHeading,true)}),measureMM,meters,num,timeStr,bodyText});
const chapters=[
 ['house','Shrink beside the house','Start at human height. Watch the step slip beyond sight over 18 seconds.'],
 ['scale','Find the Moon in the garden','See why a 1.4 mi trip to a lighthouse is like a lunar journey for a cell.'],
 ['penny','Look for the penny','Stand by the rim. Choose Inspect, then Fairyfly to see the same spot from the ground.'],
 ['gate','Cross a gap','Climb over the copper, squeeze through as a cell or fly across the gap.'],
 ['wings','Race the car length','Take off beside a parked car. Move forward to time a 14.6 ft flight.'],
 ['eye','Navigate by light','Turn as a single cell and find the brightest direction using one reading.'],
 ['house','Climb the porch steps','Hold forward as a beetle at 10× speed. Follow the brick up and over each edge.'],
 ['distance','Space journeys','Compare the Moon, Mars and a star. Change bodies and see how far the same walk takes you.']
];
const intro=makeIntro({
 resetAtHouse(replay){
  if(!replay)return p.distanceTo(sites[12].p);
  // Set human size before picking a landing spot. Small bodies normally
  // arrive at the lip of the step instead of the human starting point.
  picker.close();bodyView();
  mode='human';size=sizes.human;first=false;pace=1;
  goto(12);sizeUI();
  return p.distanceTo(sites[12].p)
 },
 toggleJourney(elapsed=0){
  journeySwitch();
  if(elapsed>0){
   // Reconstruct the saved frame with the same easing and body presets
   // as the live journey, without counting time spent away from it.
   trip.t=elapsed;journeyStep(trip.last)
  }
  return {size,trip}
 },
 endJourney(){cancelTrip();resetKeys();rested=false},
 showMap(){open('map','intro')},
 onSaved(){toast(touchUI.matches?'Intro saved · Resume from Menu':'Intro saved · Resume from Explore',3200)}
});
let nextChapter=0;
function tourMenu(){
 return '<div id="tour"><div class="label">Guided exploration</div><h2>From the doorstep to the stars</h2><p>Follow the path or start anywhere. Return here with Explore.</p>'+
  '<div class="introChoices">'+(intro.canResume()?btn('resumeIntro','Resume intro','primary'):'')+
  '<button data-do="intro">'+icon('house')+'Replay intro</button></div>'+
 chapters.map(([symbol,title,tip],i)=>'<button class="chapter" data-do="tour'+i+'" '+(nextChapter===i?'aria-current="step"':'')+'><span class="chapterNum">'+(i+1)+'</span>'+icon(symbol)+'<span><b>'+title+'</b><small>'+tip+'</small></span><i>›</i></button>').join('')+'</div>'
}
function beginChapter(i){
 nextChapter=(i+1)%chapters.length;
 if(i===1)return open('map','moon');
 panel.close();
 if(i===7)return voyages.open();
 leaveGroundView(true);if(wide)bodyView();
 first=false;pace=1;zoom=2.37;sizeUI();
 if(i===6){
  goto(12);transform('crawl');first=false;goToStep();pace=10;sizeUI();
  toast('Move forward to climb. Back up to descend.',2300);return
 }
 if(i===3)return goto(10);
 if(i===4){run=null;return $('carRun').click()}
 if(i===5){goto(12);transform('cell');sense(true);return}
 goto(12);transform('human');scaleEase=null;
 if(i===0){pitch=.065;journeySwitch()}
 if(i===2)goto(4)
}

function experiment(){
 const w=radius()*2000,position=p.z-25;
 if(crossed)return ['Crossing complete','Try changing one variable and repeating the trip.'];
 if(mode==='crawl'&&position>-1.25)return ['Climb over the barrier','Keep moving forward. The beetle can grip the copper.'];
 if(position>-1.25&&p.y< -3.78){
  return [w>80?'Too wide for the 3.1 thou slit':'You fit through the 3.1 thou slit',w>80?'Shrink or fly above the copper barrier.':'Stay centered and move forward.'];
 }
 if(position>-3.02)return ['39.4 thou gap · '+bodies(1)+' body lengths',mode==='fly'?'Fly forward across the gap.':mode==='crawl'?'Follow the edge down or fly across.':'No surface ahead. Choose Fairyfly and rise.'];
 return ['Across the gap','Approach the golden beacon to light it.'];
}
function hudText(id,value){
 const node=$(id);
 if(node.textContent!==value)node.textContent=value
}
function hud(){
 cameraUI();
 let heading=(compassYaw(cameraHeading,true)*180/PI%360+360)%360;
 $('marks').style.transform='translateX('+(-heading*2.68)+'px)';
 const [traveled,unit]=imperial(dist);
 hudText('total',traveled);
 hudText('tripUnit',unit);
 hudText('humanDist',meters(tripMeters));
 hudText('flyLabel',air?'Up':'Fly');$('descend').hidden=!air||mode!=='fly';
 $('flightPanel').hidden=mode!=='fly'||!!wide||!!trip||sensing;
 $('takeoff').hidden=air;
 hudText('gait',air?(actualSpeed>0?(precision()>.98&&flight.accelerator<.1?'Precision':'Flying'):'Hovering'):(actualSpeed>0?'Walking':'Walk speed'));
 hudText('velocity',actualSpeed>0?speedText(actualSpeed):air?speedText(0):speedText(speed()*pace));
 $('carTools').hidden=target!==11||!!trip||sensing;
 $('roof').hidden=!!run||mode!=='fly';
 hudText('carRun',run?'End flight test':mode==='fly'?'Fly length':'Fly the car length');
 const reach=sightRange(size);
 let best=Infinity,visible=-1,close=-1,closestScore=Infinity;
 for(let i=0;i<sites.length;i++){
  let s=sites[i],range=p.distanceTo(s.p),score=range-s.r;
  if(range>reach&&i!==target)continue;
  let allowance=i===10?max(.025,size*.7):max(.12,min(size*2.32,1.16));
  if(score<allowance&&score<closestScore&&(i!==4||abs(p.y-s.p.y)<2.8)){close=i;closestScore=score}
  const proj=s.p.clone().project(camera);
  if((target===i||target===-1&&score<best&&range<13.25&&abs(proj.x)<.9&&abs(proj.y)<.98&&proj.z<1)&&score<best){best=score;visible=i}
 }
 const ground=atFeet();
 if(ground&&p.distanceTo(centreOf(target))<=size*.55)close=target;
 const distance=target>=0?focusPoint(target,targetPoint):Infinity;
 const distant=target>=0&&!wide&&distance>reach;
 if(!wide&&target>=5&&target!==10&&size<260){
  if(!distant&&distance<max(.12,size*2.32))close=target;
  else if(close===target)close=-1
 }
 if(distant&&close===target)close=-1;
 $('upLook').hidden=wide>0||sensing||grip.active||target<0||!!trip||!!run||lesson;
 const aimAgain=!scenic(target)||size<260&&smallLandmark(target)||turnedAway();
 const upLabel=ground?(groundView?.close?'Back to body':'Inspect'):lookingUp?'Look ahead':distant?'Jump closer':aimAgain?'Face '+shortNames[target]:'Look up';
 $('upLook').title=upLabel+' (U)';
 if($('upLook').textContent!==upLabel)$('upLook').textContent=upLabel;
 stepShortcut=target===12&&!distant&&!wide&&!fixed&&!dive&&!trip&&!sensing&&(onStepVisit||size<=25&&distance<=850&&distance>size*25);
 inReach=close;
 $('action').hidden=!stepShortcut&&(close<0||sensing||!!dive||!!trip||(wide>0&&frame!==close));
 const actionKey=stepShortcut?(onStepVisit?'path':'step'):String(close);
 if(!$('action').hidden&&$('action').dataset.id!==actionKey){
  const prompt=stepShortcut?(onStepVisit?'Back to path':'Jump to first step'):sites[close].act;
  $('action').innerHTML='<kbd>E</kbd>'+prompt;$('action').dataset.id=actionKey
 }
 const focusRing=$('focusRing');
 focusRing.hidden=!ground||!!trip||!!dive||!!groundView?.close;
 if(!focusRing.hidden){
  const point=centreOf(target),q=point.clone().project(camera);
  const pixels=sites[target].size*camera.zoom*innerHeight/(2*Math.tan(camera.fov*PI/360)*max(.01,-point.applyMatrix4(camera.matrixWorldInverse).z));
  focusRing.hidden=abs(q.x)>.95||abs(q.y)>.86||abs(q.z)>1||pixels>140;
  const box=max(37,pixels*(target===7?1.68:1.12)+23);
  focusRing.style.width=box+'px';focusRing.style.height=(target===6?max(38,box*.44):box)+'px';
  focusRing.style.left=(.5+q.x*.5)*100+'%';focusRing.style.top=(.5-q.y*.5)*100+'%'
 }
 mark.hidden=ground||distant||visible<0||!!trip||!!run||sensing||wide>0||lookingUp||!!pan||(scenic(visible)&&inReach===visible);
 if(!mark.hidden){
  let s=sites[visible],q=s.p.clone();
  if(visible===target&&target>=5&&target!==10&&size<260){q.copy(targetPoint);q.y+=min(size*1.8,distance*.08)}
  else q.y+=s.offset*.73;
  q.project(camera);
  const rawX=(q.x*.5+.5)*innerWidth,rawY=(-q.y*.5+.5)*innerHeight;
  const h=innerHeight,w=innerWidth,edge=q.z>1||rawX<95||rawX>w-95||rawY<140||rawY>h*.79;
  let x=clamp(rawX,115,w-115),y=clamp(rawY,min(195,h*.44),h*.73);
  if(q.z>1){x=sin(Math.atan2(s.p.x-p.x,p.z-s.p.z)-yaw)>0?w-115:115;y=h*.49}
  if((edge&&target<0&&(w>680||abs(q.x)>.95))||p.distanceTo(s.p)<.55*size/.5)mark.hidden=true;
  mark.classList.toggle('far',edge);
  if(!first&&abs(x-w*.5)<w*.155&&y>h*.52)y=h*.50;
  if(w<780&&y>h*.57)y=h*.53;
  if(w<780)y=max(y,target!==-1||lesson?min(347,h*.47):min(291,h*.42));
  if(y<340&&x<350&&w>780)y=340;
  if(lesson||w<520&&target>=0||dive||x<320&&y<440&&w>780||w<780&&target<0&&y<345)mark.hidden=true;
  mark.style.left=x+'px';mark.style.top=y+'px';
  hudText('mName',s.name);
  const separation=visible===target?distance:p.distanceTo(s.p);
  hudText('mRange',separation<.000001?'In reach':measureMM(separation));marked=visible
 }
 const tag=$('readout'),loc=$('locate');
 const portraitFence=!wide&&target===13&&camera.aspect<.85&&innerWidth<=780;
 tag.classList.toggle('portraitFence',portraitFence);
 tag.classList.toggle('houseView',target===12&&!wide&&!first&&mode==='human'&&size>500);
 let locate=!!wide||((fixed||scaleEase&&viewScale()>size/sizes.fly*4)&&!first&&size<.035);
 loc.hidden=!locate||sensing;
 if(locate&&!sensing){
  loc.classList.toggle('microPin',!wide);
  let q=p.clone();if(!wide)q.y+=size*(mode==='cell'?.5:.29);
  q.project(camera);loc.hidden=abs(q.x)>.93||abs(q.y)>.94||q.z>1;
  loc.style.left=((q.x*.5+.5)*100)+'%';loc.style.top=((.5-q.y*.5)*100)+'%';
 }
 tag.hidden=sensing||(!grip.active&&!lesson&&target<0&&!wide);
 if(!tag.hidden){
  let label,details;
  if(grip.active&&!wide){
   const up=grip.up,which=up.y<-.7?'Underneath':up.y>.97?'On top':up.y>.3?'On a slope':'Climbing';
   const object=grip.id===12&&p.z>-9100?'Porch steps':sites[grip.id]?.name||'Standing person';
   label=object+' · '+which;
   const altitude=max(0,p.y+5);
   details=measureMM(altitude)+' above ground · like '+human(altitude)+' high'
  }
  else if(lesson){[label,details]=experiment()}
  else if(run){
   label='Car length · '+num(clamp(p.x-carStartX,0,4450)/foot)+' of '+measureMM(4450);
   details=run.time?run.time.toFixed(1)+' s · '+speedText(actualSpeed):touchUI.matches?'Push forward to fly':'Hold W to fly · Shift to boost'
  }
  else if(scenic(frame)||frame===4){
   let s=sites[frame];
   label='Overview · '+s.name+' · '+measureMM(s.size)+(frame===4?' across':s.unit.toLowerCase().includes('height')?' tall':' long');
   details=human(s.size)+' equivalent · '+bodies(s.size)+' body lengths';
  }else if(target>=0){
   let s=sites[target],d=distance;
   if(ground){
    label=s.name+' · '+measureMM(s.size);
    details=groundView?.close?'Select a smaller body to shrink here':'Inspect or change body to see it up close'
   }else if(overCarRoof()&&size<5){
    const h=surface(p.x,p.z,p.y);
    const clearance=max(0,p.y-h);
    label=air?'Above car roof · '+measureMM(clearance):'On car roof · '+measureMM(p.y+5)+' high';
    details=air?landHint():bodies(p.y+5)+' body lengths above ground'
   }else if(target>=5&&size<5&&d<=size*.66&&!wide){
    const onTop=!air&&p.y>0&&d<.00001;
    label=onTop?s.name+' · On top':target===9?'At the bark':s.name+' · In reach';
    details=onTop?measureMM(p.y+5)+' high · '+bodies(p.y+5)+' body lengths':mode==='fly'?'Back up, rise or choose Beetle':mode==='crawl'?'Keep moving to climb':'Turn or back up to move away'
   }else if(onStepVisit&&target===12&&d<400&&!distant){
    label='First step · '+num(150/size,3)+' bodies high';
    details='5.9 in tall · like '+human(150)+' for a human'
   }else if(distant){
    label=s.name+' · beyond view';
    details=measureMM(d)+' away · Jump closer to visit'
   }else if(nearPenny()){
    label='Penny · '+num(s.size/size)+' bodies across';
    const edge=hypot(p.x-s.p.x,p.z-s.p.z)-s.size/2;
    details=(edge>0?num(edge/size)+' bodies to rim':'Over the coin')+' · like '+human(s.size)+' across';
   }else{
    const count=bodies(s.size),delta=d<.000001?'In reach':measureMM(d)+' away';
    label=portraitFence?count+' bodies':s.name+' · '+count+(count==='1'?' body length':' body lengths');
    details=human(s.size)+' equivalent'+(portraitFence?'':' · '+delta)
   }
  }else{
   label='Camera distance · '+measureMM(camera.position.distanceTo(p));
   details='Your position and size are unchanged.'
  }
  const rangeLine=(!wide&&!run&&!lesson&&size<=5&&!fixed)?'<span class="reachLine">Sight range · '+measureMM(reach)+'</span>':'';
  let html='<strong>'+label+'</strong><span>'+details+'</span>'+rangeLine+(scenic(frame)||frame===4?'<span class="descendText">'+([8,9,11,12,13].includes(frame)?'Person · 5.7 ft　':'')+'Body view</span>':'');if(tag.innerHTML!==html)tag.innerHTML=html;
 }
 $('lab').hidden=!sensing&&!lesson;
 $('cross').hidden=!lesson;
 if(!sensing)atlas.mini()
}
const pair=(a,b)=>'<div class="pair"><span>'+a+'</span><span>'+b+'</span></div>';
const btn=(key,text,cls='secondary')=>'<button class="'+cls+'" data-do="'+key+'">'+text+'</button>';
function measure(a,b,l1='Actual size',l2='Human scale'){
 return '<div class="metric"><div><span>'+l1+'</span>'+a+'</div>'+icon('scale')+'<div><span>'+l2+'</span>'+b+'</div></div>'
}
function togglePlaces(on=$('placeList').hidden){
 $('placesToggle').setAttribute('aria-expanded',String(on));$('placeList').hidden=!on
}
function updatePlaces(){
 $('quick').innerHTML=[11,12,13].map((i,j)=>'<button data-place="'+i+'" class="'+(target===i?'chosen':'')+'">'+icon(icons[i])+['Car','House','Fence'][j]+'</button>').join('');
 $('placeList').innerHTML=[6,7,5,4,8,9,10,0,1,2,3].map(i=>'<button data-place="'+i+'" class="'+(target===i?'chosen':'')+'">'+icon(icons[i])+sites[i].name+'<small>'+measureMM(sites[i].size)+'</small></button>').join('')
}
$('placesToggle').onclick=()=>togglePlaces();
$('places').addEventListener('click',e=>{const el=e.target.closest('[data-place]');if(el)goto(+el.dataset.place)});
updatePlaces();
function entries(){
 const order=[11,12,13,6,7,5,4,8,9,10,0,1,2,3];
 return '<div class="list">'+order.map(i=>{
  const s=sites[i];return '<button class="place '+(i===target?'selected':'')+'" data-do="info'+i+'">'+icon(icons[i])+' '+s.name+'<small>'+(found.has(i)?'✓ ':'')+measureMM(s.size)+'</small></button>'
 }).join('')+'</div>';
}
function open(which,idx){
 picker.close();togglePlaces(false);
 resetKeys();$('message').hidden=true;
 if(!panel.open)panel.showModal();
 let s=sites[idx],content='';
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('sel',b.dataset.tab===(which==='info'?'guide':which)));
 atlas.clearArt();
 panel.dataset.page=which;
 if(which==='explore'){
  content=tourMenu();
 }else if(which==='map'){
  content='';
 }else if(which==='info'){
  let d=p.distanceTo(s.p);
  content='<div class="label" style="margin-bottom:12px">'+icon(icons[idx])+(found.has(idx)?'Discovered':'Landmark')+'</div><h2>'+s.name+'</h2>'+measure(measureMM(s.size),human(s.size),s.unit)+'<p>'+s.desc+'</p>'+
   '<div class="actions">'+(inReach===idx&&!sensing&&!wide?btn('act',s.act,'primary'):btn('track'+idx,target===idx?'Stop tracking':'Track landmark','primary'))+btn('go'+idx,idx===10?'Run experiment':'Visit at body size')+(scenic(idx)?btn('overview'+idx,'Overview'):'')+'</div>'+
   '<h3>From where you are</h3>'+pair('Direct distance',measureMM(d))+pair('At current size',bodies(d)+' bodies')+pair('Modeled sight range',measureMM(sightRange(size)))+pair('Human equivalent',human(d))+pair('Your ground pace',timeStr(d/groundSpeed(mode,size)))+pair('Fairyfly · 11.8 in/s',timeStr(d/flightSpeed(sizes.fly)))+pair('Boost · 1.6 ft/s',timeStr(d/flightSpeed(sizes.fly,true)))+
   '<p class="mini">These are straight-line times at 1× speed. Surfaces can force detours or cut off the route. Jumping does not add to your trip.</p>'+
   (idx===10?'<p>Start centered and move forward. Climb the wall as a beetle, move through the opening as a cell or fly across. At its preset size the beetle is 3.9 thou wide. The opening is only 3.1 thou. Legs and wings fold out of the way in this simplified model.</p>':'<p class="small">Approach the marker at body size to '+s.act.toLowerCase()+'.</p>');
 }else if(which==='guide'){
  content='<h2>Field guide</h2><p>Set your size, then visit a landmark. At human height, look down for the gold corners around a small object. Use Inspect for a closer look. Select Overview to see a large landmark from above.</p><div class="label">'+found.size+' of '+sites.length+' discovered</div>'+entries()+'<p class="small">A checkmark marks a discovery saved on this device. Open Atlas to compare distances.</p><div class="actions">'+btn('scale','Compare scales','primary')+btn('go0','Return to the leaf')+'</div>';
 }else if(which==='help'){
  content='<h2>How to explore</h2>'+(touchUI.matches?'<p>Drag the left stick forward to walk or sideways to turn. Swipe the garden with your other thumb to look around. Tap <b>Change body</b> to switch organisms or adjust the size slider. Tap <b>Shrink to cell</b> to watch the garden grow around you. Choose Fairyfly and tap Take off, then hold the right arrows to rise or land.</p><p>Open <b>Menu</b> for landmarks, guided exploration, camera tools, speed, space distances and sound. Tap the round map to open the atlas.</p>':'')+'<p>Choose Human at the house, then press Shrink to cell. Pause at any height or drag the slider. Feet stay put. The camera button shows your current view. Press it or V to switch between third person and first person. Guided trips start in third person. Growing reverses the trip from cell size.</p><p>The human stands 5.7 ft tall. Choose an organism to jump straight to its size. Bacterium is one tenth the length of Cell.</p><p>Small distances use <b>thou</b> (thousandths of an inch) and <b>µin</b> (millionths of an inch). The fairyfly measures 19.7 thou, the beetle 13.3 thou and the cell 393.7 µin. Every eye uses the same field of view. Your eye height and the camera following you scale with your body. Changing size leaves you on the same spot.</p><h3>What falls out of sight?</h3><p>Shrinking in place barely changes the angle of a distant object. To compare reach across scales, the garden gradually fades scenery out over 8,000 body lengths. That represents 8.7 mi for a human, 13.1 ft for the fairyfly, 8.9 ft for the beetle and 3.1 in for the cell. This is an illustrative limit for the model. A cell has no human-like eyesight.</p><p>At the house, shrink on the path and watch the first step disappear into the distance. Choose Jump to first step to inspect its surface. Overview gives you a separate aerial view. Return with Body view. Fixed zoom locks the camera while you drag the size slider to compare bodies. Selecting a preset restores the normal camera.</p>'+soundSettings()+
   '<div class="actions">'+btn('go10','Try the crossing','primary')+btn('go0','Return to the leaf')+'</div><h3>Controls</h3>'+
   (touchUI.matches?pair('Move / back up','Joystick up / down')+pair('Turn','Joystick left / right')+pair('Look','Swipe the scene')+pair('Fly up or down','Hold right controls')+pair('Interact','Tap the nearby action')+pair('Camera','View button'):pair('Move forward','W or ↑')+pair('Turn left / right','A / D or ← / →')+pair('Brake / back up','S or ↓')+pair('Look around','Drag the mouse')+pair('Center camera','Q')+pair('Look up or inspect','U')+pair('Rise / descend','Space / C')+pair('Interact','E')+pair('Human / Fairyfly / Beetle / Cell','0 / 1 / 2 / 3')+pair('Shrink, pause or grow','K')+pair('Bacterial scale','4')+pair('Fixed zoom','Z')+pair('Landmarks / Space journeys','P / J')+pair('Move clear','B')+pair('Shrink / grow','[ / ]')+pair('Change camera','V')+pair('Pull back / return','O / V')+pair('Light sensing','L')+pair('Start crossing','T')+pair('Travel speed / boost','F / hold Shift')+pair('Explore / atlas / scale','G / M / X')+pair('Return to the leaf','R'))+
   '<p>Turn in place or keep moving to follow a curve. Drag to look around without changing course. The camera eases back behind you when you move.</p><p>Use the clock or F to choose a travel speed between 0.1× and 10,000×. Drag the scale or enter a number. Higher speeds ease in gradually. The trip meter credits each segment at the size you used to travel it. Space journeys keep that credit across visits, even if you zero the trip meter. Choose Beetle and keep moving into a solid surface. The beetle turns onto it automatically and follows connected edges. Back up to reverse or turn on the wall to change direction. Use Explore to climb the porch at 10× speed. You can also choose Beetle, then Pencil, to walk over its hexagonal shaft. The model assumes grip on solid surfaces and does not simulate slipping or adhesion strength. Switching to a grounded body in midair places you on the surface below. Choose Fairyfly, then tap Space or Take off. Tap forward to nudge the fly. In open space, hold forward for about 3 seconds to reach cruising speed. Flight automatically slows near each landmark. Use the camera target button or U to face a small object again. Beyond your sight range, Jump closer is an optional shortcut. Hold Shift while moving to accelerate out of precision flight. Try Race the car length in Explore to time a 14.6 ft flight. Camera view and fast travel are aids for exploration.</p><p class="small">Sense replaces the image with a single reading. Face the sun for the strongest signal. The model uses the sun’s direction. The copper barrier casts a shadow on the sensor at the crossing. Other shadows are omitted.</p>'+
   '<p class="mini">Created by Omokhoje Amu with help from ChatGPT on code, 3D design and testing. <a href="https://github.com/omokhoje/small-infinity" target="_blank" rel="noopener noreferrer">Game source on GitHub</a></p>'+
   '<div class="actions">'+btn('view',wide||sensing||fixed||groundView?.close?'Back to body':first?'Third person':'First person','primary')+btn('zero','Zero trip meter')+(target<0?'':btn('unpin','Clear tracking'))+'</div>';
 }else{
  content='<h2>How far is far?</h2><p>At <strong>'+measureMM(size)+'</strong>, one body length represents a human height of 5.7 ft. That’s a <strong>'+num(1750/size)+'×</strong> change of scale.</p><div id="result"></div><input id="scaleSlider" aria-label="Distance on Earth, logarithmic scale" type="range" min="-6" max="7.60287" step=".00001"><div id="presets"></div><p id="comparison"></p><canvas id="arc" width="850" height="226"></canvas><div id="durations"></div>'+
   '<h3>Where the analogy ends</h3><p>At this size a trip around Earth is equivalent to <strong>'+meters(40074000*1750/size)+'</strong>. It would still take about '+num(4.018e16/(40074000*1750/size),3)+' such trips to equal the distance to Proxima Centauri.</p>'+
   '<div class="note"><p>A gap can be visible but impassable. A crawler needs a connected path. A flyer can move above it. A crawler on a smooth surface has two independent directions of travel, even if the surface curves. Flying adds a third. That extra freedom can reconnect places separated by air.</p></div>'+
   '<h3>What a cell detects</h3><p>Some single-celled algae swim toward or away from light. A directional photosensor needn’t produce a picture. Choose Navigate by light in Explore, then turn until the reading peaks. At the crossing, turn a little and move forward to leave the beam of light. Can you find the opening using only light?</p><div class="actions">'+btn('light','Try light sensing','primary')+btn('go10','Try the crossing')+'</div>'+
   '<p class="mini">You can travel inside the 131.2 ft yard. The atlas and slider extend the comparison farther. Speeds are illustrative, with no rest, wind or currents. Cell travel assumes a continuous wet film on solid surfaces. Real cells differ in size, senses and mobility.</p>'+
   '<p class="mini">Sources · <a href="https://ipm.ucanr.edu/natural-enemies/leafhopper-anagrus-parasitoids/" target="_blank" rel="noopener">Fairyflies</a> · <a href="https://doi.org/10.3897/zookeys.526.6531" target="_blank" rel="noopener">Beetle size</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11169674/" target="_blank" rel="noopener">Algal sensing</a> · NASA on <a href="https://science.nasa.gov/earth/facts/" target="_blank" rel="noopener">Earth</a>, <a href="https://science.nasa.gov/moon/facts/" target="_blank" rel="noopener">the Moon</a> and <a href="https://science.nasa.gov/asset/hubble/proxima-centauri/" target="_blank" rel="noopener">Proxima Centauri</a></p>';
 }
 $('contents').innerHTML=content;panel.scrollTop=0;
 if(which==='map'){
  atlas.mount(idx==='moon'||idx==='intro',idx==='compare');
  if(idx==='intro')$('contents').insertAdjacentHTML('afterbegin',btn('resumeIntro','← Back to intro','primary'))
 }
 if(which==='scale')scalePanel();
}
function scalePanel(){
 const presets=[['Your trip',dist/1000],['1 in',.0254],['Oak',15],['Lighthouse',2200],['1 mi',1609.344],['Earth lap',12756000*PI]];
 const slider=$('scaleSlider');
 $('presets').innerHTML=presets.map(([title],i)=>'<button data-preset="'+i+'">'+title+'</button>').join('');
 function display(m,i=-1){
  if(i>=0)slider.value=Math.log10(max(m,.000001));
  let h=i===0?tripMeters:m*1750/size;
  slider.setAttribute('aria-valuetext',measureMM(m*1000)+' corresponds to '+meters(h));
  $('result').innerHTML=measure(measureMM(m*1000),meters(h),i===0?'Your path':'Actual distance',i===0?'Earned at human scale':'Human scale');
  document.querySelectorAll('[data-preset]').forEach(b=>b.classList.toggle('sel',Number(b.dataset.preset)===i));
  let [unit,label]=h<10?[1.75,'Human height']:h<120?[50,'Swimming pool']:h<1200?[400,'Running track']:h<120000?[42195,'Marathon']:h<8e7?[40074000,'Earth lap']:h<7.7e8?[384400000,'Earth to Moon']:[149600000000,'Earth to Sun'];
  let ratio=h/unit;
  const reference={'Human height':'a human height','Swimming pool':'a pool length','Running track':'one track lap','Marathon':'a marathon','Earth lap':'Earth’s circumference','Earth to Moon':'the Earth–Moon distance','Earth to Sun':'the Earth–Sun distance'}[label];
  $('comparison').textContent=h===0?'Move through the world or try a preset.':(num(h/1.75,4)+' body lengths · '+(ratio<1.1?num(100*ratio,4)+'% of ':num(ratio,3)+'× ')+reference+'.');
  $('durations').innerHTML='<h3>One trip, five sizes</h3>'+[['Human',sizes.human],['Fairyfly',sizes.fly],['Beetle',sizes.crawl],['Cell',sizes.cell],['Bacterium',sizes.micro]].map(([name,mm])=>pair(name+' · '+bodyText(mm),meters(m*sizes.human/mm))).join('')+'<h3>Travel time at steady speed</h3>'+
   pair('Human walking · 4.6 ft/s',timeStr(m/1.4))+pair('Fairyfly walking · 0.1 in/s',timeStr(m*1000/groundSpeed('fly',sizes.fly)))+pair('Fairyfly flying · 11.8 in/s',timeStr(m/.3))+pair('Flight boost · 1.6 ft/s',timeStr(m/.5))+pair('Beetle walking',timeStr(m*1000/groundSpeed('crawl',sizes.crawl)))+pair('Single cell',timeStr(m*1000/groundSpeed('cell',sizes.cell)))+
   '<p class="small">Flight speeds are estimates based on a different tiny wasp, <i>Eretmocerus mundus</i> (Sarig &amp; Ribak, 2021, DOI 10.1111/jen.12890). Ground speeds for the insects and cell use 5.4 body lengths per second for comparison. These times assume a clear, straight path without stops or acceleration.</p>';
  const ctx=$('arc').getContext('2d');ctx.clearRect(0,0,850,226);
  ctx.font=innerWidth<520?'34px Manrope':'27px Manrope';ctx.lineCap='round';ctx.lineWidth=10;
  for(let [j,l,n,color] of [[0,'At human scale',h,'#ffdc87'],[1,label,unit,'#9dd4b4']]){
   ctx.fillStyle=ctx.strokeStyle=color;ctx.textAlign='left';ctx.fillText(l,32,56+j*100);
   ctx.textAlign='right';ctx.fillText(meters(n),818,56+j*100);
   if(n){ctx.beginPath();ctx.moveTo(36,88+j*100);ctx.lineTo(36+778*n/max(unit,h),88+j*100);ctx.stroke()}
  }
 }
 slider.oninput=()=>display(10**Number(slider.value));
 $('presets').onclick=e=>{let i=e.target.dataset.preset;if(i!==undefined)display(presets[i][1],Number(i))};
 let i=dist>.005?0:3;display(presets[i][1],i);
}

panel.onclick=e=>{
 if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();return}
 const el=e.target.closest('button');if(!el)return;
 if(el.dataset.tab)return open(el.dataset.tab);
 let op=el.dataset.do;if(!op)return;
 let i=parseInt(op.replace(/[^0-9]/g,''));
 if(op==='intro')return intro.start();
 if(op==='resumeIntro')return intro.resume();
 if(op.startsWith('tour'))return beginChapter(i);
 if(op==='voyage'){panel.close();voyages.open(2);return}
 if(op==='audio')return audioSwitch();
 if(op.startsWith('info'))return open('info',i);
 if(op.startsWith('go'))return goto(i);
 if(op.startsWith('overview')){goto(i);overview(sites[i].wide,i);return}
 if(op==='light'){panel.close();sense(true);return}
 if(op==='scale')return open('scale');
 if(op.startsWith('track')){
  onStepVisit=false;target=target===i?-1:i;lesson=false;bodyView();sense(false);
  if(target>=0){
   const a=sites[i].p;focusAfterResize();
   toast('Tracking '+sites[i].name+'  ·  '+human(a.distanceTo(p))+' at human scale')
  }else toast('Tracking cleared');
 }
 if(op==='zero'){dist=0;tripMeters=0;toast('Trip meter reset')}
 if(op==='view')toggleView();
 if(op==='unpin'){leaveGroundView();run=null;onStepVisit=false;cancelPan();target=-1;viewControls();lesson=false;$('cross').innerHTML=icon('gate')+'Try the crossing';toast('Tracking cleared')}
 if(op==='act')interact();
 panel.close()
};
$('closePanel').onclick=()=>panel.close();panel.addEventListener('close',()=>{atlas.clearArt();rested=false;$('world').focus({preventScroll:true});resetKeys()});
$('cosmicKey').onclick=()=>open('map','compare');
$('guide').onclick=()=>open('explore');$('map').onclick=()=>open('map');$('helpBtn').onclick=()=>open('help');
$('meter').onclick=()=>open('scale');$('sound').onclick=audioSwitch;$('change').onclick=toggleView;
$('action').onclick=contextAction;mark.onclick=()=>open('info',marked);
if(!document.fullscreenEnabled&&!document.webkitFullscreenEnabled)$('full').hidden=true;
$('full').onclick=async()=>{
 try{
 if(document.fullscreenElement||document.webkitFullscreenElement){await (document.exitFullscreen||document.webkitExitFullscreen).call(document)}
 else await (document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen).call(document.documentElement)
 }catch{toast('Full screen is unavailable here.')}
};
function fullscreen(){
 const b=$('full'),on=document.fullscreenElement||document.webkitFullscreenElement;
 b.innerHTML=icon(on?'shrink':'expand');b.title=on?'Exit full screen':'Full screen';b.setAttribute('aria-label',b.title);
}
document.addEventListener('fullscreenchange',fullscreen);document.addEventListener('webkitfullscreenchange',fullscreen);
$('bodyRange').addEventListener('keydown',e=>{
 if(!e.code.startsWith('Arrow'))return;
 e.preventDefault();
 const sign=e.code==='ArrowUp'||e.code==='ArrowRight'?1:-1;
 changeSize(clamp(+$('bodyRange').value+sign*(e.shiftKey?10:1),0,200));
});
$('bodyRange').oninput=e=>{changeSize(+e.target.value)};
$('bodyRange').onchange=e=>{rested=false;lastMotion=performance.now()};
$('cellEnd').onclick=()=>transform('cell',sizes.micro);
$('fixZoom').onclick=()=>setFixed(!fixed);
$('humanEnd').onclick=()=>transform('human');
$('journey').onclick=journeySwitch;
$('takeoff').onclick=()=>{
 cancelTrip();if(wide)bodyView();
 if(mode==='fly'&&!air){
  resetKeys();autoLift=nearPenny()&&precision()>.98?.68:.34;
  if(target>=0&&precision()>.98)pitch=target===4?-.19:-.09;
  rested=false;lastMotion=performance.now()
 }
};
$('roof').onclick=()=>{
 goto(11);resetKeys();pace=1;sizeUI();scaleEase=null;
 p.set(carX,surface(carX,carZ)+3,carZ);air=true;
 face(-PI/2);pitch=-.34;lastSafe.copy(p);rested=false;
 toast('Above the car roof · '+landHint(),2400)
};
$('carRun').onclick=()=>{
 if(run){goto(11);return}
 goto(11);bodyView();transform('fly');scaleEase=null;
 resetKeys();pace=1;sizeUI();air=true;p.set(carStartX,325,carZ+1550);
 face(PI/2);pitch=-.04;lastSafe.copy(p);run={time:0};rested=false;
 $('message').hidden=true
};
document.querySelectorAll('[data-mode]').forEach(b=>{
 b.onclick=()=>b.dataset.mode==='micro'?transform('cell',sizes.micro):transform(b.dataset.mode)
});
$('sense').onclick=()=>sense(!sensing);
$('out').onclick=pullback;
$('normal').onclick=approach;
$('upLook').onclick=lookHigh;
$('cross').onclick=()=>goto(10);
$('free').onclick=recover;
$('rate').onclick=rate;
$('readout').onclick=()=>scenic(frame)||frame===4?approach():target>=0?open('info',target):lesson?open('info',10):bodyView();
$('hud').addEventListener('click',e=>{
 // A speaker or landmark click can replace the button's SVG before bubbling.
 if(e.target.closest?.('#phoneMenu,#bodyBox')&&document.querySelector('.touch-play #leftControls > :not([hidden])'))return;
 if(!$('intro').open&&!panel.open&&!$('spacePanel').open&&e.composedPath().some(node=>node.tagName==='BUTTON'))world.focus({preventScroll:true})
});
$('bodyRange').addEventListener('pointerup',()=>world.focus({preventScroll:true}));
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey&&e.code!=='ControlLeft')return;
 if($('intro').open||$('spacePanel').open||panel.open||e.target.tagName==='INPUT'&&(e.code.startsWith('Arrow')||e.target.id==='speedValue'))return;
 if(picker.open&&e.code==='Escape')return;
 if(picker.open&&e.code!=='KeyF'&&e.code!=='Tab'&&e.code!=='Enter'&&e.code!=='Space')picker.close();
 const code=e.code;
 if(code==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))e.preventDefault();
 if(e.repeat)return;
 if(/^(Key[WASDCQRTFLVOK]|Digit[01234]|Arrow(Up|Down|Left|Right))$/.test(code)&&e.target!==world)world.focus({preventScroll:true});
 if(/^(Key[WASDC]|Space|ShiftLeft|ShiftRight|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|ControlLeft)$/.test(code)){
  advance(performance.now());keys.add(code);lastMotion=performance.now()
 }
 switch(code){
  case 'Digit0':transform('human');break;case 'KeyK':journeySwitch();break;
  case 'Digit1':transform('fly');break;case 'Digit2':transform('crawl');break;case 'Digit3':transform('cell');break;
  case 'Digit4':transform('cell',sizes.micro);break;
  case 'KeyZ':setFixed(!fixed);break;
  case 'KeyJ':voyages.open();break;
  case 'KeyP':togglePlaces();break;
  case 'BracketLeft':changeSize(max(0,+$('bodyRange').value-20));break;
  case 'BracketRight':changeSize(min(200,+$('bodyRange').value+20));break;
  case 'KeyL':sense(!sensing);break;case 'KeyO':pullback();break;case 'KeyT':goto(10);break;case 'KeyF':$('rate').click();break;
  case 'KeyG':open('explore');break;case 'KeyM':open('map');break;
  case 'KeyX':open('scale');break;case 'KeyH':case 'Escape':if(!$('placeList').hidden)togglePlaces(false);else open('help');break;
  case 'KeyE':contextAction();break;case 'KeyV':toggleView();break;
  case 'KeyR':goto(0,true);break;
  case 'KeyB':recover();break;
  case 'KeyU':lookHigh();break;
  case 'KeyQ':
   leaveGroundView();cancelPan();
   if(wide)bodyView();
   follow=settling=true;freeUntil=0;rested=false;pitch=lesson?-.17:-.079;
   break;
 }
});
window.addEventListener('keyup',e=>{
 if(keys.has(e.code)&&!panel.open)advance(performance.now());
 keys.delete(e.code);
});window.addEventListener('blur',resetKeys);
document.addEventListener('visibilitychange',()=>{resetKeys();if(trip)trip.last=performance.now();if(audio&&sound){if(document.hidden)audio.suspend();else audio.resume()}});
const world=$('world');
world.onpointerdown=e=>{
 if(look!==null||e.button>0)return;
 togglePlaces(false);world.setPointerCapture(e.pointerId);
 look={id:e.pointerId,x:e.clientX,y:e.clientY,downX:e.clientX,downY:e.clientY,moved:false};
};
world.onpointermove=e=>{
 if(look?.id!==e.pointerId)return;
 // Slight finger jitter before a tap must not take over the camera.
 if(!look.moved&&hypot(e.clientX-look.downX,e.clientY-look.downY)<(e.pointerType==='touch'?6:2))return;
 if(!look.moved){cancelPan();dive=null;look.moved=true}
 lastMotion=performance.now();const k=3.6/max(680,innerWidth);
 if(groundView?.close){
  groundView.panX=clamp(groundView.panX+(e.clientX-look.x)*k,-1.3,1.3);
  groundView.panY=clamp(groundView.panY-(e.clientY-look.y)*k,-.52,.7);
  look.moved=true;look.x=e.clientX;look.y=e.clientY;return
 }
 if(!wide){leaveGroundView();follow=false;settling=false;freeUntil=lastMotion+280}
 yaw+=(e.clientX-look.x)*k;pitch=clamp(pitch-(e.clientY-look.y)*k, -1.53,1.535);
 look.x=e.clientX;look.y=e.clientY;if(hypot(look.x-look.downX,look.y-look.downY)>5)look.moved=true;
};
world.onpointerup=e=>{
 if(look?.id!==e.pointerId)return;
 if(!look.moved&&!sensing){
  const ray=new T.Raycaster();ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera);
  let clicked=-1,range=Infinity;
  for(let i=0;i<sites.length;i++){
   let s=sites[i];
   if(!wide&&p.distanceTo(s.p)>sightRange(size)+s.r)continue;
   let d=ray.ray.intersectSphere(new T.Sphere(s.p,i===4?5.4:s.r),new T.Vector3());
   if(d&&d.distanceTo(camera.position)<range){range=d.distanceTo(camera.position);clicked=i}
  }
  if(clicked>=0){if(clicked===inReach)interact(clicked);else open('info',clicked)}
 }
 look=null;
};
world.onpointercancel=world.onlostpointercapture=e=>{if(look?.id===e.pointerId)look=null};
world.addEventListener('wheel',e=>{lastMotion=performance.now();e.preventDefault();if(wide){wide*=Math.exp(clamp(e.deltaY*.0018,-.7,.7));wide=clamp(wide,.06,26000);if(wide<=.08)bodyView();else viewControls()}else if(!first)zoom=clamp(zoom+e.deltaY*.003,1.1,6.9)},{passive:false});
const pad=$('pad');
function stickMove(e){
 if(stick!==e.pointerId)return;
 let r=pad.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,z=.5-(e.clientY-r.top)/r.height;
 const axis=v=>Math.sign(v)*max(0,(abs(v)-.054)/.286);
 let k=max(1,hypot(x,z)/.34);moveX=axis(x/k);moveZ=axis(z/k);
 if(run&&moveZ>.4&&abs(moveX)<.45){moveX=0;if(moveZ>.86)moveZ=1}
 pad.firstElementChild.style.transform='translate('+moveX*31+'px,'+(-moveZ*31)+'px)';
}
// Track the stick, camera and vertical flight independently. Releasing a
// different finger must not stop the stick or leave a held direction running.
pad.onpointerdown=e=>{
 if(stick!==null||e.button>0)return;
 advance(performance.now());stick=e.pointerId;pad.setPointerCapture(stick);stickMove(e);
};
pad.onpointermove=stickMove;
pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
 if(stick!==e.pointerId)return;
 advance(performance.now());lastMotion=performance.now();stick=null;
 moveX=moveZ=0;pad.firstElementChild.style.transform='';
};
for(const b of [$('rise'),$('fall')]){
 b.onpointerdown=e=>{
  if(liftTouch!==null||mode!=='fly'||e.button>0)return;
  advance(performance.now());liftTouch=e.pointerId;
  b.setPointerCapture(liftTouch);moveY=b.id==='rise'?1:-1;
 };
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
  if(liftTouch!==e.pointerId)return;
  advance(performance.now());lastMotion=performance.now();liftTouch=null;moveY=0;
 };
}
window.addEventListener('pagehide',resetKeys);
window.addEventListener('orientationchange',resetKeys);
window.addEventListener('pageshow',()=>{resetKeys();rested=false;last=0});
world.addEventListener('webglcontextlost',e=>{
 e.preventDefault();resetKeys();
 $('load').hidden=false;$('load').querySelector('p').textContent='Restoring the garden…';
});
world.addEventListener('webglcontextrestored',()=>{
 // Rebuild textures and the environment map after Safari reclaims the GPU.
 location.reload();
});
let last=0,verySlow=false,rested=false;
let quality=1,lag=0,warmup=8;
function budget(delta){
 // React only to sustained misses. Ignore a single shader compilation,
 // tab switch or resize, then keep the chosen quality through input changes.
 if(warmup>0){warmup--;return}
 if(delta>.036)lag+=delta>.112?3:1;
 else lag=max(0,lag-2);
 if(lag<18)return;
 const next=delta>.112?.74:quality>.9?.87:.74;
 if(quality>next){quality=next;light.quality(quality);warmup=24}
 if(quality<=.74)verySlow=true;
 lag=0
}
function animate(t){
 requestAnimationFrame(animate);
 let delta=last?(t-last)/1000:.016;last=t;
 if(panel.open||$('spacePanel').open||document.hidden){if(trip)trip.last=performance.now();return}
 const now=performance.now();
 const dt=clamp(delta,0,.22);
 if(!sensing&&!rested&&quality>.74)budget(delta);
 const adjusting=groundView&&groundView.progress!==Number(groundView.close);
 if(adjusting){
  const u=groundView.progress,goal=Number(groundView.close);
  groundView.progress=reduced.matches?goal:u+clamp(goal-u,-dt*1.65,dt*1.65)
 }
 // A hovering fairyfly is animated even with every movement key released.
 // Allow the idle shortcut only if its wings aren't on screen.
 const wingsVisible=air&&mode==='fly'&&players.fly.group.visible&&!sensing;
 const active=rig.moving||grip.turning||wingsVisible||adjusting||trip&&!trip.paused||run?.time||autoLift>0||scaleEase||dive||pan||keys.size||moveX||moveZ||moveY||drive.active||settling||now-lastMotion<440||now<activeUntil||look;
 if((verySlow||sensing)&&!active&&rested)return;
 rested=(verySlow||sensing)&&!active;
 // Retain a single render target when input starts and stops. Changing
 // resolution on each key press made the horizon and highlights flash.
 clock.value+=verySlow?Math.min(.62,delta):dt;
 advance(now);journeyStep(now);intro.update(size,trip);panTick();
 draw();hud();
}
window.addEventListener('resize',()=>rested=false);
goto(12);sizeUI();moveClock=performance.now();draw();hud();$('load').hidden=true;
if(!found.size)intro.firstVisit();
requestAnimationFrame(animate);
