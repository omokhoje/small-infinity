import * as T from './three.module.js';

// Garden.Batch packs independent regular grids in one index buffer. Reuse
// their original vertices, UVs, surface normals and shader in the long shot.
// Keep the original geometry intact for collision tests and close inspection.
function gardenIndex(geometry,kind){
 const indices=geometry.index?.array;
 if(!indices)return;
 const out=[];
 for(let at=0;at<indices.length;){
  const base=indices[at],nx=indices[at+2]-base-2,stride=nx+1;
  if(nx<=0||indices[at+1]!==base+1||indices[at+5]!==base+stride)return;
  let ny=1;
  while(indices[at+6*nx*ny]===base+stride*ny)ny++;
  at+=6*nx*ny;
  if(at>indices.length||indices[at-2]!==base+stride*(ny+1)-1)return;
  if(nx===5&&ny===3&&(kind==='SOIL'||kind==='FLORET')){
   // Tiny pebbles and pollen. Keep both poles and a ring around the middle.
   const a=base+2*stride,b=a+2,c=a+4,top=base+3*stride;
   out.push(base,b,a,base,c,b,base,a,c,top,a,b,top,b,c,top,c,a);
   continue
  }
  let sx=1,sy=1;
  if(kind==='SOIL'){sx=sy=3}
  if(kind==='LEAF'){sx=nx>40?6:2;sy=ny>50?6:3}
  if(kind==='PETAL'){sx=3;sy=ny>6?3:2}
  if(kind==='GRASS'){sx=nx>2?2:1;sy=ny>6?3:2}
  for(let y=0;y<ny;y+=sy)for(let x=0;x<nx;x+=sx){
   const a=base+y*stride+x,b=a+Math.min(sx,nx-x);
   const row=Math.min(sy,ny-y)*stride;
   out.push(a,b,b+row,a,b+row,a+row)
  }
 }
 return out.length&&out.length<indices.length?out:null
}

function crossingDetails(group){
 const details=[];
 for(const mesh of group.children){
  const box=mesh.geometry?.parameters;
  if(!mesh.isMesh||mesh.geometry.type!=='BoxGeometry')continue;
  // Restrict this to etched ruler marks and narrow decorative trim.
  if(box.width<=.013||box.height<=.013)
   details.push([mesh,Math.min(box.height,box.width)]);
 }
 return details
}

// Call after buildGarden, before the rest of the world or any players exist.
export function makeVisibility(scene){
 const longShots=[],small=[];
 for(const mesh of [...scene.children]){
  if(!mesh.isMesh)continue;
  const {geometry,material}=mesh;
  const kind=Object.keys(material.defines||{}).find(k=>['SOIL','LEAF','PETAL','GRASS','FLORET'].includes(k));
  if(kind){
   const index=gardenIndex(geometry,kind);
   if(!index)continue;
   const proxy=new T.BufferGeometry();
   for(const [key,attribute] of Object.entries(geometry.attributes))proxy.setAttribute(key,attribute);
   proxy.setIndex(index);
   if(!geometry.boundingSphere)geometry.computeBoundingSphere();
   proxy.boundingSphere=geometry.boundingSphere;
   const low=new T.Mesh(proxy,material);
   low.renderOrder=mesh.renderOrder;
   low.userData.renderOnly=true;
   low.raycast=()=>{};
   low.visible=false;
   scene.add(low);
   longShots.push([mesh,low]);
  }else if(material.defines?.HAIR)small.push([mesh,.3]);
  else if(geometry.type==='SphereGeometry'&&material.uniforms?.environment&&geometry.parameters.radius<.5){
   small.push([mesh,2*geometry.parameters.radius])
  }else if(geometry.type==='PlaneGeometry'&&material.transparent){
   const {width,height}=geometry.parameters;
   if(width<2&&height<2)small.push([mesh,Math.max(width,height)])
  }
 }
 // Hysteresis prevents changes of detail from chattering near a threshold.
 let coarse=false,cross=null,details=[];
 function resolve([mesh,span],ppm){
  mesh.visible=span*ppm>(mesh.visible?.32:.47)
 }
 return function update(camera,renderer,crossing){
  const focal=renderer.domElement.height*.5*camera.projectionMatrix.elements[5];
  const ppm=focal/Math.max(.001,camera.position.length()-72);
  const next=ppm<(coarse?1.45:1.12);
  if(next!==coarse){
   for(const [high,low] of longShots){
    high.visible=!next;
    low.visible=next
   }
   coarse=next
  }
  for(const feature of small)resolve(feature,ppm);
  if(crossing){
   if(cross!==crossing){cross=crossing;details=crossingDetails(cross)}
   const density=focal/Math.max(.001,camera.position.distanceTo(cross.position)-9);
   for(const feature of details)resolve(feature,density)
  }
 }
}
