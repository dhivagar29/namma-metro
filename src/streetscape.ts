import * as THREE from 'three';
import { random } from './environment';

// Eight local shopfronts, each paired with a repeatable upper storey. Paint
// once per scene. Mipmaps keep the shutters and balcony rails stable in motion.
const shops = [
 ['ದರ್ಶಿನಿ', 'UDUPI DARSHINI', '#a13e25', '#d8c09d'],
 ['ಪುಸ್ತಕ', 'AKSHARA BOOKS', '#164f52', '#b8cace'],
 ['ಬೇಕರಿ', 'IYENGAR BAKERY', '#773249', '#ecc6a7'],
 ['ಔಷಧಿ', 'COMMUNITY PHARMACY', '#126357', '#dedad2'],
 ['ಕಾಫಿ', 'FILTER COFFEE', '#553226', '#ccb39a'],
 ['ಹಣ್ಣು', 'FRESH MART', '#47622d', '#c5caa8'],
 ['ಸಿಲ್ಕ್ಸ್', 'KAVERI SILKS', '#842f4c', '#dab6a9'],
 ['ಹೋಟೆಲ್', 'GARDEN LODGE', '#28395e', '#b1bec3'],
];
export function streetAtlas() {
 const canvas = document.createElement('canvas');
 canvas.width = canvas.height = 1024;
 const c = canvas.getContext('2d')!;
 const rng = random(347);
 function rect(x:number,y:number,w:number,h:number,color:string) {
  c.fillStyle=color; c.fillRect(x,y,w,h);
 }
 function shade(x:number,y:number,w:number,h:number,alpha:number) {
  const grad=c.createLinearGradient(0,y,0,y+h);
  grad.addColorStop(0,`rgba(11,17,29,${alpha})`);
  grad.addColorStop(1,'rgba(20,27,34,0)');
  c.fillStyle=grad; c.fillRect(x,y,w,h);
 }
 shops.forEach(([kn,en,sign,paint],i)=>{
  c.save(); c.translate((i%2)*512,Math.floor(i/2)*256);
  rect(0,0,512,256,paint);
  for (let j=0;j<1600;j++) rect(rng()*512,rng()*256,1+rng()*3,rng()*6,'#4e43310d');
  for(let j=0;j<5;j++) {
   const x=10+j*100, office=i===3||i===7;
   const w=office?100:i%2?74:59;
   rect(x-2,12,w+4,86,'#efe5cf');
   rect(x,14,w,82,'#222530');
   for(let k=0;k<3;k++) {
    const u=x+3+k*(w-3)/3;
    const light=rng();
    rect(u,17,(w-9)/3,75,light>.82?'#ffcb85':light>.62?'#728e99':'#354959');
    rect(u,17,(w-9)/3,8+light*20,'#b0bec455');
    rect(u,43,(w-9)/3,2,'#172334');
    if(light>.78)rect(u+3,33,4,58,'#89573887');
   }
   shade(x,15,w,65,.52);
   if(!office && j%2===0) {
    rect(x-3,74,w+7,28,'#202a3560');
    for(let v=0;v<=w;v+=6)rect(x+v,73,2,30,'#283136');
    rect(x-4,72,w+8,3,'#262934');
    rect(x-5,102,w+10,5,'#f6ecd9'); shade(x-5,107,w+10,19,.72);
   }
   if(!office && rng()>.4) {
    rect(x+w,59,23,23,'#11192965');
    rect(x+w,57,21,17,'#c7c8b9');
    c.fillStyle='#414e57';c.beginPath();c.arc(x+w+9,65,7,0,Math.PI*2);c.fill();
    for(let v=0;v<7;v++)rect(x+w+2,59+v*2,15,1,'#a4a89c');
   }
   rect(x,151,93,103,'#19232b');
   for(let k=0;k<4;k++) {
    const u=x+3+k*23;
    rect(u,160,20,87,k===0?'#516064':'#3f4e54');
    for(let v=0;v<4;v++){
     rect(u,170+v*18,19,2,'#bfb395');
     for(let l=0;l<4;l++) rect(u+l*5,160+v*18,4,9,rng()>.5?'#ddaa75':'#839279');
    }
   }
   rect(x,161,91,3,'#ffe2a2');shade(x,164,93,80,.32);
  }
  shade(0,0,512,31,.65);
  rect(0,119,512,7,'#544939');rect(0,122,512,5,'#d5c9b0');
  rect(0,128,512,32,sign);rect(0,157,512,3,'#ffc76b');
  c.fillStyle='#fff3cb';c.font='bold 21px "Noto Sans Kannada", sans-serif'; c.fillText(kn,22,151,143);
  c.font='bold 22px sans-serif';c.fillText(en,180,151,316);
  c.restore();
 });
 const map = new THREE.CanvasTexture(canvas);
 map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
 return map;
}


// Crossed, bowed sections with a shared foot keep the silhouette anchored
// as the train passes. Two intersecting sections suffice on small devices.
export function treeGeometry() {
 const vertices:number[]=[],uv:number[]=[],indices:number[]=[];
 for(const [i,angle] of [0,Math.PI/2,Math.PI*.25].entries()){
  const cos=Math.cos(angle),sin=Math.sin(angle);
  const start=vertices.length/3;
  for(let j=0;j<=4;j++)for(let k=0;k<=4;k++) {
   const u=k/4,v=j/4, x=(u-.45)*(i===2?.84:1);
   const bow=(i%2?-1:1)*v*(.05-.52*x*x);
   vertices.push(x*cos+bow*sin,v*(i===0?1:i===1?.92:.84),x*sin-bow*cos);
   uv.push(u,v);
   const a=start+j*5+k;
   if(k&&j)indices.push(a-6,a-5,a,a-6,a,a-1);
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 return geometry;
}
