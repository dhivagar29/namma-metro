import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Batch the stationary instrument housings in their suspended parent's space.
// Keep individual objects for articulation, indicators, dial faces and bumps.
export function batchPanel(panel:THREE.Group, moving:THREE.Object3D[], legends:THREE.Texture) {
 panel.updateWorldMatrix(true,true);
 const inverse=panel.matrixWorld.clone().invert();
 const buckets=new Map<string,THREE.Mesh[]>();
 function visit(node:THREE.Object3D) {
  if(moving.includes(node))return;
  if(node instanceof THREE.Mesh && !(node instanceof THREE.InstancedMesh)) {
   const mat=node.material;
   if((mat.isMeshStandardMaterial && !mat.bumpMap) || mat.map===legends){
    const id=mat.map===legends?'type':mat.metalness>.45?'metal':'paint';
    if(!buckets.has(id))buckets.set(id,[]);
    buckets.get(id)!.push(node);
   }
  }
  node.children.forEach(visit);
 }
 visit(panel);
 const batches:THREE.Mesh[]=[];
 for(const [kind,meshes] of buckets) {
  const parts=meshes.map(source=>{
   const g=source.geometry.index?source.geometry.toNonIndexed():source.geometry.clone();
   g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,source.matrixWorld));
   if(kind!=='type'){
    const count=g.attributes.position.count;
    const colors=new Float32Array(3*count);
    for(let i=0;i<count;i++)(source.material as THREE.MeshStandardMaterial).color.toArray(colors,i*3);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
   }
   return g;
  });
  const geometry=mergeGeometries(parts);
  parts.forEach(g=>g.dispose());
  if(!geometry)continue;
  const mat=kind==='type'?new THREE.MeshBasicMaterial({map:legends,transparent:true,depthWrite:false,toneMapped:false}):
   new THREE.MeshStandardMaterial({vertexColors:true,roughness:kind==='metal'?.38:.69,metalness:kind==='metal'?.66:.11});
  const batch=new THREE.Mesh(geometry,mat);
  panel.add(batch);
  batches.push(batch);
  meshes.forEach(mesh=>mesh.visible=false);
 }
 return ()=>{
  for(const batch of batches){
   panel.remove(batch);
   batch.geometry.dispose();
   (batch.material as THREE.Material).dispose();
  }
  buckets.forEach(meshes=>meshes.forEach(mesh=>mesh.visible=true));
 };
}
