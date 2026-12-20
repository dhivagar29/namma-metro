import { adjustQuality, displayDistance, resolution } from './render-budget';
import { memo, Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { kannada, stations, stationPosition } from './routes';
import type { Control, Simulation } from './simulation';
import { cabMotion, dutyLight } from './liveliness';
import { Traffic } from './Traffic';
import { Cab } from './Cab';
import { Platform } from './Platform';
import { PassingMetro } from './PassingMetro';
import { Passengers } from './Passengers';
import { Blocks, type Block, type V3 } from './geometry';
import { CHUNK_M, groundHeight, isEnclosed, nearbySlices } from './corridor';
import { CorridorAssets, CorridorChunk } from './CorridorChunk';
import { Billboard } from './Billboard';
import { nearbyBillboards, soldBoardSource } from './billboards';
import { PlayerTrain } from './PlayerTrain';
import { Horizon, palettes, PlatformLights, Rain } from './Atmosphere';
import type { Weather, Camera } from './duty';
type Props = { stepTime: MutableRefObject<number>; simulation: MutableRefObject<Simulation>; control: MutableRefObject<Control>; paused: boolean; cameraMode: Camera; weather: Weather; loaded: () => void };
// Avoid starting a software renderer with MSAA and a shadow atlas. Keep
// hardware quality adaptive too, since mobile fill rate varies considerably.
function softwareRenderer() {
 const context=document.createElement('canvas').getContext('webgl2');
 if(!context)return true;
 const info=context.getExtension('WEBGL_debug_renderer_info');
 const renderer=info?context.getParameter(info.UNMASKED_RENDERER_WEBGL):'';
 context.getExtension('WEBGL_lose_context')?.loseContext();
 return /swiftshader|llvmpipe|software/i.test(renderer);
}
const software=softwareRenderer();
const mobile=matchMedia('(pointer: coarse)').matches;
// Fetch independent maps together when the lazy 3D bundle starts.
for(const asset of ['facades','windows','rain-tree'])
 useLoader.preload(THREE.TextureLoader,'/textures/'+asset+'.webp');
const PURPLE = '#71358f';
function Sign({ text, sub, p, repeats=[], width = 8, color = PURPLE, mark }: { text: string; sub: string; p: V3; repeats?:V3[]; width?: number; color?: string; mark?: 'kanaka' }) {
 const texture = useMemo(() => {
  const canvas = document.createElement('canvas'); canvas.width = text==='S'?320:1536; canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  const paint = () => {
   if(text==='S'){
    ctx.fillStyle='#ffca43';ctx.fillRect(0,0,320,320);
    ctx.fillStyle='#151a26';ctx.textAlign='center';
    ctx.font='900 242px sans-serif';ctx.fillText('S',160,220);
    ctx.font='bold 54px sans-serif';ctx.fillText(sub,160,290);
    return;
   }
   ctx.fillStyle = color; ctx.fillRect(0, 0, 1536, 320);
   ctx.fillStyle = '#e9e0c9'; ctx.fillRect(0, 304, 1536, 16);
   // Fictional Kanaka Filters mark — geometric only, not a real trademark.
   if (mark === 'kanaka') {
    ctx.fillStyle = '#1f2d33'; ctx.beginPath(); ctx.moveTo(118, 70); ctx.lineTo(198, 70); ctx.lineTo(158, 138); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f0c96a'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(158, 168, 36, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#f0c96a'; ctx.beginPath(); ctx.arc(158, 168, 14, 0, Math.PI * 2); ctx.fill();
   }
   ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
   const textX = mark === 'kanaka' ? 860 : 768;
   let size = 74;
   do { ctx.font = `600 ${size--}px Arial, "Noto Sans Kannada", "Nirmala UI", sans-serif`; } while (ctx.measureText(text).width > (mark === 'kanaka' ? 1180 : 1440) && size > 20);
   ctx.fillText(text, textX, 144);
   ctx.font = '48px "Noto Sans Kannada", "Nirmala UI", Tunga, sans-serif'; ctx.fillText(sub, textX, 248, mark === 'kanaka' ? 1180 : 1440);
  };
  paint();
  const result = new THREE.CanvasTexture(canvas); result.colorSpace = THREE.SRGBColorSpace; result.anisotropy = 4;
  result.userData.repaint = paint;
  return result;
 }, [text, sub, color, mark]);
 useEffect(() => {
  let disposed=false;
  const repaint=()=>{if(!disposed){texture.userData.repaint();texture.needsUpdate=true;}};
  document.fonts.addEventListener('loadingdone',repaint);
  void document.fonts.load('48px "Noto Sans Kannada"').then(repaint).catch(()=>{});
  return()=>{disposed=true;document.fonts.removeEventListener('loadingdone',repaint);texture.dispose();};
 }, [texture]);
 return <>{([p,...repeats]).map((pos,i)=><mesh key={i} position={pos}><planeGeometry args={[width, text==='S'?width:width * 320 / 1536]}/><meshBasicMaterial map={texture} side={THREE.DoubleSide} toneMapped={false} onBeforeCompile={shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 signUv=gl_FrontFacing?vMapUv:vec2(1.-vMapUv.x,vMapUv.y);
   diffuseColor*=texture2D(map,signUv);`);
 }}/></mesh>)}</>;
}
const Station = memo(function Station({ index, simulation, reverse }: { reverse:boolean; index: number; simulation: MutableRefObject<Simulation> }) {
 const underground = index >= 19 && index <= 23;
 const kit = useMemo(() => {
  const blocks: Block[] = [];
  const add = (p:V3,s:V3,color:string,r?:V3)=>blocks.push({p,s,color,r});
  for(const side of [-1,1]) {
   const center = side===1 ? 5 : -9.2;
   add([center,.4,38],[5.9,.9,152],'#9ca5a5');
   add([center+side*2.4,3.2,38],[.15,4.7,152],underground?'#8b999f':'#657d7b');
   add([center+side*2.3,2,38],[.08,.4,152],PURPLE);
   add([center,5.8,38],[6.6,.22,158],underground?'#52616e':'#bdc5c1');
   add([center,5.53,-40],[6.6,.4,.4],PURPLE);
   for(let z=-35;z<=112;z+=14) {
    add([center+side*.8,3.25,z],[.42,5,.5],'#aeb6b3');
    add([center+side*.8,1.65,z],[.46,.8,.54],PURPLE);
    add([center,5.5,z],[6.5,.23,.24],'#6c7d80');
    add([center,5.64,z+3],[.18,.04,7],'#f9eed2');
    add([center+side,1.33,z+5],[1.7,.13,.5],'#596a73');
    add([center+side,1.62,z+5.22],[1.7,.55,.08],'#596a73');
   }
  }
  // Seat the double-sided header above its beam so it reads from both
  // directions. Stay below the low chamber roof in underground stations.
  const top=underground?5.21:6.04;
  add([-2.1,top,-37],[19.7,.27,.41],'#758288');
  for(const x of [-11.4,7.2])add([x,(top+.9)/2,-37],[.29,top-.9,.33],'#76868d');
  if(!underground) {
   const ground=groundHeight(stationPosition(index));
   for(const x of [-9.25,5.05]) {
    add([x,-.36,38],[3.83,.69,152],'#81878b');
    for(let z=-34;z<114;z+=24) {
     add([x,(ground-.54)/2,z],[1.14,-.54-ground,1.82],'#838783');
     add([x,-.62,z],[5.32,.45,2.25],'#9d9c93');
    }
   }
  }
  add([0,.16,0],[1.7,.04,.38],'#f5d35f');
  if(!reverse) {
   add([1.73,1.3,-4],[.055,2.6,.055],'#c4ceca');
   add([1.75,2.2,-4],[.7,.85,.13],'#242f34');
  }
  return blocks;
 }, [index,underground,reverse]);
 return <group>
  <Blocks items={kit}/>
  <Platform index={index} simulation={simulation}/>
  <Sign text={stations[index]} sub={kannada[index]} p={[5,4.25,-28]} width={6.1}
   repeats={[[-9.2,4.25,-28],...[14,64,108].flatMap(z=>[[5,4.25,z],[-9.2,4.25,z]] as V3[])]}/>
  <Sign text={index===22 ? 'MAJESTIC  ↔  GREEN LINE' : index>=1 ? 'KANAKA FILTERS' : 'NAMMA METRO · ನಮ್ಮ ಮೆಟ್ರೋ'} sub={index===22 ? 'ಹಸಿರು ಮಾರ್ಗ  /  INTERCHANGE' : index>=1 ? 'FICTIONAL DEMO · NOT A REAL BRAND' : 'PURPLE LINE  /  ಚಲ್ಲಘಟ್ಟ →'} p={[-2.1,underground?6.49:7.88,-37]} width={underground?10.6:16} mark={index>=1 && index!==22 ? 'kanaka' : undefined} color={index>=1 && index!==22 ? '#6b3d7a' : PURPLE}/>
  {!reverse && <Sign text="S" sub="6 CAR" p={[1.75,2.2,-3.92]} width={.69} color="#9e5413"/>}
  <Sign text="EXIT →" sub="ನಿರ್ಗಮನ" p={[6.1,2.8,-20]} width={1.3} color="#24674c"/>
  <Passengers index={index} simulation={simulation} reverse={reverse}/>
 </group>;
});
function Scenery({ stepTime, simulation, control, paused, cameraMode, weather, loaded, setDpr }: Props & {setDpr:(n:number)=>void}) {
 const moving=useRef<THREE.Group>(null);
 const [chunk,setChunk]=useState(()=>Math.floor(simulation.current.position/CHUNK_M));
 const {camera,gl,scene}=useThree(); const look=useRef({x:0,y:0,dragging:false});
 const reverse=cameraMode==='Trackside';
 const palette=palettes[weather];
 const fog=useMemo(()=>new THREE.Color(palette.fog),[palette]);
 const dark=useMemo(()=>new THREE.Color('#151832'),[]);
 const sky=useRef<THREE.HemisphereLight>(null), sunLight=useRef<THREE.DirectionalLight>(null), fluorescent=useRef<THREE.PointLight>(null);
 const size=useThree(state=>state.size);
 const [scale,setScale]=useState(1);
 const eco=software || mobile || scale<.85;
 useEffect(()=>{
  setDpr(software?.65:resolution(size.width,size.height,devicePixelRatio,mobile)*scale);
 },[size.width,size.height,scale,setDpr]);

 const samples=useRef({time:0,count:0});
 const slices=useMemo(()=>nearbySlices(chunk*CHUNK_M).filter(s=>!eco || s.start<(chunk+3)*CHUNK_M),[chunk,eco]);
 const billboards=useMemo(()=>nearbyBillboards(chunk*CHUNK_M),[chunk]);
 useEffect(loaded,[loaded]);
 useEffect(()=>{
  const canvas=gl.domElement;
  const down=(e:PointerEvent)=>{look.current.dragging=true;canvas.setPointerCapture(e.pointerId);};
  const up=()=>{look.current.dragging=false;};
  const move=(e:PointerEvent)=>{if(look.current.dragging&&!paused){look.current.x=THREE.MathUtils.clamp(look.current.x-e.movementX*.001,-.19,.19);look.current.y=THREE.MathUtils.clamp(look.current.y-e.movementY*.001,-.09,.08);}};
  const center=()=>{look.current.x=0;look.current.y=0;};
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointermove',move);canvas.addEventListener('lostpointercapture',up);canvas.addEventListener('dblclick',center);
  return()=>{canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('lostpointercapture',up);canvas.removeEventListener('dblclick',center);};
 },[gl,paused]);
 useFrame((_,dt)=>{
  const s=simulation.current;
  if(!paused && !software && dt<1) {
   const batch=samples.current;
   batch.time+=Math.min(.12,dt);
   if(++batch.count>=15 && batch.time>=1.25) {
    setScale(adjustQuality(scale,1000*batch.time/batch.count));
    batch.time=batch.count=0;
   }
  }
  if(moving.current) moving.current.position.z=paused?s.position:displayDistance(s.position,s.speed,performance.now()-stepTime.current);
  // A cell behind the camera is retained for reuse, but its very wide
  // ground bounding sphere would otherwise defeat frustum culling.
  if(moving.current)for(const cell of moving.current.children){
   if(cell.name==='station'){
    const z=cell.position.z+s.position;
    cell.visible=reverse?z>=-122 && z<200:z<56 && z>-(eco?390:720);
    continue;
   }
   if(!cell.name.startsWith('corridor:'))continue;
   const start=cell.position.z+s.position;
   cell.visible=reverse ? start > -14 && start < 215 : start<(cell.userData.length??CHUNK_M)+14 && start > -(isEnclosed(s.position)?180:eco?280:625);
  }
  const nextChunk=Math.floor(s.position/CHUNK_M);if(nextChunk!==chunk)setChunk(nextChunk);
  const chase=cameraMode==='Chase', cab=cameraMode==='Driver cab';
  const under=isEnclosed(s.position);
  // Tuck in above the roof before entering the oval tunnel or a station.
  const clearance=Math.min(Math.abs(s.position-stationPosition(s.target)),Math.abs(s.position-stationPosition(Math.max(0,s.target-1))));
  const open=under || isEnclosed(s.position-30) ? 0 : THREE.MathUtils.smoothstep(clearance,150,225);
  const narrow=under||isEnclosed(s.position-30)||isEnclosed(s.position+9);
  const motion=cabMotion(s,control.current), light=dutyLight(s.elapsed);
  const offset=reverse?(narrow?.67:2.99+open*3.05):chase?(narrow?.55:1.95+open*4.8):0;
  const yaw=reverse?Math.PI-Math.atan2(offset,7.4):chase?Math.atan2(offset*.8,14):0;
  camera.rotation.order='YXZ';
  camera.rotation.y=yaw+look.current.x;
  camera.rotation.x=(reverse?-.068:chase?-.17:cab?-.035:-.085)+look.current.y+motion.pitch;
  camera.rotation.z=motion.roll;
  camera.position.set(offset+motion.x,(reverse?2.56:chase?4.75-open*.53:2.8)+motion.y,reverse?-5.3:chase?13:cab?3:0);
  if(camera instanceof THREE.PerspectiveCamera) {
   const fov=reverse?Math.max(47,68-camera.aspect*12):66+Math.min(1,s.speed/22)*2.2;
   if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
  }
  const frameDt=Math.min(.15,dt);
  if(scene.fog instanceof THREE.Fog) {
   scene.fog.color.lerp(under?dark:fog,1-Math.exp(-frameDt*3));
   scene.fog.far=reverse?150:THREE.MathUtils.damp(scene.fog.far,under?155:eco?260:weather==='Monsoon'?370:600,4,frameDt);
   scene.fog.near=under?14:26;
  }
  if(sky.current)sky.current.intensity=THREE.MathUtils.damp(sky.current.intensity,under?.58:palette.fill,4,frameDt);
  if(sunLight.current)sunLight.current.intensity=THREE.MathUtils.damp(sunLight.current.intensity,under?.08:palette.intensity*(1-light.dusk*.42),4,frameDt);
  if(fluorescent.current)fluorescent.current.intensity=THREE.MathUtils.damp(fluorescent.current.intensity,under?32:weather==='Night'?27:9,4,frameDt);
 });
 const nearby=stations.map((_,i)=>i).filter(i=>{
  const ahead=stationPosition(i)-chunk*CHUNK_M;
  return ahead>=-300 && ahead<(eco?550:900);
 });
 return <>
  <color attach="background" args={[palette.fog]}/><fog attach="fog" args={[palette.fog,55,600]}/>
  <Horizon weather={weather} simulation={simulation}/>
  {weather==='Monsoon' && <Rain simulation={simulation}/>}
  <hemisphereLight ref={sky} args={[palette.sky,palette.ground,palette.fill]}/>
  <directionalLight ref={sunLight} position={[42,30,-47]} castShadow={!eco && weather!=='Night'}
   shadow-mapSize-width={1024} shadow-mapSize-height={1024}
   shadow-camera-left={-62} shadow-camera-right={62} shadow-camera-top={52} shadow-camera-bottom={-52}
   shadow-camera-near={1} shadow-camera-far={160} shadow-normalBias={.04} shadow-bias={-.0003} intensity={palette.intensity} color={palette.sun}/>
  <pointLight ref={fluorescent} position={[0,4,-10]} color="#b8dcff" intensity={10} distance={55} decay={1.2}/>
  <PassingMetro eco={eco} weather={weather} simulation={simulation}/>
  <group ref={moving}>
   <Traffic simulation={simulation} reverse={reverse}/>
   <CorridorAssets eco={eco}>{slices.map(slice=><CorridorChunk key={slice.key} slice={slice}
    distant={reverse?slice.end<=chunk*CHUNK_M-80:slice.start >= (chunk+2)*CHUNK_M}
    lean={eco}/>)}</CorridorAssets>
   {billboards.map(board=><Billboard key={board.hopIndex} board={board} paused={paused} source={soldBoardSource(board.hopIndex)}/>)}
   {nearby.map(index=><group name="station" position={[0,0,-stationPosition(index)]} key={index}>
    <Station reverse={reverse} index={index} simulation={simulation}/>
    <PlatformLights index={index}/>
   </group>)}
  </group>
  {cameraMode==='Driver cab' && <Cab rain={weather==='Monsoon'} simulation={simulation} control={control}/>}
  {(cameraMode==='Chase'||reverse) && <PlayerTrain chase={cameraMode==='Chase'} weather={weather} simulation={simulation}/>}
 </>;
}
export default memo(function World(props: Props) {
 // Keep the limit on Canvas itself so a pause, resize, or camera switch
 // cannot undo the renderer’s budget on the next configure call.
 const [dpr,setDpr]=useState(()=>software?.65:resolution(innerWidth,innerHeight,devicePixelRatio,mobile));
 return <Canvas shadows="percentage" camera={{fov:66,near:.32,far:850,position:[0,2.8,3]}} dpr={dpr}
  frameloop={props.paused?'demand':'always'} gl={{antialias:!software && !mobile,powerPreference:'high-performance'}}>
  <Suspense fallback={null}><Scenery {...props} setDpr={setDpr}/></Suspense>
 </Canvas>;
});
