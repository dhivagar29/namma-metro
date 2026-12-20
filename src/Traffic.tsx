import { memo, useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Simulation } from './simulation';
import { TRAFFIC_COUNT, trafficPose } from './traffic';
import { vehicleGeometry, vehicles } from './vehicles';

const fleet = vehicles.map((model,i)=>({
 model,
 slots:Array.from({length:TRAFFIC_COUNT},(_,n)=>n).filter(n=>(n+Math.floor(n/4))%4===i),
}));

export const Traffic = memo(function Traffic({simulation}:{simulation:MutableRefObject<Simulation>}) {
 const refs=useRef<THREE.InstancedMesh[]>([]);
 const models=useMemo(()=>vehicles.map(vehicleGeometry),[]);
 const pose=useMemo(()=>new THREE.Object3D(),[]);
 const last=useRef(-1);
 useLayoutEffect(()=>{
  for(const mesh of refs.current)mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return ()=>models.forEach(g=>g.dispose());
 },[models]);
 useFrame(()=>{
  const s=simulation.current,tick=Math.floor(s.elapsed*30);
  if(last.current===tick)return;
  last.current=tick;
  fleet.forEach(({slots},i)=>{
   const mesh=refs.current[i];
   let count=0;
   for(const n of slots){
    const car=trafficPose(n,s.position,s.elapsed);
    if(!car.visible || Math.abs(car.distance-s.position)>240)continue;
    pose.position.set(car.x,car.y+.085,-car.distance);
    pose.rotation.y=car.direction===1?0:Math.PI;
    pose.updateMatrix();mesh.setMatrixAt(count++,pose.matrix);
   }
   mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
  });
 });
 return <group name="corridor-traffic">
  {fleet.map(({model,slots},i)=><instancedMesh key={model} ref={m=>{if(m)refs.current[i]=m;}}
   args={[models[i],undefined,slots.length]} frustumCulled={false} receiveShadow>
   <meshStandardMaterial vertexColors roughness={.39} metalness={.13}/>
  </instancedMesh>)}
 </group>;
});
