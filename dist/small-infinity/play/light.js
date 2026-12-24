import * as T from './three.module.js';
import {sun} from './garden.js';
// A seamless soft-focus light field. Its features are anchored to world
// directions, so they don't slide around or re-roll from frame to frame.
function gardenLight(){
 const c=document.createElement('canvas'),w=c.width=2048,h=c.height=256,g=c.getContext('2d');
 let seed=3137;
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 g.fillStyle='black';g.fillRect(0,0,w,h);
 for(let i=0;i<190;i++){
  const x=rnd()*w,phase=2*Math.PI*x/w;
  const height=55+36*Math.sin(5*phase)+18*Math.sin(13*phase)+rnd()*72;
  const lean=rnd()*1.2-.6,width=3+10*rnd();
  g.fillStyle='rgba(255,0,0,'+(.15+.45*rnd())+')';
  for(let dx of [-w,0,w]){
   g.beginPath();g.ellipse(x+dx,h-18,width,height,lean,0,6.284);g.fill()
  }
 }
 g.globalCompositeOperation='lighter';
 for(let i=0;i<115;i++){
  const x=rnd()*w,y=98+112*rnd(),r=3+10*rnd();
  g.fillStyle='rgba(0,255,0,'+(.08+.29*rnd())+')';
  for(let dx of [-w,0,w]){g.beginPath();g.arc(x+dx,y,r,0,6.284);g.fill()}
 }
 const field=new T.CanvasTexture(c);field.wrapS=T.RepeatWrapping;
 return field
}
export function lighting(scene,camera,renderer){
 scene.add(new T.HemisphereLight(0xfffcea,0xc8dfad,2.05));
 let key=new T.DirectionalLight(0xffedcb,2.26);key.position.copy(sun).multiplyScalar(25);scene.add(key); const rim=new T.DirectionalLight(0xfff6e3,1.12);rim.position.set(-7,9,5);scene.add(rim);
 const micro={value:0},field={value:gardenLight()};
 const radiance=`
 uniform float micro;
 uniform sampler2D field;
 vec3 skyAt(vec3 dir,vec3 source){
    float s=clamp(dot(dir,source),0.,1.);
    vec3 sky=mix(vec3(.76,.92,.79),vec3(.11,.45,.72),smoothstep(.03,.87,dir.y));
    sky=mix(sky,vec3(1.,.87,.53),pow(s,6.));
    sky+=vec3(1.,.94,.81)*(.42*pow(s,82.)+pow(s,1483.));
    if(micro<=0.)return sky;
    float y=dir.y;
    vec3 dusk=mix(vec3(.29,.49,.39),vec3(.49,.72,.78),smoothstep(-.08,.19,y));
    dusk=mix(dusk,vec3(.083,.315,.595),smoothstep(.12,.98,y));
    dusk=mix(dusk,vec3(1.,.734,.36),.86*pow(s,6.));
    if(y<.48){
     vec2 uv=vec2(.5+atan(dir.x,-dir.z)*.15915494,(y+.16)*1.59);
     vec2 canopy=textureLod(field,uv,3.45).rg;
     dusk=mix(dusk,vec3(.043,.198,.139),.53*canopy.r*(1.-smoothstep(.04,.43,y)));
     dusk+=vec3(.58,.417,.159)*textureLod(field,uv,2.22).g*(.25+.75*s);
    }
    dusk+=vec3(.36,.295,.225)*(pow(s,116.)+1.6*pow(s,1720.));
    return mix(sky,min(vec3(1.),dusk),micro);
 }`;
 const dome=new T.Mesh(new T.SphereGeometry(93,40,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,depthTest:true,uniforms:{micro,field,sun:{value:sun}},
  vertexShader:`varying vec3 wp;
  void main(){wp=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*wp,1.);gl_Position.z=gl_Position.w*.9999;}`,
  fragmentShader:`varying vec3 wp;uniform vec3 sun;
   ${radiance}
   void main(){gl_FragColor=vec4(skyAt(normalize(wp),sun),1.);}`
 }));
 // Draw the dome after opaque geometry so depth testing can skip covered sky.
 dome.frustumCulled=false;dome.renderOrder=900;scene.add(dome);
 const target=new T.WebGLRenderTarget(1,1,{generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter,depthTexture:new T.DepthTexture(1,1)});
 const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const uniforms={micro,field,bodyMM:{value:1750},logRange:{value:1},reach:{value:1},slope:{value:new T.Vector2()},skyBasis:{value:new T.Matrix3()},source:{value:sun},world:{value:target.texture},depth:{value:target.depthTexture},light:{value:new T.Vector3()},aspect:{value:1},pixel:{value:new T.Vector2(1,1)},quality:{value:1},localScale:{value:1},broad:{value:0},dim:{value:0}};
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 st;
   void main(){st=uv; gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 st;
   uniform sampler2D world,depth;
   uniform vec2 pixel;
   uniform vec3 light;
   uniform float aspect,quality,localScale,broad,dim;
   uniform float logRange,reach,bodyMM;
   uniform vec2 slope;
   uniform mat3 skyBasis;
   uniform vec3 source;
   ${radiance}
   // This is the offscreen image, before the HUD. Soften high-contrast
   // single-pixel edges without temporal history, jitter, or another pass.
   vec3 edgeFilter(vec3 center,float blur){
    if(blur>=.9)return center;
    vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
    vec3 pairX=textureLod(world,st-x,0.).rgb+textureLod(world,st+x,0.).rgb;
    vec3 pairY=textureLod(world,st-y,0.).rgb+textureLod(world,st+y,0.).rgb;
    vec3 mean=(pairX+pairY)*.25;
    float contrast=dot(abs(center-mean),vec3(.25,.62,.13));
    float weight=.47*smoothstep(.008,.064,contrast)*(1.-smoothstep(.24,.90,blur));
    return mix(center,mean,weight);
   }
   float hash(vec2 p){return fract(52.982*fract(.06711*p.x+.005837*p.y));}
   void main(){
    float rawDepth=texture2D(depth,st).r;
    float z=exp2(rawDepth*logRange)-1.;
    float dist=z/localScale;
    vec2 cen=st-.5;
    float grain=hash(gl_FragCoord.xy);
    vec2 U=(light.xy-st);
    vec2 toSun=U*vec2(aspect,1.);
    float r2=dot(toSun,toSun);
    float lum=exp(-r2*5.2)*light.z;
    vec3 ray=vec3(2.*cen*slope,-1.);
    vec3 dir=normalize(skyBasis*ray);
    float radius=length(ray)*z;
    float h=radius/reach;
    float fade=.13*smoothstep(.12,.82,h)+.87*smoothstep(.705,1.,h);
    float dof=(smoothstep(7.4,26.,dist)*2.63+.55*smoothstep(26.,49.,dist));
    dof+=.91*(1.-smoothstep(.01,.19,dist));
    dof*=1.-.95*broad;
    if(micro>0.){
     // Only microscopic views need angular blending at the horizon.
     float lengths=radius/bodyMM;
     dof=max(dof,micro*(.91*smoothstep(11.,58.,lengths)+1.6*smoothstep(58.,390.,lengths)));
     if(rawDepth>=.999999)dof*=1.-micro;
     float grazing=(1.-smoothstep(.009,.14,abs(dir.y)))*smoothstep(6.,51.,lengths);
     grazing*=1.-.75*smoothstep(.001,.043,dir.y);
     float scatter=.43*(1.-exp(-.45*max(0.,log2(max(.001,lengths/20.)))));
     fade=1.-(1.-fade)*(1.-micro*grazing)*(1.-micro*scatter);
    }
    float lod=dof*mix(.72,1.,quality);
    vec3 col=edgeFilter(textureLod(world,st,lod).rgb,lod);
    vec3 glow=textureLod(world,st,4.3).rgb;
    if(rawDepth<.999999){
     float haze=.47*smoothstep(200.,32000.,z);
     if(broad<1.)haze=mix(min(.74,1.-exp(-max(0.,dist-3.)*.023)),haze,broad);
     vec3 fog=mix(vec3(.094,.309,.316),vec3(.87,.67,.33),lum);
     col=mix(col,fog,haze*(1.-smoothstep(68000.,76000.,z)));
     if(fade>.0001)col=mix(col,skyAt(dir,source),fade);
     glow=mix(glow,col,fade);
    }else{
     // Sky pixels next to terrain can inherit a dark rim from the glow mip.
     glow=mix(glow,col,micro*(1.-smoothstep(.01,.1,abs(dir.y))));
    }
    float sunbeam=0.;
    if(lum>.015){
     // Fixed sampling removes the moving sparkle of a dithered ray.
     // A broader mip covers each of the three intervals along the beam.
     for(int j=0;j<3;j++){
      vec2 q=st+U*(.85/3.)*(float(j)+.5);
      sunbeam+=smoothstep(.51,.94,textureLod(world,clamp(q,.0,1.),5.).g);
     }
     sunbeam*=4.*smoothstep(.015,.06,lum);
    }
    col+=glow*glow*.063;
    col+=(1.-.72*micro)*vec3(1.,.81,.42)*(lum*(.032+sunbeam*.012)*(1.-.62*broad)*(.18+smoothstep(2.,9.,dist))+.31*exp(-r2*95.)*light.z);
    col*=1.015-1.04*dot(cen,cen);
    col=max(vec3(.0),col-.006);
    col=mix(vec3(dot(col,vec3(.21,.72,.07))),col,1.025);
    col=col*vec3(1.026,1.,1.016)+vec3(.002,.007,.008);
    col=mix(col,(1.-exp(-col*1.53))*1.128,smoothstep(.52,1.18,col));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(grain-.5)*.006;
   }`
 })));
 let quality=1;
 function resize(){
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
  // Bound postprocessing buffers on high-DPI phones, including after rotation.
  const mobile=typeof matchMedia==='function'&&matchMedia('(pointer:coarse), (max-width:680px)').matches;
  const ratio=Math.min(devicePixelRatio*1.08,mobile?1.4:1.75,Math.sqrt((mobile?740000:2350000)/(w*h)))*quality;
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);uniforms.quality.value=quality;
  camera.aspect=w/h;camera.fov=camera.aspect<1?Math.min(81,58+32*(1-camera.aspect)):58;camera.updateProjectionMatrix();
  let size=renderer.getDrawingBufferSize(new T.Vector2());
  target.setSize(size.x,size.y);
  uniforms.pixel.value.set(1/size.x,1/size.y);uniforms.aspect.value=camera.aspect;
 }
 resize();addEventListener('resize',resize);
 return {draw(local=1,far=0,body=1750){
  uniforms.bodyMM.value=body;
  micro.value=1-T.MathUtils.smoothstep(Math.log2(Math.max(1,body)),0,5);
  uniforms.localScale.value=local;uniforms.broad.value=far;
  uniforms.logRange.value=Math.log2(camera.far+1);
  uniforms.reach.value=camera.far;
  const P=camera.projectionMatrix.elements;
  uniforms.slope.value.set(1/P[0],1/P[5]);
  uniforms.skyBasis.value.setFromMatrix4(camera.matrixWorld);
  renderer.setRenderTarget(target);renderer.render(scene,camera);
  let s=uniforms.light.value.copy(sun).transformDirection(camera.matrixWorldInverse);
  let a=s.z,f=-.5*camera.zoom/Math.min(-.1,a)/Math.tan(camera.fov*.008726646);
  s.set(.5+s.x*f/camera.aspect,.5+s.y*f,T.MathUtils.smoothstep(-a,.18,.73));
  renderer.setRenderTarget(null);renderer.render(screen,ortho)
 },quality(q){if(quality!==q){quality=q;resize()}}};
}
