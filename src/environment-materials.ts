import * as THREE from 'three';
import { random } from './environment';

export const MINERAL_TEXTURE_SIZE = 128;

// 64 KiB before mipmaps, generated once for the entire corridor. Low-frequency
// pigment plus aggregate flecks, tiled seamlessly; no network or texture pack.
export function createMineralTexture() {
 const size = MINERAL_TEXTURE_SIZE, rng = random(0x51a9);
 const coarse = Array.from({ length: 64 }, () => rng());
 const pixels = new Uint8Array(size * size * 4);
 for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
  const u = x * 8 / size, v = y * 8 / size, ix = Math.floor(u), iy = Math.floor(v);
  const a = u - ix, b = v - iy;
  const sample = (dx: number, dy: number) => coarse[((iy + dy) % 8) * 8 + (ix + dx) % 8];
  const cloud = (sample(0, 0) * (1 - a) + sample(1, 0) * a) * (1 - b) + (sample(0, 1) * (1 - a) + sample(1, 1) * a) * b;
  const fleck = rng(), pigment = fleck > .96 ? .59 + cloud * .17 : .82 + cloud * .13 + fleck * .05;
  const offset = (y * size + x) * 4, value = Math.round(pigment * 255);
  pixels.set([value, value, value, 255], offset);
 }
 const texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
 texture.name = 'shared procedural mineral grain';
 texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
 texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
 texture.generateMipmaps = true; texture.needsUpdate = true;
 return texture;
}

// Box UVs stretch over a whole 160 m slab. Project in instance-local metres
// instead: fine aggregate stays the same size on a sleeper, roof or tunnel wall
// and cannot swim when the world group moves past the stationary cab camera.
// One lookup on the dominant face, with ordinary mipmapping; no triplanar cost.
export function mineralMaterial(finish: THREE.MeshStandardMaterialParameters, texture: THREE.Texture, lean=false) {
 // Very rough non-metal surfaces have almost no specular response. Keep
 // direct, hemisphere and tunnel lighting while skipping the PBR specular lobe.
 const material = lean?new THREE.MeshLambertMaterial({map:texture}):new THREE.MeshStandardMaterial({ ...finish, map: texture });
 material.onBeforeCompile = shader => {
  const varyings = '\nvarying vec3 vMineralPosition;\nvarying vec3 vMineralNormal;\n';
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>' + varyings)
   .replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 mineralPosition = vec4(position, 1.0);
    vec3 mineralNormal = normal;
    #ifdef USE_INSTANCING
     mineralPosition = instanceMatrix * mineralPosition;
     mat3 mineralBasis = mat3(instanceMatrix);
     mineralNormal /= vec3(dot(mineralBasis[0], mineralBasis[0]), dot(mineralBasis[1], mineralBasis[1]), dot(mineralBasis[2], mineralBasis[2]));
     mineralNormal = mineralBasis * mineralNormal;
    #endif
    vMineralPosition = mineralPosition.xyz;
    vMineralNormal = normalize(mineralNormal);`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + varyings)
   .replace('#include <map_fragment>', `
    vec3 mineralAxis = abs(vMineralNormal);
    vec2 mineralUv = mineralAxis.y > max(mineralAxis.x, mineralAxis.z) ? vMineralPosition.xz
     : (mineralAxis.x > mineralAxis.z ? vMineralPosition.zy : vMineralPosition.xy);
    vec3 grain=texture2D(map, mineralUv * 0.5).rgb;
    diffuseColor.rgb *= clamp((grain-.92)*2.7+.86,.25,1.2);
    if(mineralAxis.y>.9) {
     // Contact and oil staining in the rail seats, lane wear on asphalt.
     float across=abs(vMineralPosition.x+2.1);
     if(vMineralPosition.y< -2.) {
      float canopy=length(vec2(across-22.,mod(vMineralPosition.z+12.,40.)-20.));
      diffuseColor.rgb*=.52+.48*smoothstep(1.,10.,canopy);
      diffuseColor.rgb*=.52+.48*smoothstep(4.,10.,across);
     }
     float rail=abs(abs(across-2.1)-.7175);
     if(across<5. && vMineralPosition.y<.09)
      diffuseColor.rgb *= .5+.5*smoothstep(.04,.45,rail);
     if(across>10. && across<22. && vMineralPosition.y<-.75 && diffuseColor.r<.085) {
      float tyre=abs(abs(abs(across-16.1)-1.7)-.64);
      diffuseColor.rgb *= .62+.38*smoothstep(.04,.45,tyre);
      float weather=texture2D(map,vMineralPosition.xz*vec2(.15,.035)).r;
      diffuseColor.rgb *= clamp(1.+(weather-.91)*4.,.45,1.25);
      float edge=step(21.4,across);
      diffuseColor.rgb*=1.-.55*edge;
     }
     if(across>21. && across<23. && vMineralPosition.y< -2. && diffuseColor.r>.16){
      float stripe=step(.5,fract(vMineralPosition.z*.5));
      diffuseColor.rgb*=.38+.62*stripe;
     }
    }`);
 };
 material.customProgramCacheKey = () => 'corridor-mineral-metres-v1';
 return material;
}
