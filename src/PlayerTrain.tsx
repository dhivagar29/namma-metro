import { memo, useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react';
import type { Weather } from './duty';
import { isEnclosed } from './corridor';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { Blocks, type Block, type V3 } from './geometry';
import { BOARDING_START, DOOR_CLOSE_TIME, type Simulation } from './simulation';
import { RAIL_OFFSET, RAIL_TOP } from './track-environment';

const SILVER = '#acb5ba', PEARL = '#ced4d4', PURPLE = '#682982', PLUM = '#38194d';
const RUBBER = '#111821', STEEL = '#72818a', INK = '#344152';
const SIDES = [-1, 1];
const LENGTH = 20, PITCH = 20.8, DOORS = [3.1, 7.7, 12.3, 16.9];
const HALF_DOOR = .8;

// One mipmapped sheet for the details seen at grazing incidence from above.
// The glass includes a second, warmer layer behind the reflected skyline.
type Tile = [number, number, number, number];
const WINDOW: Tile = [0, 0, 1024, 512], PANE: Tile = [1024, 0, 256, 512];
const QUIET: Tile = [1536,0,512,512], CAB: Tile = [1280, 0, 256, 512], FAN: Tile = [0, 512, 512, 512];
const DEST: Tile = [512, 512, 1024, 160], BADGE: Tile = [512, 672, 1024, 240];
const CAUTION: Tile = [512, 912, 1024, 112];
function makeAtlas(eastbound:boolean, windows:HTMLImageElement) {
 const canvas = document.createElement('canvas');
 canvas.width = 2048; canvas.height = 1024;
 const ctx = canvas.getContext('2d')!;
 // Two compartments and a narrow crop for the sliding door lights.
 const half=windows.height/2;
 function pane([x,y,w,h]:Tile,from:number,top:number,width:number) {
  ctx.save();
  ctx.beginPath();ctx.roundRect(x+2,y+2,w-4,h-4,46);ctx.clip();
  ctx.drawImage(windows,from,top,width,half,x,y,w,h);
  ctx.strokeStyle='#161e25';ctx.lineWidth=14;ctx.stroke();
  ctx.restore();
 }
 pane(WINDOW,0,0,windows.width);
 pane(QUIET,0,half,windows.width);
 pane(PANE,windows.width*.26,half,windows.width*.245);
 pane(CAB,windows.width*.55,half,windows.width*.28);

 // Swept impeller blades, concentric wire guard and cast hub.
 ctx.save(); ctx.translate(256, 768);
 function ring(radius: number, color: string, width: number) {
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
 }
 ctx.fillStyle = '#151d27'; ctx.beginPath(); ctx.arc(0, 0, 248, 0, Math.PI * 2); ctx.fill();
 ring(236, '#8796a0', 12);
 for (let i = 0; i < 9; i++) {
  const blade = ctx.createLinearGradient(0, 0, 160, -80);
  blade.addColorStop(0, '#74818b'); blade.addColorStop(1, '#293440');
  ctx.fillStyle = blade; ctx.beginPath(); ctx.moveTo(34, 8);
  ctx.quadraticCurveTo(117, -2, 207, -74); ctx.lineTo(141, -162);
  ctx.quadraticCurveTo(112, -76, 29, -12); ctx.fill(); ctx.rotate(2 * Math.PI / 9);
 }
 for (let r = 56; r <= 224; r += 21) ring(r, '#89959c', 3);
 for (let i = 0; i < 8; i++) {
  ctx.fillStyle = '#a8b3ba'; ctx.fillRect(-3, 0, 6, 232); ctx.rotate(Math.PI / 4);
 }
 ring(21, '#43525e', 42); ring(38, '#acb8bc', 6); ring(10, '#d5dcdb', 14);
 ctx.restore();

 ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 ctx.fillStyle = '#121924'; ctx.fillRect(516, 516, 1016, 152);
 ctx.fillStyle = '#ffb856'; ctx.font = 'bold 101px monospace';
 ctx.fillText(eastbound?'WHITEFIELD':'CHALLAGHATTA', 1024, 598, 960);
 // LED dot mask and slightly inset black bezel.
 ctx.fillStyle='#11181ba6';
 for(let i=516;i<1530;i+=7)ctx.fillRect(i,516,2,152);
 for(let i=517;i<662;i+=7)ctx.fillRect(516,i,1016,2);
 ctx.fillStyle = '#f3efff'; ctx.font = 'bold 133px sans-serif';
 ctx.fillText('NAMMA METRO', 1024, 790, 972);
 ctx.fillStyle = '#181b24'; ctx.fillRect(516, 916, 1016, 104);
 ctx.fillStyle = '#ffcd5d'; ctx.font = 'bold 74px sans-serif';
 ctx.fillText('‹   MIND THE GAP   ›', 1024, 969);
 const map = new THREE.CanvasTexture(canvas);
 map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
 return map;
}

// Join individually coloured shell strips or atlas patches into one indexed mesh.
// Quad order is top-left, bottom-left, bottom-right, top-right from outside.
class Surface {
 positions: number[] = [];
 indices: number[] = [];
 colors: number[] = [];
 uv: number[] = [];
 quad(a: V3, b: V3, c: V3, d: V3, finish: string | Tile, lower?: string) {
  const start = this.positions.length / 3;
  this.positions.push(...a, ...b, ...c, ...d);
  this.indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  if (typeof finish === 'string') {
   const hi = new THREE.Color(finish), lo = lower ? new THREE.Color(lower) : hi;
   this.colors.push(...hi, ...lo, ...lo, ...hi);
  } else {
   const [x, y, w, h] = finish;
   const u = x / 2048, v = 1 - y / 1024, right = u + w / 2048, bottom = v - h / 1024;
   this.uv.push(u, v, u, bottom, right, bottom, right, v);
  }
 }
 side(x: number, y: number, z: number, w: number, h: number, tile: Tile) {
  const dz = Math.sign(x) * w / 2;
  this.quad([x,y+h/2,z+dz], [x,y-h/2,z+dz], [x,y-h/2,z-dz], [x,y+h/2,z-dz], tile);
 }
 geometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
  g.setIndex(this.indices);
  if (this.colors.length) {
   g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
   g.computeVertexNormals();
  } else g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
  return g;
 }
}

// Each waterline gives height, half breadth, rake of the cab face and paint
// above the line. Wrapping these around the corners keeps the stripes continuous.
const PROFILE: [number, number, number, string][] = [
 [.665,1.18,.19,INK], [.748,1.31,.075,STEEL], [.835,1.37,.027,PLUM],
 [.92,1.37,.01,PURPLE], [1.02,1.37,0,PURPLE], [1.47,1.37,.04,'#9759aa'],
 [1.515,1.37,.045,PEARL], [1.57,1.37,.05,PLUM], [1.595,1.37,.055,SILVER],
 [1.81,1.37,.083,PEARL], [1.92,1.37,.1,SILVER], [2.03,1.37,.133,SILVER],
 [2.69,1.37,.331,SILVER], [3.10,1.37,.454,PEARL], [3.17,1.37,.475,PLUM],
 [3.22,1.37,.49,PURPLE], [3.355,1.352,.54,'#9657a3'], [3.386,1.345,.56,PURPLE],
 [3.445,1.31,.606,PURPLE], [3.493,1.249,.673,'#773a90'], [3.535,1.145,.76,PEARL],
 [3.56,.99,.84,'#c2cdd2'],
];

function shell(skin: Surface, z: number, car: number) {
 const front = car === 0, rear = car === 5;
 const from = z + (front ? 1.6 : 0), to = z + LENGTH - (rear ? 1.6 : 0);
 const bays = [from, ...DOORS.flatMap(d => [z + d - HALF_DOOR, z + d + HALF_DOOR]), to];
 for (let i = 0; i < PROFILE.length - 1; i++) {
  const [y,w,f,paint] = PROFILE[i], [Y,W,F] = PROFILE[i+1];
  for (const side of SIDES) {
   // Leave the entire doorway clear, including the waist stripe.
   const limits = y >= .92 && y < 3.1 ? bays : [from,to];
   for (let j = 0; j < limits.length; j += 2) {
    const l = limits[j + (side > 0 ? 1 : 0)], r = limits[j + (side > 0 ? 0 : 1)];
    skin.quad([side*W,Y,l], [side*w,y,l], [side*w,y,r], [side*W,Y,r], paint);
   }
   if ((front && side === 1) || (rear && side === -1)) continue;
   const end = side === 1 ? from : to;
   skin.quad([side*W,Y,end],[side*w,y,end],[-side*w,y,end],[-side*W,Y,end],STEEL);
  }
  if (!front && !rear) continue;
  const dir = front ? 1 : -1, end = front ? z : z + LENGTH;
  // A raked, radiused wrap-around windscreen, not a box stuck on the end.
  const visor = y >= 1.92 && y < 3.17;
  const color = visor ? y === 2.03 ? '#385263' : y===2.69?'#16212e':RUBBER : paint;
  const bottom = y === 2.03 ? '#101c2c' : y===2.69?'#385263':color;
  const arc = (x: number, h: number, depth: number, angle: number, side: number): V3 =>
   [side * (x - .42 + .42*Math.sin(angle)), h, end + dir*(depth + .54*(1 - Math.cos(angle)))];
  skin.quad(arc(W,Y,F,0,dir),arc(w,y,f,0,dir),arc(w,y,f,0,-dir),arc(W,Y,F,0,-dir),color,bottom);
  for (const side of SIDES) {
   const point = (high: boolean, j: number): V3 => {
    const [h,x,d] = PROFILE[i + Number(high)];
    return j === 7 ? [side*x,h,end+dir*1.6] : arc(x,h,d,j*Math.PI/12,side);
   };
   for (let j = 0; j < 7; j++) {
    const a = j + Number(side === dir), b = j + Number(side !== dir);
    const trim = visor && j >= 4;
    skin.quad(point(true,a),point(false,a),point(false,b),point(true,b),trim ? RUBBER : color,trim ? RUBBER : bottom);
   }
  }
 }
 // Roof follows the same quarter ellipses as the top waterline.
 const [height,width,rake,finish] = PROFILE[PROFILE.length-1];
 const edge = (angle: number, side: number, far: boolean): V3 => {
  const x = width - .42 + .42*Math.sin(angle);
  const inset = rake + .54*(1-Math.cos(angle));
  return [side*x,height,far ? z+LENGTH-(rear ? inset : 0) : z+(front ? inset : 0)];
 };
 skin.quad(edge(0,-1,false),edge(0,-1,true),edge(0,1,true),edge(0,1,false),finish);
 for (const side of SIDES) for (let j = 0; j < 6; j++) {
  const a = j*Math.PI/12, b = (j+1)*Math.PI/12;
  skin.quad(edge(a,side,side<0),edge(a,side,side>0),edge(b,side,side>0),edge(b,side,side<0),finish);
 }
}

export function makeTrain(eastbound=false) {
 const skin = new Surface(), decals = new Surface();
 const details: Block[] = [], drums: Block[] = [], lights: Block[] = [], indicators: Block[] = [];
 // The two banks translate as units; no per-frame matrix or texture uploads.
 const leaves = SIDES.map(dir => ({ dir, panels: [] as Block[], glass: new Surface() }));
 const box = (p: V3, s: V3, color: string, r?: V3) => details.push({p,s,color,r});
 for (let car = 0; car < 6; car++) {
  const z = car * PITCH, mid = z + LENGTH / 2;
  shell(skin,z,car);
  box([0,.791,mid],[2.56,.218,19.11],INK);
  box([0,.907,mid],[2.645,.021,19.07],'#a9abad');
  box([0,3.268,mid],[2.57,.324,17.85],STEEL);
  box([0,.542,mid],[2.15,.245,10.7],INK);
  box([-1.323,2.008,mid],[.042,2.19,18.14],'#d7cab8');
  for (const dz of [1.9,18.1]) box([0,2.008,z+dz],[2.59,2.19,.065],'#9ca8ae');
  for (const side of SIDES) {
   // Folded skirt, panel joints and a shadow line at the floor extrusion.
   // Corrugated waist panels, underframe cable channels and recessed door runners.
   for(const y of [1.58,1.635,1.69]){
    for(const bay of [5.4,10,14.6])
     box([side*1.373,y,z+bay],[.014,.019,2.86],'#68727b');
   }
   box([side*1.199,.395,mid],[.056,.049,12.42],'#101921');
   box([side*1.339,.81,mid],[.061,.039,17.07],'#2b303e');
   box([side*1.367,.903,mid],[.025,.021,17.1],PEARL);
   for(const bay of [5.4,10,14.6]) {
    for(const x of [-1.35,1.35])box([side*1.372,2.27,z+bay+x],[.009,1.56,.014],STEEL);
    box([side*1.383,2.955,z+bay],[.055,.025,2.55],INK);
    box([side*1.38,1.764,z+bay],[.047,.021,2.55],STEEL);
   }
   // Interior benches, grab rails and warm vestibule lights behind the leaves.
   for (const bay of [5.4,10,14.6]) {
    box([side*1.11,1.365,z+bay],[.45,.13,2.52],'#7b4d91');
    box([side*1.29,1.65,z+bay],[.12,.48,2.51],'#775291');
    for (const dir of SIDES) box([side*.88,2.13,z+bay+dir*1.26],[.038,1.98,.038],'#f6bd59');
    decals.side(side*1.378,2.355,z+bay,2.49,1.145,(car+Math.floor(bay))%3===0?QUIET:WINDOW);
   }
   lights.push({p:[side*.76,3.087,mid],s:[.13,.03,18.14],color:'#ffe1aa'});
   if (car !== 0) decals.side(side*1.378,2.355,z+1.12,1.66,1.1,QUIET);
   if (car !== 5) decals.side(side*1.378,2.355,z+18.88,1.66,1.1,QUIET);
   decals.side(side*1.377,1.24,mid,1.18,.273,BADGE);
   for (const d of DOORS) {
    const center = z+d;
    box([side*1.326,.888,center],[.18,.064,1.64],STEEL);
    box([side*1.407,.923,center],[.043,.012,1.62],'#ffcb47');
    box([side*1.389,3.124,center],[.071,.047,3.23],RUBBER);
    box([side*1.397,3.157,center],[.065,.019,3.26],SILVER);
    box([side*1.379,3.273,center],[.027,.105,.36],PLUM);
    if (side === 1) indicators.push({p:[1.402,3.274,center],s:[.026,.057,.275],color:'#ffae38'});
    for (const leaf of leaves) {
     const lz = center + leaf.dir * HALF_DOOR / 2;
     box([side*1.308,2.02,center+leaf.dir*.811],[.13,2.18,.04],RUBBER);
     const panels = side === 1 && !eastbound ? leaf.panels : details;
     const glass = side === 1 && !eastbound ? leaf.glass : decals;
     panels.push(
      {p:[side*1.402,2.015,lz],s:[.038,2.16,.795],color:SILVER},
      {p:[side*1.423,1.216,lz],s:[.009,.504,.79],color:PURPLE},
      {p:[side*1.422,1.492,lz],s:[.01,.043,.79],color:'#9759aa'},
      {p:[side*1.407,2.015,center+leaf.dir*.014],s:[.046,2.161,.026],color:RUBBER},
     );
     glass.side(side*1.428,2.355,lz,.603,1.165,PANE);
     glass.side(side*1.427,1.664,lz,.55,.06,CAUTION);
    }
   }
   // Raised gutter, roof seams, two protected cable runs, ribbed walkway.
   box([side*1.36,3.377,mid],[.052,.04,17.02],PEARL);
   box([side*1.36,3.35,mid],[.043,.012,17.03],PLUM);
   box([side*.956,3.575,mid],[.049,.057,17.13],STEEL);
   box([side*.956,3.606,mid],[.044,.01,17.12],PEARL);
   for (let i = 0; i < 4; i++) box([side*(.33+i*.128),3.572,mid],[.067,.026,17.68],'#dde3e4');
   for (const dz of [1.58,2.75,7.62,9.2,10.8,12.38,17.25,18.42]) {
    box([side*.53,3.565,z+dz],[1.045,.013,.021],STEEL);
   }
   for (const dz of [-3.86,-1.29,1.29,3.86]) {
    box([side*1.097,.56,mid+dz],[.15,.275,2.49],'#536374');
   }
  }
  if(!eastbound) {
  // Flush inspection hatch with recessed handles and a pair of hold-downs.
  box([0,3.587,mid],[1.59,.021,1.44],INK);
  box([0,3.608,mid],[1.545,.027,1.391],'#b3c0c8');
  for (const side of SIDES) {
   box([side*.551,3.623,mid],[.095,.013,.333],'#526573');
   box([side*.551,3.631,mid],[.034,.017,.284],SILVER);
   for (const offset of [-.41,.41]) box([side*.763,3.628,mid+offset],[.104,.032,.183],STEEL);
  }
  // Low-profile twin HVAC cassettes with recessed grilles and rolled edges.
  for (const dz of [5.15,14.85]) {
   const center = z + dz;
   box([0,3.597,center],[1.79,.069,4.37],'#485969');
   box([0,3.677,center],[1.758,.125,4.32],STEEL);
   box([0,3.744,center],[1.64,.047,4.23],PEARL);
   for (const side of SIDES) {
    box([side*.836,3.719,center],[.078,.065,4.24],SILVER,[0,0,-side*.48]);
    box([side*.881,3.674,center],[.009,.072,3.85],INK);
    for (let j=0;j<3;j++) box([side*.889,3.653+j*.022,center],[.009,.008,3.84],SILVER);
    const fan = center + side*.575;
    drums.push({p:[0,3.771,fan],s:[.5,.029,.5],color:STEEL});
    decals.quad([-.496,3.789,fan-.496],[-.496,3.789,fan+.496],[.496,3.789,fan+.496],[.496,3.789,fan-.496],FAN);
    const vent = center + side*1.593;
    box([0,3.771,vent],[1.346,.011,.733],INK);
    for (let i=-5;i<=5;i++) box([0,3.783,vent+i*.064],[1.34,.018,.031],'#b4c0c8',[.28,0,0]);
    for (const x of [-.73,.73]) {
     box([x,3.772,fan],[.054,.018,.841],'#a8b5bd');
     for (const offset of [-.356,.356]) drums.push({p:[x,3.789,fan+offset],s:[.022,.022,.022],color:INK});
    }
   }
  }
  }
  for (const bogie of [2.63,17.37]) {
   box([0,.63,z+bogie],[2.17,.231,2.82],RUBBER);
   for (const side of SIDES) for (const offset of [-.928,.928]) {
    const axle = z + bogie + offset;
    drums.push({p:[side*RAIL_OFFSET,RAIL_TOP+.334,axle],s:[.334,.151,.334],r:[0,0,Math.PI/2],color:'#465867'});
    box([side*1.02,.55,axle],[.26,.21,.52],'#242e3b');
    drums.push({p:[side*.819,.562,axle],s:[.274,.037,.274],r:[0,0,Math.PI/2],color:INK});
    drums.push({p:[side*1.155,.562,axle],s:[.104,.063,.104],r:[0,0,Math.PI/2],color:STEEL});
    box([side*1.19,.56,axle],[.033,.054,.086],RUBBER);
    box([side*1.03,.43,z+bogie],[.18,.115,1.59],'#344351');
    for(const y of [.47,.53,.59])drums.push({p:[side*1.036,y,z+bogie+offset*.61],s:[.112,.045,.112],color:'#151d25'});
   }
  }
  if (car < 5) {
   box([0,2.086,z+20.4],[2.4,2.68,.84],RUBBER);
   for (let i=0;i<6;i++) box([0,2.117,z+20.075+i*.13],[2.52,2.7,.052],INK);
   for (const end of [20,20.8]) box([0,2.086,z+end],[2.71,2.76,.062],STEEL);
  }
 }
 for (const dir of SIDES) {
  const end = dir === 1 ? 0 : 124;
  const at = (z: number) => end + dir*z;
  const face = (y: number, x: number): V3 => [dir*x,y,at(.1+(y-1.92)*.3-.012)];
  decals.quad(face(3.056,.863),face(2.786,.863),face(2.786,-.863),face(3.056,-.863),DEST);
  decals.quad([dir*.533,1.39,at(.027)],[dir*.533,1.14,at(.005)],[-dir*.533,1.14,at(.005)],[-dir*.533,1.39,at(.027)],BADGE);
  box([0,3.597,at(1.88)],[.57,.071,.451],STEEL);
  box([0,3.671,at(1.88)],[.173,.097,.343],PEARL);
  box([0,.701,at(.208)],[.794,.27,.372],RUBBER);
  box([0,.697,at(.084)],[.538,.204,.14],INK);
  box([0,.643,at(-.044)],[.34,.214,.127],'#323d46');
  box([0,.643,at(-.113)],[.23,.128,.031],'#0c1017');
  box([0,2.031,at(.115)],[1.74,.051,.027],RUBBER);
  for(const side of SIDES){
   box([side*.895,2.428,at(.239)],[.033,.83,.024],RUBBER,[dir*.291,0,0]);
   box([side*.83,.725,at(.088)],[.57,.084,.061],INK);
   for(const y of [.77,.815,.86])box([side*.84,y,at(.016)],[.406,.018,.026],RUBBER);
   drums.push({p:[side*.17,.64,at(-.085)],s:[.052,.125,.052],r:[Math.PI/2,0,0],color:'#b6b7af'});
  }
  for (const side of SIDES) {
   decals.side(side*1.378,2.526,at(1.258),.638,.987,CAB);
   box([side*.764,1.752,at(.062)],[.437,.213,.071],INK,[dir*.12,0,0]);
   box([side*.764,1.752,at(.038)],[.405,.181,.058],RUBBER,[dir*.12,0,0]);
   // Marker and main-beam bezels in the tapered nose.
   drums.push({p:[side*.87,1.746,at(.008)],s:[.071,.029,.071],r:[Math.PI/2,0,0],color:STEEL});
   box([side*.936,1.348,at(.059)],[.017,.47,.029],PLUM);
   box([side*1.014,2.387,at(.249)],[.023,.73,.037],RUBBER,[dir*.291,0,0]);
   for(let v=0;v<4;v++)box([side*.741,1.05+v*.047,at(.011+v*.004)],[.23,.019,.041],PLUM);
   for(let v=0;v<5;v++)box([side*1.374,2.94-v*.045,at(1.888)],[.022,.024,.54],INK);
   lights.push({p:[side*.71,1.746,at(-.002)],s:[.18,.083,.028],r:[dir*.12,0,0],color:dir === 1 ? '#fff6d7' : '#ff3c37'});
   lights.push({p:[side*.87,1.746,at(-.011)],s:[.07,.071,.011],color:dir===1?'#d2ecff':'#ff2c19'});
   box([side*.461,2.181,at(.157)],[.562,.027,.022],RUBBER);
   box([side*.315,2.086,at(.128)],[.029,.39,.021],RUBBER,[dir*.291,0,-side*1.035]);
  }
 }
 return { skin:skin.geometry(), decals:decals.geometry(), details, drums, lights, indicators,
  leaves:leaves.map(({dir,panels,glass})=>({dir,panels,glass:glass.geometry()})) };
}

// Analytic sky/ground reflection across the curved stainless body. No cube
// capture or render target. The grazing highlight follows the actual camera.
function polish(shader:THREE.WebGLProgramParametersWithUniforms, sky:THREE.IUniform, travel:THREE.IUniform, city:THREE.Texture) {
 shader.uniforms.city={value:city};
 shader.uniforms.horizon=sky;
 shader.uniforms.travel=travel;
 shader.vertexShader='varying vec3 localBody;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalBody=position;');
 shader.fragmentShader='uniform sampler2D city; uniform sampler2D horizon; uniform float travel; varying vec3 localBody;\n'+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
  vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
  float skyBand=smoothstep(-.12,.18,reflected.y);
  float rim=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
  // Sample the street atlas at a coarse mip level as a proxy for the
  // reflected city. Ripples in the pressed panels break up straight bands.
  float y=localBody.y;
  float along=localBody.z+localBody.x;
  float ripple=.0015*sin(along*5.1)+.0007*sin(along*17.2+y);
  vec2 cityUV=vec2(fract(.037*(travel-along)+reflected.x*.14),
    .5+.36*reflected.y+(y-1.8)*.15+ripple);
  vec3 buildings=textureLod(city,cityUV,4.35).rgb;
  float outside=step(0.,travel);
  float panel=sin(y*75.+ripple)*.014+sin(y*164.)*.009;
  float occlusion=smoothstep(.65,1.42,y)*.39+.61;
  outgoingLight*=occlusion*(.89+panel+.11*smoothstep(-.1,.3,reflected.y));
  outgoingLight+=buildings*(.026+.064*rim)*outside*occlusion;
  vec3 tint=mix(vec3(.05,.07,.09),vec3(.55,.66,.78),skyBand);
  float streak=exp(-abs(reflected.y-.15)*14.);
  outgoingLight+=tint*(.027+.18*rim+.15*streak)*(.2+min(1.,outgoingLight.g*3.));
  if(localBody.y>2.02 && localBody.y<3.11 && (localBody.z<.77 || localBody.z>123.23)) {
   // The raked windscreen picks up the same sky as the horizon. Glass
   // darkens underground, keeping the LED destination and wipers distinct.
   vec2 reflectionUV=vec2(.5+reflected.x*.32+sin(travel*.016)*.06,
                           .11+(localBody.y-2.)*.39);
   vec3 skyColor=texture2D(horizon,reflectionUV).rgb;
   float surround=1.-smoothstep(.92,1.17,abs(localBody.x));
   vec3 reflection=mix(buildings*vec3(.04,.065,.097),skyColor*vec3(.076,.128,.193),smoothstep(2.24,2.66,y));
   outgoingLight=(outgoingLight*vec3(.18,.3,.49)+reflection*outside)*(.52+.48*surround);
  }
  #include <opaque_fragment>`);
}
function lampTexture(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const c=canvas.getContext('2d')!, glow=c.createRadialGradient(64,64,0,64,64,64);
 glow.addColorStop(0,'#fff');glow.addColorStop(.13,'#fff5ceaa');glow.addColorStop(.36,'#ffdc921f');glow.addColorStop(1,'#ffc37c00');
 c.fillStyle=glow;c.fillRect(0,0,128,128);
 return new THREE.CanvasTexture(canvas);
}
export const PlayerTrain = memo(function PlayerTrain({simulation,weather,eastbound=false,chase=false}: {chase?:boolean;weather:Weather;simulation: MutableRefObject<Simulation>;eastbound?:boolean}) {
 const horizon=useLoader(THREE.TextureLoader,`/${weather}.webp`);
 const city=useLoader(THREE.TextureLoader,'/textures/facades.webp');
 const windows=useLoader(THREE.TextureLoader,'/textures/windows.webp');
 city.colorSpace=THREE.SRGBColorSpace;
 const sky=useRef(new THREE.Uniform(horizon));
 const reflectionTravel=useRef(new THREE.Uniform(0));
 sky.current.value=horizon;
 const halo=useMemo(lampTexture,[]);
 const train = useMemo(()=>makeTrain(eastbound), [eastbound]);
 // The forward chase camera cannot see behind the first coach.
 const visibleTrain=useMemo(()=>chase?{
  details:train.details.filter(b=>b.p[2]-b.s[2]/2<15),
  drums:train.drums.filter(b=>b.p[2]<15),
 }:train,[train,chase]);
 const atlas = useMemo(()=>makeAtlas(eastbound,windows.image as HTMLImageElement), [eastbound,windows]);
 const wheels = useRef<THREE.InstancedMesh>(null);
 const forward = useRef<THREE.Group>(null), aft = useRef<THREE.Group>(null), indicators = useRef<THREE.Group>(null);
 useLayoutEffect(() => {
  const mesh = wheels.current!, dummy = new THREE.Object3D(), color = new THREE.Color();
  visibleTrain.drums.forEach(({p,s,r,color:finish}, i) => {
   dummy.position.set(...p); dummy.scale.set(...s); dummy.rotation.set(...(r ?? [0,0,0]));
   dummy.updateMatrix(); mesh.setMatrixAt(i,dummy.matrix); mesh.setColorAt(i,color.set(finish));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
 }, [visibleTrain]);
 useEffect(() => () => {
  halo.dispose();train.skin.dispose(); train.decals.dispose(); atlas.dispose();
  train.leaves.forEach(leaf => leaf.glass.dispose());
 }, [train,atlas,halo]);
 useFrame(() => {
  reflectionTravel.current.value=isEnclosed(simulation.current.position)?-1:simulation.current.position;
  if(eastbound)return;
  const {doors,closing,dwell} = simulation.current;
  const t = closing > 0 ? closing / DOOR_CLOSE_TIME : doors ? dwell / BOARDING_START : 0;
  const travel = HALF_DOOR * THREE.MathUtils.smoothstep(t,0,1);
  forward.current!.position.z = -travel; aft.current!.position.z = travel;
  indicators.current!.visible = doors && (!closing || Math.floor(closing * 5) % 2 === 0);
 });
 return <group name="purple-line-six-car">
  <mesh castShadow receiveShadow geometry={train.skin}><meshStandardMaterial onBeforeCompile={shader=>polish(shader,sky.current,reflectionTravel.current,city)} vertexColors roughness={.36} metalness={.42}/></mesh>
  {SIDES.map(side=><sprite key={side} position={[side*.71,1.746,-.034]} scale={[.78,.72,1]}>
   <spriteMaterial map={halo} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false}/>
  </sprite>)}
  <Blocks items={visibleTrain.details}/>
  <Blocks items={train.lights} glow/>
  <group visible={!eastbound} ref={indicators}><Blocks items={train.indicators} glow/></group>
  <instancedMesh ref={wheels} args={[undefined, undefined, visibleTrain.drums.length]}>
   <cylinderGeometry args={[1,1,1,10]}/><meshStandardMaterial roughness={.46} metalness={.34}/>
  </instancedMesh>
  <mesh geometry={train.decals}><meshBasicMaterial map={atlas} alphaTest={.5} toneMapped={false}/></mesh>
  {!eastbound && train.leaves.map(leaf => <group key={leaf.dir} ref={leaf.dir < 0 ? forward : aft}>
   <Blocks items={leaf.panels}/>
   <mesh geometry={leaf.glass}><meshBasicMaterial map={atlas} alphaTest={.5} toneMapped={false}/></mesh>
  </group>)}
 </group>;
});
