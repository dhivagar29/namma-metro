import { memo, useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Blocks, type Block, type V3 } from './geometry';
import type { Simulation } from './simulation';
import { stationPosition } from './routes';

// Tile texture includes tactile warning studs, edge paint, grout, soffit
// shade and contact falloff along the wall. Repeat once per column bay.
function paving() {
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=1024;
 const c=canvas.getContext('2d')!;
 c.fillStyle='#747779';c.fillRect(0,0,512,1024);
 for(let i=0;i<10;i++)for(let j=0;j<20;j++){
  c.fillStyle=(i+j)%2?'#aaa9a4':'#b2afa7';
  c.fillRect(i*51.2,j*51.2,50.5,50.5);
 }
 c.fillStyle='#444952';c.fillRect(0,0,12,1024);
 c.fillStyle='#ffbf34';c.fillRect(12,0,33,1024);
 c.fillStyle='#705323';
 for(let i=16;i<44;i+=7)for(let j=4;j<1024;j+=8)c.fillRect(i,j,2,3);
 c.fillStyle='#f6e4bd';c.fillRect(64,0,3,1024);
 const grad=c.createLinearGradient(0,0,512,0);
 grad.addColorStop(0,'#26303c33');grad.addColorStop(.35,'#26303c00');grad.addColorStop(.94,'#131b2aa8');
 c.fillStyle=grad;c.fillRect(0,0,512,1024);
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
 map.wrapT=THREE.RepeatWrapping;map.repeat.y=11;map.anisotropy=8;
 return map;
}
export const Platform=memo(function Platform({index,simulation}:{index:number;simulation:MutableRefObject<Simulation>}) {
 const tiles=useMemo(paving,[]);
 useEffect(()=>()=>tiles.dispose(),[tiles]);
 const lamp=useRef<THREE.MeshBasicMaterial>(null);
 const fittings=useMemo(()=>{
  const items:Block[]=[];
  const add=(p:V3,s:V3,color:string,r?:V3)=>items.push({p,s,color,r});
  for(const side of [-1,1]){
   const lip=side>0?1.51:-5.71, x=lip+side*3;
   add([lip+side*.34,.74,38],[.69,.29,152],'#666d71');
   add([lip+side*.035,.62,38],[.07,.1,152],'#212d37');
   for(const dx of [.46,1.5,4.9]) add([lip+side*dx,5.52,38],[.14,.25,152],'#576469');
   for(let z=-35;z<114;z+=14) {
    add([x+side*1.28,1.03,z],[.68,.24,.76],'#53585c');
    for(const dir of [-1,1]) {
     add([x+side*1.28+dir*.77,4.95,z],[.14,1.9,.18],'#8d9a9c',[0,0,-dir*.91]);
     add([x+side*1.49,1.11,z+5+dir*.17],[1.5,.46,.07],'#303b42');
    }
    add([x+side*2.69,3.33,z],[.11,4.9,.18],'#3f505d');
    add([x,5.6,z+7],[6.4,.12,.15],'#5b6266');
   }
  }
  for(let z=-7;z<=108;z+=28) {
   add([-2.1,6.19,z],[19.4,.19,.23],'#596774');
   add([-2.1,6.99,z],[19.4,.13,.17],'#849597');
   for(let j=0;j<16;j++)add([-11.1+j*1.2,6.59,z],[.077,1.45,.12],'#849597',[0,0,j%2?.98:-.98]);
  }
  // The departure aspect is linked to this station's door interlock.
  add([1.78,2.07,-15],[.081,2.4,.081],'#313940');
  add([1.78,3.03,-15],[.43,.68,.24],'#11171e');
  add([1.78,3.38,-14.92],[.5,.05,.45],'#2d353a');
  return items;
 },[]);
 useFrame(()=>{
  const s=simulation.current;
  const released=s.position>stationPosition(index)+8 || s.target>index;
  lamp.current!.color.set(released?'#5eff9f':'#ff473b');
 });
 return <>
  <Blocks items={fittings}/>
  {[-1,1].map(side=><mesh key={side} receiveShadow position={[side>0?4.45:-8.65,.93,38]} rotation={[-Math.PI/2,0,side>0?0:Math.PI]}>
   <planeGeometry args={[5.9,152]}/><meshStandardMaterial map={tiles} roughness={.45}/>
  </mesh>)}
  <mesh position={[1.78,3.08,-14.86]}><circleGeometry args={[.163,20]}/><meshBasicMaterial ref={lamp} toneMapped={false}/></mesh>
 </>;
});
