// Fine surface detail anchored to local coordinates, filtered by pixel width.
export function grain(shader){
  shader.vertexShader='varying vec2 clayPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   #ifdef ENAMEL
   clayPoint=vec2(position.x*.56,uv.y*3.5);
   #else
   // Project into each face of a box so both treads and risers have grain.
   vec3 axis=abs(normal);
   clayPoint=axis.y>.5?position.xz:axis.x>.5?position.zy:position.xy;
   #endif
   `);
  shader.fragmentShader=`
   varying vec2 clayPoint;
   float clayHash(vec2 v){
    vec3 a=fract(v.xyx*vec3(.117,.153,.101));a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
   }
   float clayNoise(vec2 p){
    vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
    return mix(mix(clayHash(a),clayHash(a+vec2(1,0)),b.x),mix(clayHash(a+vec2(0,1)),clayHash(a+1.),b.x),b.y);
   }
  `+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float pixelWidth=max(length(dFdx(clayPoint)),length(dFdy(clayPoint)));
   if(pixelWidth<.64){
    vec2 p=clayPoint*vec2(1.,1.35);
    float detail=0.,pores=0.,sum=0.;
    for(int octave=0;octave<8;octave++){
     float rate=.56*exp2(1.77*float(octave));
     float weight=(1.-smoothstep(.17,.95,pixelWidth*rate))*smoothstep(.0002,.008,pixelWidth*rate);
     float n=clayNoise(p*rate+vec2(32.7,48.3));
     detail+=weight*(n-.5);sum+=weight;
     pores=max(pores,weight*(1.-smoothstep(.07,.27,n)));
    }
    float f=detail/max(1.,sqrt(sum));
    #ifdef ENAMEL
    diffuseColor.rgb*=max(.4,1.+.39*f-.19*pores);
    #else
    diffuseColor.rgb*=max(.19,1.+.91*f-.43*pores);
    diffuseColor.rgb+=vec3(.22,.145,.073)*smoothstep(.34,.63,f);
    #endif
   }`);
 }

// At insect scale a few square millimeters of one triangle can fill the
// entire screen. Reconstruct a small, stable world coordinate from the view
// vector. The texture origin repeats exactly when the camera crosses a tile.
export function contactGrain(mesh,texture,origin,wood){
 const mat=mesh.material;
 mat.defines={...mat.defines,[wood?'WOOD_DETAIL':'FINISH_DETAIL']:1};
 mat.onBeforeCompile=shader=>{
  shader.uniforms.fineNoise={value:texture};
  shader.uniforms.fineOrigin={value:origin};
  shader.fragmentShader=`
    uniform sampler2D fineNoise;
    uniform vec3 fineOrigin;
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 localPoint=fineOrigin-vViewPosition*mat3(viewMatrix);
    float footprint=max(length(dFdx(localPoint)),length(dFdy(localPoint)));
    if(footprint<.25){
     #ifdef WOOD_DETAIL
      vec2 p=vec2(localPoint.x+localPoint.z*.75,localPoint.y*.25+localPoint.z*.125);
     #else
      vec2 p=localPoint.xz+localPoint.y*vec2(.375,.75);
     #endif
     // Mipmap filtering integrates subpixel flecks as the camera moves.
     float a=texture2D(fineNoise,p*.0625).r-.5;
     float b=texture2D(fineNoise,p*.5).r-.5;
     float c=texture2D(fineNoise,p*4.).r-.5;
     float d=texture2D(fineNoise,p*32.).r-.5;
     float fleck=.75*a+.63*b+.55*c+.42*d;
     float amount=1.-smoothstep(.05,.25,footprint);
     #ifdef WOOD_DETAIL
      diffuseColor.rgb*=1.+amount*clamp(fleck*1.37,-.71,1.5);
      diffuseColor.rgb+=amount*vec3(.16,.104,.043)*smoothstep(.28,.75,fleck);
     #else
      diffuseColor.rgb*=1.+amount*fleck*.36;
      diffuseColor.rgb+=amount*vec3(.23,.205,.17)*smoothstep(.33,.71,fleck);
     #endif
    }`)
 }
}
