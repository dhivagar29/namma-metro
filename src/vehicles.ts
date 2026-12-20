import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Profiles run nose to tail along +Z. Each section is an octagon, with
// independent shoulder and sill bevels. All pieces bake into one indexed mesh.
export const vehicles = ['saloon','auto','hatch','bus'] as const;
type Vehicle = typeof vehicles[number];
type Section = [z:number, halfWidth:number, bottom:number, top:number];
export function vehicleGeometry(model:Vehicle) {
 const pieces: THREE.BufferGeometry[]=[];
 const auto=model==='auto', bus=model==='bus', hatch=model==='hatch';
 const w=auto?.71:bus?1.21:.9, l=auto?1.34:bus?5.3:hatch?1.94:2.21;
 const paint=auto?'#149051':bus?'#1c87b7':hatch?'#ae4536':'#e5e6e1';
 const glass='#263843', trim='#161c25';
 function piece(g:THREE.BufferGeometry,color:string) {
  const rgb=new THREE.Color(color),count=g.attributes.position.count;
  const colors=new Float32Array(count*3);
  for(let i=0;i<count;i++)rgb.toArray(colors,i*3);
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  g.deleteAttribute('uv');pieces.push(g);
 }
 function panel(x:number,y:number,z:number,width:number,height:number,depth:number,color:string){
  piece(new THREE.BoxGeometry(width,height,depth).translate(x,y,z),color);
 }
 function profile(color:string,...sections:Section[]){
  const points:number[]=[],indices:number[]=[];
  sections.forEach(([z,x,lo,hi],i)=>{
   const h=(hi-lo)*.18;
   points.push(-x*.9,lo,z, x*.9,lo,z, x,lo+h,z, x,hi-h,z, x*.87,hi,z,-x*.87,hi,z,-x,hi-h,z,-x,lo+h,z);
   if(i)for(let j=0;j<8;j++){
    const a=(i-1)*8+j,b=(i-1)*8+(j+1)%8;
    indices.push(a,b,a+8,b,b+8,a+8);
   }
  });
  const last=(sections.length-1)*8;
  for(let j=1;j<7;j++) indices.push(0,j+1,j,last,last+j,last+j+1);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals();
  piece(g,color);
 }
 if(bus) {
  profile(paint,[-l,1.12,.4,1.42],[-l+.31,w,.31,1.5],[l-.22,w,.31,1.5],[l,1.18,.4,1.45]);
  profile(glass,[-l,1.12,1.27,2.81],[-l+.29,1.2,1.25,2.99],[l,1.18,1.25,2.99]);
  panel(0,3.04,0,2.37,.24,10.53,'#e6e9dd');
  panel(0,3.23,1,1.68,.26,3.5,'#98a7ac');
  for(let j=-4;j<=4;j++)panel(0,2.14,j*1.12,2.43,1.6,.09,trim);
  panel(0,1.38,0,2.44,.18,10.57,'#dedeca');
  panel(0,2.72,-l,1.64,.17,.05,'#efb350');
 } else if(auto) {
  profile(paint,[-l,.32,.43,.92],[-.9,.61,.3,.97],[-.55,w,.27,.86],[l,w,.27,.9]);
  profile(glass,[-1.23,.53,.85,1.08],[-.83,.64,.89,1.61],[1.29,.67,.86,1.61]);
  profile('#ffbf26',[-.96,.62,1.55,1.66],[-.59,.72,1.52,1.81],[1.23,.72,1.53,1.8],[l,.7,.88,1.67]);
  panel(0,1.19,.47,1.43,.81,.08,'#f5b72b');
  panel(0,1.22,l,.96,.37,.02,glass);
 } else {
  profile(paint,[-l,.77,.32,.74],[-l+.24,w,.24,.88],[-.91,w,.24,.98],[l-.27,w,.25,1.06],[l,.81,.34,.93]);
  profile(glass,[-1.2,.82,.87,.92],[-.42,.74,.94,1.48],[hatch?1.21:.66,.73,.97,1.48],[l-.23,.82,.95,1.02]);
  panel(0,1.48,hatch?.43:.15,1.31,.08,hatch?1.72:1.19,paint);
  panel(0,1.22,.13,1.53,.54,.078,trim);
  panel(0,.57,-l,1,.18,.04,trim);
  for(const side of [-1,1]) panel(.9*side,1.02,-.78,.23,.11,.17,paint);
 }
 for(const end of [-1,1]){
  panel(0,.48,l*end,w*.46,.14,.045,'#fbd577');
  for(const side of [-1,1]) {
   panel(side*w*(auto?.32:.66),.68,l*end,w*.33,.13,.059,end<0?'#fff7ce':'#ff2821');
   if(auto && end<0 && side===1)continue;
   const r=bus?.48:auto?.235:.32, z=l*end*(bus?.65:auto?.74:.63);
   const x=auto&&end<0?0:side*(w-.09);
   for(const hub of [false,true]){
    const radius=hub?r*.58:r;
    piece(new THREE.CylinderGeometry(radius,radius,hub?.29:.25,8).rotateZ(Math.PI/2).translate(x,r,z),hub?'#909a9e':'#101318');
   }
  }
 }
 panel(0,.014,0,w*1.92,.02,l*1.91,'#131921');
 const merged=mergeGeometries(pieces)!;
 pieces.forEach(g=>g.dispose());
 return merged;
}
