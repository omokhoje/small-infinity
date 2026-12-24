import {Ray,Triangle,Vector3,Matrix4} from './three.module.js';

// Static world-space surface BVH. Geometry stays at double precision after
// applying the landmark transform, including rotations on individual parts.
export function contactIndex(group){
 group.updateWorldMatrix(true,true);
 const parts=[];
 let capacity=0;
 group.traverse(mesh=>{
  if(!mesh.isMesh||mesh.userData.noContact||mesh.userData.renderOnly)return;
  const geo=mesh.geometry,pos=geo.attributes.position,idx=geo.index;
  if(!pos)return;
  const include=(material,first,count)=>{
   if(!material||!material.visible||material.opacity<.99||material.alphaTest>0||!material.depthWrite)return;
   const start=Math.max(first,geo.drawRange.start);
   const end=Math.min(first+count,geo.drawRange.start+geo.drawRange.count,idx?idx.count:pos.count);
   if(start+2>=end)return;
   function add(matrix){
    parts.push({matrix,pos,idx,start,end});
    capacity+=Math.floor((end-start)/3);
   }
   if(mesh.isInstancedMesh){
    for(let j=0;j<mesh.count;j++){
     const local=new Matrix4();
     mesh.getMatrixAt(j,local);
     add(local.premultiply(mesh.matrixWorld));
    }
   }else add(mesh.matrixWorld);
  };
  if(Array.isArray(mesh.material)){
   for(const g of geo.groups)include(mesh.material[g.materialIndex],g.start,g.count);
  }else include(mesh.material,0,Infinity);
 });
 if(!capacity)return ()=>Infinity;
 const triangles=new Float64Array(9*capacity),order=new Uint32Array(capacity);
 const tri=new Triangle(),tmp=new Vector3(),axis=new Vector3();
 let n=0;
 for(const {matrix,pos,idx,start,end} of parts){
  const vertex=(v,i)=>v.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(matrix);
  for(let j=start;j+2<end;j+=3){
   const a=vertex(tri.a,j),b=vertex(tri.b,j+1),c=vertex(tri.c,j+2);
   // Poles of revolved shapes may contain zero-area triangles.
   if(tmp.subVectors(b,a).cross(axis.subVectors(c,a)).lengthSq()<1e-28)continue;
   const k=9*n;
   a.toArray(triangles,k);b.toArray(triangles,k+3);c.toArray(triangles,k+6);
   order[n++]=k;
  }
 }
 if(!n)return ()=>Infinity;
 // Partition in place by the widest span of triangle centers. A depth
 // guard bounds the stack cost even on exponentially spaced surfaces.
 function build(lo,hi,depth){
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  let ax=Infinity,ay=Infinity,az=Infinity,bx=-Infinity,by=-Infinity,bz=-Infinity;
  const t=triangles;
  for(let i=lo;i<hi;i++){
   const k=order[i];
   x0=Math.min(x0,t[k],t[k+3],t[k+6]);x1=Math.max(x1,t[k],t[k+3],t[k+6]);
   y0=Math.min(y0,t[k+1],t[k+4],t[k+7]);y1=Math.max(y1,t[k+1],t[k+4],t[k+7]);
   z0=Math.min(z0,t[k+2],t[k+5],t[k+8]);z1=Math.max(z1,t[k+2],t[k+5],t[k+8]);
   const x=t[k]+t[k+3]+t[k+6],y=t[k+1]+t[k+4]+t[k+7],z=t[k+2]+t[k+5]+t[k+8];
   ax=Math.min(ax,x);bx=Math.max(bx,x);ay=Math.min(ay,y);by=Math.max(by,y);az=Math.min(az,z);bz=Math.max(bz,z);
  }
  const node={x0,y0,z0,x1,y1,z1,lo,hi,left:null,right:null};
  if(hi-lo<=8)return node;
  const dx=bx-ax,dy=by-ay,dz=bz-az,dim=dx>dy&&dx>dz?0:dy>dz?1:2;
  const mid=.5*(dim===0?ax+bx:dim===1?ay+by:az+bz);
  let split=lo;
  if(depth<30)for(let i=lo;i<hi;i++){
   const k=order[i]+dim;
   if(t[k]+t[k+3]+t[k+6]<mid){
    const entry=order[i];order[i]=order[split];order[split++]=entry;
   }
  }
  if(split===lo||split===hi)split=(lo+hi)>>>1;
  node.left=build(lo,split,depth+1);node.right=build(split,hi,depth+1);
  return node;
 }
 const root=build(0,n,0),point=new Vector3(),closest=new Vector3();
 let best=Infinity,found=false;
 function bound(node){
  const dx=Math.max(0,node.x0-point.x,point.x-node.x1);
  const dy=Math.max(0,node.y0-point.y,point.y-node.y1);
  const dz=Math.max(0,node.z0-point.z,point.z-node.z1);
  return dx*dx+dy*dy+dz*dz;
 }
 function visit(node){
  if(node.left){
   let a=node.left,b=node.right,d=bound(a),e=bound(b);
   if(d>e){const t=a;a=b;b=t;const q=d;d=e;e=q}
   if(d<=best)visit(a);
   if(e<=best)visit(b);
   return;
  }
  for(let j=node.lo;j<node.hi;j++){
   const k=order[j];
   tri.a.fromArray(triangles,k);tri.b.fromArray(triangles,k+3);tri.c.fromArray(triangles,k+6);
   tri.closestPointToPoint(point,tmp);
   const d=tmp.distanceToSquared(point);
   if(d<=best){
    best=d;closest.copy(tmp);found=true;
   }
  }
 }
 function nearest(p,maxDistance,result){
  if(maxDistance<0)return Infinity;
  point.copy(p);best=maxDistance*maxDistance;found=false;
  if(bound(root)<=best)visit(root);
  if(!found)return Infinity;
  result.copy(closest);return Math.sqrt(best);
 };
 // The same triangles used by touch and climbing also define walkable
 // heights. Restrict the query to the layer below the player's feet so
 // that the bench, roof and porch never attract a walker underneath.
 let x,z,ceiling,top;
 function column(node){
  if(node.y1<top||node.y0>ceiling||x<node.x0-1e-8||x>node.x1+1e-8||z<node.z0-1e-8||z>node.z1+1e-8)return;
  if(node.left){
   const a=node.left,b=node.right;
   if(a.y1>b.y1){column(a);column(b)}else{column(b);column(a)}
   return
  }
  const t=triangles;
  for(let j=node.lo;j<node.hi;j++){
   const k=order[j],u=x-t[k],v=z-t[k+2];
   const ax=t[k+3]-t[k],az=t[k+5]-t[k+2],bx=t[k+6]-t[k],bz=t[k+8]-t[k+2];
   const den=ax*bz-az*bx;
   if(Math.abs(den)<1e-18)continue;
   const a=(u*bz-v*bx)/den,b=(ax*v-az*u)/den;
   if(a< -1e-10||b< -1e-10||a+b>1.0000000001)continue;
   const y=t[k+1]+a*(t[k+4]-t[k+1])+b*(t[k+7]-t[k+1]);
   if(y<=ceiling&&y>top)top=y
  }
 }
 nearest.height=(px,pz,lo,hi)=>{
  x=px;z=pz;top=lo;ceiling=hi;
  column(root);
  return top
 };
 // Two-sided continuous segment cast. Distances are in world units.
 // Test both windings so a flyer can touch the underside of a surface.
 const ray=new Ray(),normal=new Vector3();
 let dist,invX,invY,invZ;
 function trace(node){
  const o=ray.origin;
  const x0=(node.x0-o.x-1e-9)*invX,x1=(node.x1-o.x+1e-9)*invX;
  const y0=(node.y0-o.y-1e-9)*invY,y1=(node.y1-o.y+1e-9)*invY;
  const z0=(node.z0-o.z-1e-9)*invZ,z1=(node.z1-o.z+1e-9)*invZ;
  const lo=Math.max(0,Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1));
  const hi=Math.min(dist,Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1));
  if(hi<lo)return;
  if(node.left){trace(node.left);trace(node.right);return}
  for(let j=node.lo;j<node.hi;j++){
   const k=order[j];
   tri.a.fromArray(triangles,k);tri.b.fromArray(triangles,k+3);tri.c.fromArray(triangles,k+6);
   if(!ray.intersectTriangle(tri.a,tri.b,tri.c,false,tmp))continue;
   const d=tmp.distanceTo(o);
   if(d>dist||d<1e-10)continue;
   dist=d;found=true;tri.getNormal(normal);
   if(normal.dot(ray.direction)>0)normal.negate()
  }
 }
 nearest.cast=(start,unit,limit,out)=>{
  ray.set(start,unit);dist=limit;found=false;
  invX=1/(unit.x||1e-30);invY=1/(unit.y||1e-30);invZ=1/(unit.z||1e-30);
  trace(root);
  if(!found)return Infinity;
  if(out)out.copy(normal);
  return dist
 };
 return nearest;
}
