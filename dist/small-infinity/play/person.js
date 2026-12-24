// A standing figure in yard coordinates. Each person keeps a fixed pose and location.
import {carX,carZ} from './land.js';
import * as T from './three.module.js';
export function surveyor(soft){
 const g=new T.Group(),v=(...p)=>new T.Vector3(...p),up=v(0,1,0);
 const skin=0xad6945,jacket=0xeda531,blue=0x193043,dark=0x241e23,shoe=0x192422;
 function ball(c,x,y,z,a,b,d){
  const o=new T.Mesh(new T.SphereGeometry(1,16,12),new T.MeshLambertMaterial({color:c}));
  o.position.set(x,y,z);o.scale.set(a,b,d);g.add(o);return o
 }
 function link(c,p,q,r,t,aspect=1){
  const a=v(...p),b=v(...q);
  const o=new T.Mesh(new T.CylinderGeometry(t,r,a.distanceTo(b),16),new T.MeshLambertMaterial({color:c}));
  o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(up,b.sub(a).normalize());o.scale.z=aspect;g.add(o)
 }
 for(const s of [-1,1]){
  const ankle=[s*144,90,44*s],knee=[s*133,504,54*s+22],hip=[s*94,895,0];
  link(blue,ankle,knee,56,78,.92);link(blue,knee,hip,78,98);
  ball(blue,...knee,79,80,76);ball(shoe,s*144,51,44*s+49,75,50,145).rotation.y=s*.18;
  // Shoes rest on a flat tread over their full footprint.
  const sole=new T.Mesh(new T.CylinderGeometry(1,.993,26.02,32),new T.MeshLambertMaterial({color:0xe8e0d1}));
  sole.scale.set(77,1,148);sole.rotation.y=s*.18;sole.position.set(s*144,12.99,44*s+49);g.add(sole);
  ball(0xe8e0d1,s*144,25.8,44*s+49,76.7,10,147.5).rotation.y=s*.18;
 }
 ball(blue,0,905,0,185,123,132);
 link(jacket,[0,884,0],[0,1330,0],191,211,.68);
 ball(jacket,0,1316,0,218,107,142);
 link(skin,[0,1375,0],[0,1555,0],76,66);
 ball(skin,0,1589,12,100,132,107);
 ball(dark,0,1645,-10,108,105,116);
 ball(dark,0,1592,-53,104,100,74);
 // Facial landmarks and jacket trim stay legible in the upward close-up.
 ball(skin,0,1586,111,15,21,19);
 const seam=0x663d25;
 for(const side of [-1,1]){
  const edge=side*34;
  const eye=ball(0x271916,edge,1610,111,7.5,10.5,5.2);
  eye.rotation.y=side*.32;
  ball(0xffe9c7,edge-2,1614,116,2.1,2.1,1.5);
  link(dark,[side*21,1632,110],[side*36,1635,105],3.6,4.6);
  link(dark,[side*36,1635,105],[side*49,1631,99],4.6,3.2);
  link(seam,[0,1556,117],[side*14,1557,115],2.5,2.3);
  link(seam,[side*14,1557,115],[side*24,1561,113],2.3,1.5);
  link(0x775126,[side*122,1080,103],[side*62,998,128],6,6);
  link(blue,[side*42,1344,132],[side*53,1240,140],3.2,3.2);
  ball(0xc8bc9c,side*53,1240,140,4.4,9,4.4);
 }
 link(0x684b29,[0,924,131],[0,1320,144],4,4);
 ball(0xd3ba73,0,1310,148,7,14,5);
 ball(0x294643,0,1411,-40,151,60,117);
 for(let s of [-1,1]){
  const shoulder=[182*s,1322,0],elbow=[247*s,1074,24],wrist=[265*s,851,94];
  ball(jacket,...shoulder,69,89,84);link(jacket,elbow,shoulder,57,74);
  ball(jacket,...elbow,63,65,61);link(jacket,wrist,elbow,43,59);
  ball(skin,270*s,806,97,40,76,42);
  ball(skin,100*s,1584,4,15,29,19)
 }
 // Batch the small pieces so all five figures can stay in the world.
 const vertices=[],normals=[],colors=[],indices=[],pt=v(),normal=new T.Matrix3();
 for(const part of [...g.children]){
  part.updateMatrix();normal.getNormalMatrix(part.matrix);
  const mesh=part.geometry,base=vertices.length/3;
  for(let i=0;i<mesh.attributes.position.count;i++){
   pt.fromBufferAttribute(mesh.attributes.position,i).applyMatrix4(part.matrix);
   vertices.push(pt.x,pt.y,pt.z);
   pt.fromBufferAttribute(mesh.attributes.normal,i).applyNormalMatrix(normal);
   normals.push(pt.x,pt.y,pt.z);
   colors.push(...part.material.color.toArray());
  }
  for(const i of mesh.index.array)indices.push(base+i);
  g.remove(part);part.geometry.dispose();part.material.dispose();
 }
 const body=new T.BufferGeometry();
 for(const [name,data] of [['position',vertices],['normal',normals],['color',colors]])
  body.setAttribute(name,new T.Float32BufferAttribute(data,3));
 body.setIndex(indices);body.computeBoundingSphere();
 g.add(new T.Mesh(body,new T.MeshLambertMaterial({vertexColors:true})));
 const sh=new T.Mesh(new T.PlaneGeometry(1020,670),new T.MeshBasicMaterial({map:soft,transparent:true,color:0x0d1814,depthWrite:false,opacity:.86}));
 sh.rotation.x=-Math.PI/2;sh.position.y=1;g.add(sh);
 g.name='Standing person · 5.7 ft';return g;
}
export const people={8:[-1220,-2300,.54],9:[1390,-4900,.31],11:[carX+2640,carZ+720,-.58],12:[-3850,-8500,-.24],13:[9270,1470,.16]};
