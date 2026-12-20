import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { isEnclosed } from './corridor';
import type { Weather } from './duty';
import type { Simulation } from './simulation';
import { random } from './environment';
import { Blocks, type Block } from './geometry';

type Sim = MutableRefObject<Simulation>;
export const palettes = {
  Sunset: { fog: '#d4b3a4', sky: '#e1ebf9', ground: '#8a8487', sun: '#ffcf9c', intensity: 2.94, fill: 1.6 },
  Night: { fog: '#3c497e', sky: '#8cbaff', ground: '#ad76cc', sun: '#c6dfff', intensity: 1.6, fill: .85 },
  Monsoon: { fog: '#87a2af', sky: '#d3e4fa', ground: '#647b96', sun: '#fee0b8', intensity: 1.45, fill: 1.65 },
};

export function Horizon({ weather, simulation }: { weather: Weather; simulation: Sim }) {
  const sky = useLoader(THREE.TextureLoader, `/${weather}.webp`);
  const haze=useMemo(()=>new THREE.Uniform(new THREE.Color(palettes[weather].fog)),[weather]);
  const plane = useRef<THREE.Mesh>(null);
  const image = useMemo(() => {
    const texture = sky.clone();
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.MirroredRepeatWrapping;
    texture.repeat.set(-4, 1);
    texture.offset.x = 2.5;
    texture.needsUpdate = true;
    return texture;
  }, [sky]);
  useEffect(() => () => image.dispose(), [image]);
  useFrame(() => {
    const {position, elapsed} = simulation.current;
    plane.current!.rotation.y = Math.sin(position / 460) * .06;
    plane.current!.position.y = 145 - (weather === 'Sunset' ? Math.min(75, elapsed / 42) : 0);
  });
  return <mesh ref={plane} position={[0,145,0]} renderOrder={100}>
    <cylinderGeometry args={[540,540,610,64,1,true]}/>
    <meshBasicMaterial key={weather} map={image} side={THREE.BackSide} toneMapped={false} fog={false} onBeforeCompile={shader=>{
      shader.uniforms.haze=haze;
      shader.vertexShader='varying float elevation;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       elevation=(modelMatrix*vec4(position,1.)).y/540.;`);
      shader.fragmentShader='varying float elevation; uniform vec3 haze;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       // Let the sky meet the same haze as the far ends of the streamed roads.
       float grey=dot(outgoingLight,vec3(.2126,.7152,.0722));
       outgoingLight=mix(haze,mix(outgoingLight,vec3(grey),.23),smoothstep(-.02,.16,elevation));
       #include <opaque_fragment>`);
    }}/>
  </mesh>;
}

// Rain occupies a moving volume, so it streaks towards the camera at speed
// but stays outside the cab. All drops share a single draw call.
export function Rain({ simulation }: { simulation: Sim }) {
  const rain = useRef<THREE.LineSegments>(null);
  const points = useMemo(() => {
    const rng = random(341);
    const positions = new Float32Array(1200 * 6);
    for (let i = 0; i < positions.length; i += 6) {
      const x = rng() * 42 - 21, y = rng() * 20, z = -rng() * 40 - 1;
      positions.set([x,y,z,x+.05,y-.42,z],i);
    }
    return positions;
  }, []);
  useFrame(() => {
    const s = simulation.current;
    const mesh = rain.current!;
    mesh.visible = !isEnclosed(s.position);
    if (!mesh.visible) return;
    const attribute = mesh.geometry.getAttribute('position');
    for (let i = 0; i < attribute.count; i += 2) {
      const y = (points[i*3+1] + 20 - (s.elapsed * 14) % 20) % 20 - 4;
      const z = -1 - (40 - points[i*3+2] - s.position % 40) % 40;
      attribute.setXYZ(i, points[i*3], y, z);
      attribute.setXYZ(i+1, points[i*3+3], y-.42, z+s.speed*.02);
    }
    attribute.needsUpdate = true;
  });
  return <lineSegments ref={rain} frustumCulled={false}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[points.slice(),3]}/></bufferGeometry>
    <lineBasicMaterial color="#e0f4ff" transparent opacity={.34} depthWrite={false}/>
  </lineSegments>;
}

export function PlatformLights({ index }: { index: number }) {
  const artwork = useLoader(THREE.TextureLoader, '/murals.webp');
  const lights = useMemo(() => {
    const items: Block[] = [];
    for (const side of [-1, 1]) {
      const edge = side > 0 ? 2.12 : -6.32;
      items.push({ p: [edge,5.68,38], s: [.16,.16,156], color: '#ad4aff' });
      for (let z=-34; z<112; z+=7) {
        items.push({ p: [edge+side*1.7,5.38,z], s: [.17,.06,5.6], color: '#fff2ca' });
        items.push({ p: [edge,.77,z], s: [.18,.055,2.2], color: '#ffbf4c' });
      }
    }
    return items;
  }, []);
  const mural = useMemo(() => {
    const map = artwork.clone();
    map.colorSpace = THREE.SRGBColorSpace;
    map.repeat.set(6, .225);
    map.wrapS = THREE.RepeatWrapping;
    map.offset.y = (index % 4) * .25 + .012;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  }, [artwork,index]);
  useEffect(() => () => mural.dispose(), [mural]);
  return <>
    <Blocks items={lights} glow/>
    {[-1, 1].map(side => <mesh key={side} position={[side > 0 ? 7.28 : -11.48,3.52,38]} rotation={[0,-side*Math.PI/2,0]}>
      <planeGeometry args={[151,3.55]}/>
      <meshBasicMaterial map={mural} color="#cbc1de" toneMapped={false}/>
    </mesh>)}
  </>;
}
