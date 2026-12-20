import { memo, useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Simulation } from './simulation';
import { TRAFFIC_COUNT, trafficPose } from './traffic';
import { vehicleGeometry, vehicles, vehicleFinish } from './vehicles';

const colours=['#fffcf1','#acb6bb','#5a626c','#772e2a','#dfe4e5','#375877','#ede8dd','#383939'].map(c=>new THREE.Color(c));
const white=new THREE.Color(0xffffff);
const distribution=[0,1,2,0,3,2,0,1,2,0,2,3,0,1,2,0];
const fleet = vehicles.map((model,i)=>({
 model,
 slots:Array.from({length:TRAFFIC_COUNT},(_,n)=>n).filter(n=>distribution[(n%4*5+Math.floor(n/4))%16]===i),
}));

export const Traffic = memo(function Traffic({simulation,reverse}:{reverse:boolean;simulation:MutableRefObject<Simulation>}) {
 const refs=useRef<THREE.InstancedMesh[]>([]);
 const models=useMemo(()=>[false,true].flatMap(far=>vehicles.map(model=>vehicleGeometry(model,far))),[]);
 const pose=useMemo(()=>new THREE.Object3D(),[]);
 const last=useRef(-1);
 useLayoutEffect(()=>{
  for(const mesh of refs.current) {
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   mesh.setColorAt(0,white);
   mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  }
  return ()=>models.forEach(g=>g.dispose());
 },[models]);
 useFrame(()=>{
  const s=simulation.current,tick=Math.floor(s.elapsed*30);
  if(last.current===tick)return;
  last.current=tick;
  fleet.forEach(({slots},i)=>{
   const near=refs.current[i],far=refs.current[i+vehicles.length];
   near.count=far.count=0;
   for(const n of slots){
    const car=trafficPose(n,s.position,s.elapsed);
    const ahead=car.distance-s.position;
    if(!car.visible || (reverse?ahead>14||ahead< -150:ahead< -14||ahead>240))continue;
    pose.position.set(car.x,car.y+.085,-car.distance);
    pose.rotation.y=car.direction===1?0:Math.PI;
    pose.updateMatrix();
    const mesh=Math.abs(ahead)>85?far:near;
    mesh.setColorAt(mesh.count,i===1||i===3?white:colours[(n+Math.floor(n/4)*2)%colours.length]);
    mesh.setMatrixAt(mesh.count++,pose.matrix);
   }
   for(const mesh of [near,far])if(mesh.count>0){
    mesh.instanceColor!.needsUpdate=true;
    mesh.instanceMatrix.needsUpdate=true;
   }
  });
 });
 return <group name="corridor-traffic">
  {models.map((geometry,i)=><instancedMesh key={i} ref={m=>{if(m)refs.current[i]=m;}}
   args={[geometry,undefined,fleet[i%vehicles.length].slots.length]} frustumCulled={false} receiveShadow>
   <meshStandardMaterial onBeforeCompile={vehicleFinish} vertexColors roughness={.28} metalness={.13}/>
  </instancedMesh>)}
 </group>;
});
