import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { Block } from './geometry';
import type { CorridorSlice } from './corridor';
import { makeSurface, makeTunnel, type Plate } from './landmarks';
import { leafMap, sprays, streetAtlas } from './streetscape';
import { BOX_SLOTS, ENV_FINISHES } from './environment';
import { createMineralTexture, mineralMaterial } from './environment-materials';

// Full-depth shop buildings use storeys from the atlas. The thin glazing
// ribbons of unique landmarks keep their own mullions and recessed rooms.
function cityGlass(street:THREE.Texture) {
 const glass = new THREE.MeshStandardMaterial(ENV_FINISHES.glass);
 glass.onBeforeCompile = shader => {
  shader.uniforms.storeys={value:street};
  const varying = '\nvarying vec3 facade;\n';
  shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
   #include <begin_vertex>
   vec3 p = (instanceMatrix * vec4(position, 1.)).xyz;
   float height=length(instanceMatrix[1].xyz);
   float depth=length(instanceMatrix[2].xyz);
   facade = vec3(p.x+p.z, p.y, -1.);
   if(height>=7. && depth>8. && length(instanceMatrix[0].xyz)>8.) {
    float style=mod(floor(abs(instanceMatrix[3].x)*17.)+step(.5,abs(normal.x))*3.,8.);
    facade=vec3(uv.x,uv.y*floor(height/3.35+.5),style);
   }`);
  shader.fragmentShader = 'uniform sampler2D storeys;'+varying + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
   #include <emissivemap_fragment>
   if(facade.z>=0.) {
    float shop=1.-step(1.,facade.y);
    // Perspective interpolation can perturb an integer ID by one ulp.
    float style=floor(facade.z+.5);
    vec2 tile=vec2(mod(style,2.),floor(style/2.)*2.+shop);
    vec2 st=vec2(facade.x,1.-fract(facade.y));
    vec2 atlas=(tile+mix(vec2(.006,.025),vec2(.994,.975),st))*vec2(.5,.125);
    atlas.y=1.-atlas.y;
    vec2 full=facade.xy*vec2(.5,.125);
    vec3 texel=textureGrad(storeys,atlas,dFdx(full),dFdy(full)).rgb;
    diffuseColor.rgb=texel*(.75+.48*diffuseColor.rgb);
    totalEmissiveRadiance+=texel*(.05+.59*smoothstep(.65,.95,texel.r)*step(texel.b,.36)+.19*shop);
   } else {
    vec2 pane=facade.xy/vec2(1.7,3.2);
    vec2 f=fract(pane);
    float room=fract(sin(dot(floor(pane),vec2(12.98,78.23)))*43758.54);
    float frame=smoothstep(.01,.055,min(f.x,1.-f.x));
    float blind=step(.3+room*.6,f.y);
    diffuseColor.rgb*=frame*(.5+room+.25*blind);
    totalEmissiveRadiance+=frame*mix(vec3(.018,.055,.082),vec3(.85,.44,.16),step(.75,room))*(.28+f.y*.72)*(1.-.56*blind);
   }`);
 };
 return glass;
}

export function createCorridorAssets() {
 const mineral = createMineralTexture();
 const leaves=leafMap();
 const street=typeof document==='undefined'?new THREE.Texture():streetAtlas();
 return {
  mineral, leaves, street,
  box: new THREE.BoxGeometry(), canopy: sprays(), round: new THREE.SphereGeometry(1, 16, 10),
  solid: mineralMaterial(ENV_FINISHES.solid, mineral),
  concrete: mineralMaterial(ENV_FINISHES.concrete, mineral),
  steel: new THREE.MeshStandardMaterial(ENV_FINISHES.steel),
  glass: cityGlass(street),
  glow: new THREE.MeshBasicMaterial({ toneMapped: false }),
  foliage: new THREE.MeshStandardMaterial({...ENV_FINISHES.foliage,map:leaves,alphaTest:.29,side:THREE.DoubleSide,emissive:0x0b1406}),
 };
}
type Assets = ReturnType<typeof createCorridorAssets>;
const AssetsContext = createContext<Assets | null>(null);
export function CorridorAssets({ children, eco }: { children: ReactNode; eco:boolean }) {
 const assets = useMemo(createCorridorAssets, []);
 // Six interleaved sprays still span every direction, with much less
 // overdraw under the canopy. Truncate the shared draw, no new buffers.
 useLayoutEffect(()=>{assets.canopy.setDrawRange(0,eco?36:Infinity);},[assets,eco]);
 useEffect(() => () => Object.values(assets).forEach(asset => asset.dispose()), [assets]);
 return <AssetsContext.Provider value={assets}>{children}</AssetsContext.Provider>;
}
const Instances = memo(function Instances({ items, geometry, material }: { items: Block[]; geometry: THREE.BufferGeometry; material: THREE.Material }) {
 const ref = useRef<THREE.InstancedMesh>(null);
 useLayoutEffect(() => {
  const mesh = ref.current!; const dummy = new THREE.Object3D(); const color = new THREE.Color();
  items.forEach((item, i) => {
   dummy.position.set(...item.p); dummy.rotation.set(...(item.r ?? [0, 0, 0])); dummy.scale.set(...item.s); dummy.updateMatrix();
   mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, color.set(item.color));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  // Shared geometries/materials belong to CorridorAssets. Instance buffers
  // belong to this chunk and must be released when it leaves the window.
  return () => { mesh.dispose(); };
 }, [items]);
 return <instancedMesh receiveShadow castShadow={!(material instanceof THREE.MeshBasicMaterial)} ref={ref} args={[geometry, material, items.length]} dispose={null}/>;
});

function makePlates(plates: Plate[]) {
 const canvas = document.createElement('canvas');
 canvas.width = 1024; canvas.height = THREE.MathUtils.ceilPowerOfTwo(Math.max(1, plates.length) * 160);
 const ctx = canvas.getContext('2d')!;
 const vertices: number[] = [], uvs: number[] = [], indices: number[] = [];
 plates.forEach((plate, i) => {
  const row=i*160;
  ctx.fillStyle=plate.color;ctx.fillRect(0,row,1024,160);
  ctx.fillStyle='rgba(6,18,25,.24)';ctx.fillRect(0,row,1024,153);
  ctx.fillStyle='#d5b878';ctx.fillRect(0,row+153,1024,7);
  ctx.textAlign='center';ctx.fillStyle='#fff5df';
  let fontSize=70;
  do {ctx.font=`600 ${fontSize--}px Arial, sans-serif`;} while(ctx.measureText(plate.text).width>958&&fontSize>20);
  ctx.shadowColor='#10191e';ctx.shadowBlur=3;ctx.shadowOffsetY=2;
  ctx.fillText(plate.text,512,row+91);ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.font='24px Arial, sans-serif';ctx.fillStyle='#c9d7d1';ctx.fillText(plate.sub,512,row+132,955);
  const [x,y,z]=plate.p,w=plate.width,h=w*160/1024,v=vertices.length/3;
  vertices.push(x-w/2,y-h/2,z, x+w/2,y-h/2,z, x+w/2,y+h/2,z, x-w/2,y+h/2,z);
  const top=1-row/canvas.height,bottom=1-(row+160)/canvas.height;
  uvs.push(0,bottom,1,bottom,1,top,0,top);indices.push(v,v+1,v+2,v,v+2,v+3);
 });
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeBoundingSphere();
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 texture.anisotropy=4;
 const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false});
 return {geometry,texture,material};
}
const Plates = memo(function Plates({ items }: { items: Plate[] }) {
 const atlas=useMemo(()=>makePlates(items),[items]);
 useEffect(()=>()=>{atlas.geometry.dispose();atlas.texture.dispose();atlas.material.dispose();},[atlas]);
 return <mesh geometry={atlas.geometry} material={atlas.material} dispose={null}/>;
});
export const CorridorChunk = memo(function CorridorChunk({ slice, distant, lean }: { lean:boolean; slice: CorridorSlice; distant: boolean }) {
 const assets=useContext(AssetsContext)!;
 const kit=useMemo(()=>{
  const result=slice.tunnel?makeTunnel(slice):makeSurface(slice);
  // A single moulded slab still carries both rails on small screens.
  // Subpixel clips on every rail seat cost four instances per sleeper.
  if(lean)result.steel=result.steel.filter(({s})=>s[0]!==.24 || s[2]!==.31);
  if(distant) {
   // Beyond 160 m, omit subpixel fasteners, sleepers and railings. Keep
   // continuous rail heads, deck, tunnel shells and building silhouettes.
   for(const slot of ['steel','concrete','solid'] as const) {
    result[slot]=result[slot].filter(({s})=>Math.max(...s)>2.5);
   }
  }
  return result;
 },[slice,distant,lean]);
 return <group userData={{length:slice.end-slice.start}} name={`corridor:${slice.key}:${slice.tunnel?'tunnel':slice.hop.layout}`} position={[0,0,-slice.start]}>
  {BOX_SLOTS.map(slot=>kit[slot].length>0&&<Instances key={slot} items={kit[slot]} geometry={assets.box} material={assets[slot]}/>)}
  {kit.foliage.length>0&&<Instances items={kit.foliage} geometry={assets.canopy} material={assets.foliage}/>}
  {kit.round.length>0&&<Instances items={kit.round} geometry={assets.round} material={assets.solid}/>}
  {kit.plates.length>0&&<Plates items={kit.plates}/>}
 </group>;
},(a,b)=>a.lean===b.lean&&a.distant===b.distant&&a.slice.key===b.slice.key&&a.slice.start===b.slice.start&&a.slice.end===b.slice.end);
