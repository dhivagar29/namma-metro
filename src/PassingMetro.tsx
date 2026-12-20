import { memo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Simulation } from './simulation';
import { passingMetro } from './liveliness';
import type { Weather } from './duty';
import { PlayerTrain } from './PlayerTrain';

// Eastbound service shares the player's body tooling and follows the same
// nose position as the spatial audio. Its doors remain locked throughout.
export const PassingMetro = memo(function PassingMetro({ simulation,weather,eco }: { eco:boolean; weather:Weather; simulation: MutableRefObject<Simulation> }) {
 const train=useRef<THREE.Group>(null);
 useFrame(()=>{
  const pass=passingMetro(simulation.current);
  train.current!.position.z=pass.nose;
  train.current!.visible=pass.visible && (!eco || pass.nose > -260);
 });
 return <group ref={train} rotation={[0,Math.PI,0]} position={[-4.2,0,-630]}>
  <PlayerTrain weather={weather} simulation={simulation} eastbound/>
 </group>;
});
