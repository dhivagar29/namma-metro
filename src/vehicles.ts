import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Profiles run nose to tail along +Z. Each section is an octagon, with
// independent shoulder and sill bevels. All pieces bake into one indexed mesh.
export const vehicles = ['saloon','auto','hatch','bus'] as const;
type Vehicle = typeof vehicles[number];
type Section = [z:number, halfWidth:number, bottom:number, top:number];
export function vehicleGeometry(model:Vehicle,distant=false) {
 const pieces: THREE.BufferGeometry[]=[];
 const auto=model==='auto', bus=model==='bus', hatch=model==='hatch';
 const w=auto?.71:bus?1.21:.9, l=auto?1.34:bus?5.3:hatch?1.94:2.21;
 const paint=auto?'#176943':bus?'#267699':'#edece9';
 const glass='#263843', trim='#161c25';
 function piece(g:THREE.BufferGeometry,color:string) {
  const rgb=new THREE.Color(color),count=g.attributes.position.count;
  const colors=new Float32Array(count*3);
  for(let i=0;i<count;i++)rgb.toArray(colors,i*3);
  // Body tint, reflective glazing, illuminated optics or fixed trim.
  const kind=color===paint?1:color===glass?2:color==='#fff7ce'||color==='#ff2821'?3:0;
  g.setAttribute('finish',new THREE.BufferAttribute(new Float32Array(count).fill(kind),1));
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  g.deleteAttribute('uv');pieces.push(g);
 }
 function panel(x:number,y:number,z:number,width:number,height:number,depth:number,color:string,pitch=0){
  piece(new THREE.BoxGeometry(width,height,depth).rotateX(pitch).translate(x,y,z),color);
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
 // Beyond 85 metres the tyres are only a few pixels across. Keep the
 // complete silhouette and glazing but omit rims, trim, mirrors and underbody.
 if(distant){
  const sill=bus?1.34:.92,roof=bus?3.12:auto?1.76:hatch?1.53:1.46;
  profile(paint,[-l,w*.84,.2,sill*.83],[-l*.72,w,.12,sill],[l*.78,w,.12,sill],[l,w*.91,.2,sill*.94]);
  const a=bus?-l:auto?-1.15:-1.11,b=bus?-l+.2:auto?-.8:-.42,c=bus?l-.12:auto?1.22:hatch?1.15:.62;
  profile(glass,[a,w*.91,sill*.79,sill],[b,w*.84,sill*.9,roof-.1],[c,w*.84,sill*.92,roof-.1],[l-.07,w*.89,sill*.84,sill]);
  panel(0,roof-.05,(b+c)/2,w*1.6,.14,c-b,auto?'#ffbf26':bus?'#e6e9dd':paint);
  for(const end of [-1,1])for(const side of [-1,1])
   panel(side*w*.58,.68,l*end,w*.31,.122,.045,end<0?'#fff7ce':'#ff2821');
 }else if(bus) {
  profile(paint,[-l,1.12,.4,1.42],[-l+.31,w,.31,1.5],[l-.22,w,.31,1.5],[l,1.18,.4,1.45]);
  profile(glass,[-l,1.12,1.27,2.81],[-l+.29,1.2,1.25,2.99],[l,1.18,1.25,2.99]);
  panel(0,3.04,0,2.37,.24,10.53,'#e6e9dd');
  panel(0,3.23,1,1.68,.26,3.5,'#98a7ac');
  for(let j=-4;j<=4;j++)panel(0,2.14,j*1.12,2.43,1.6,.09,trim);
  panel(0,1.38,0,2.44,.18,10.57,'#dedeca');
  panel(0,2.72,-l,1.64,.17,.05,'#efb350');
  panel(0,.59,-l,1.4,.23,.05,trim);
  panel(0,1.12,0,2.44,.064,10.6,'#c8ba8c');
  for(const dz of [-1.1,0,1.1])panel(0,3.37,1+dz,1.12,.04,.68,trim);
 } else if(auto) {
  profile(paint,[-l,.32,.43,.92],[-.9,.61,.3,.97],[-.55,w,.27,.86],[l,w,.27,.9]);
  profile(glass,[-1.23,.53,.85,1.08],[-.83,.64,.89,1.61],[1.29,.67,.86,1.61]);
  profile('#ffbf26',[-.96,.62,1.55,1.66],[-.59,.72,1.52,1.81],[1.23,.72,1.53,1.8],[l,.7,.88,1.67]);
  panel(0,1.19,.47,1.43,.81,.08,'#f5b72b');
  panel(0,1.22,l,.96,.37,.02,glass);
  panel(0,.83,l,1.21,.11,.05,trim);
  for(const dir of [-1,1]) {
   panel(dir*.72,1.31,-.82,.16,.13,.08,trim);
   panel(dir*.66,.76,0,.12,.05,2.1,'#cdb566');
  }
 } else {
  profile(paint,[-l,.713,.27,.735],[-l+.14,.836,.21,.804],[-l+.39,w,.186,.862],
   [-1.06,w,.174,.962],[.64,w,.179,.985],[l-.33,w,.205,1.03],[l,.79,.29,.919]);
  const rear=hatch?1.15:.58, roof=hatch?1.54:1.438;
  profile(glass,[-1.15,.838,.865,.949],[-.54,.768,.924,roof-.066],[-.31,.734,.93,roof],
   [rear,.73,.956,roof],[rear+.2,.75,.952,roof-.067],[l-.27,.837,.93,1.008]);
  profile(paint,[-.54,.672,roof-.084,roof-.047],[-.31,.676,roof-.026,roof+.028],
   [rear,.672,roof-.025,roof+.024],[rear+.22,.676,roof-.088,roof-.049]);
  panel(0,1.18,.106,1.542,.483,.096,trim);
  panel(0,.531,-l,1.04,.216,.041,trim);
  panel(0,.307,-l,.98,.065,.038,trim);
  panel(0,.724,l,1.39,.047,.047,'#aeb1b4');
  for(const side of [-1,1]) {
   panel(.88*side,1.022,-.759,.237,.092,.169,paint);
   panel(.91*side,.227,0,.051,.081,2.23,trim);
   panel(.894*side,.804,.053,.026,.036,2.04,'#adb1b0');
   panel(side*.722,1.198,-.812,.081,.073,.815,paint,-.639);
  }
 }
 if(!distant)for(const end of [-1,1]){
  panel(0,.48,l*end,w*.46,.14,.045,'#fbd577');
  for(const side of [-1,1]) {
   panel(side*w*(auto?.32:.66),.68,l*end,w*.33,.13,.059,end<0?'#fff7ce':'#ff2821');
   if(auto && end<0 && side===1)continue;
   const r=bus?.48:auto?.235:.32, z=l*end*(bus?.65:auto?.74:.63);
   const x=auto&&end<0?0:side*(w-.09);
   piece(new THREE.CylinderGeometry(r,r,.25,8).rotateZ(Math.PI/2).translate(x,r,z),'#101318');
   piece(new THREE.CircleGeometry(r*.64,8).rotateY(side*Math.PI/2).translate(x+side*.127,r,z),'#a2a6a8');
  }
 }
 // Feathered contact patch, in the same draw as the car.
 const patch=new THREE.PlaneGeometry(w*2.41,l*2.19,distant?1:4,distant?1:4).rotateX(-Math.PI/2).translate(0,.008,0);
 piece(patch,'#111315');
 const shade=patch.getAttribute('color');
 if(!distant)for(let i=0;i<25;i++)if(i%5===0||i%5===4||i<5||i>=20)shade.setXYZ(i,.067,.071,.069);
 const merged=mergeGeometries(pieces)!;
 pieces.forEach(g=>g.dispose());
 return merged;
}

// Per-instance paint leaves tyres, registration plates and glass unaffected.
// A sky lobe on the windscreens keeps them distinct from black trim at speed.
export function vehicleFinish(shader:THREE.WebGLProgramParametersWithUniforms) {
 shader.vertexShader='attribute float finish; varying float surfaceType;\n'+shader.vertexShader.replace('#include <color_vertex>',`
  surfaceType=finish;
  vColor=color;
  #ifdef USE_INSTANCING_COLOR
   if(finish==1.)vColor*=instanceColor;
  #endif`);
 shader.fragmentShader='varying float surfaceType;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
  if(surfaceType>2.5)outgoingLight+=diffuseColor.rgb*1.7;
  else if(surfaceType>1.5){
   vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   outgoingLight=outgoingLight*.65+vec3(.14,.21,.29)*smoothstep(-.15,.6,ray.y);
  }
  #include <opaque_fragment>`);
}
