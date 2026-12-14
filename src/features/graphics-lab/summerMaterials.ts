import { Color, DoubleSide, MeshStandardMaterial } from 'three'

// Original MIT study. No image samples, site shaders or third-party textures.
export const SUMMER_CENTER = { x: 24.3, z: -54.2 }
export function inSummerSlice(p: { x: number; z: number }) {
  return (
    Math.abs(p.x - SUMMER_CENTER.x) <= 15 &&
    Math.abs(p.z - SUMMER_CENTER.z) <= 15
  )
}
export function summerMaterials() {
  return [
    '#b7bcb2',
    '#58b5a0',
    '#e9d7ac',
    '#c77453',
    '#658f99',
    '#376f5c',
    '#4b8266',
    '#669473',
    '#806c50',
    '#213d3c'
  ].map((color, i) => {
    const m = new MeshStandardMaterial({
      color,
      roughness: i === 0 ? 0.48 : 0.86,
      metalness: i === 0 ? 0.24 : 0,
      side: DoubleSide
    })
    if (i >= 5 && i <= 7) m.flatShading = true
    if (i === 1) {
      m.emissive.set('#246c60')
      m.emissiveIntensity = 0.18
    }
    m.name = `summer/${i}`
    return m
  })
}

/** World-locked stone setts; only recolours existing pavement in the 30 m study.
 * Wave layout is an artistic approximation, not a measured paving survey. */
export function summerPaving(material: MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.summerCream = { value: new Color('#d8cfb4') }
    shader.uniforms.summerBasalt = { value: new Color('#65736b') }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 summerWorld;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nsummerWorld=(modelMatrix*vec4(transformed,1.0)).xyz;'
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec3 summerWorld;
      uniform vec3 summerCream, summerBasalt;
      float settHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 p=summerWorld.xz;
        float edge=max(abs(p.x-24.3),abs(p.y+54.2));
        float mask=1.0-smoothstep(13.5,15.0,edge);
        vec2 q=vec2(p.x*0.88+p.y*0.48,p.y*0.88-p.x*0.48);
        vec2 grid=q/0.115, cell=floor(grid), f=fract(grid), nearest=cell;
        float first=8.0, second=8.0;
        for(int sy=-1;sy<=1;sy++) for(int sx=-1;sx<=1;sx++) {
          vec2 neighbour=vec2(float(sx),float(sy));
          vec2 key=cell+neighbour;
          vec2 jitter=vec2(settHash(key),settHash(key+vec2(37.0,9.0)));
          vec2 delta=neighbour+0.5+(jitter-0.5)*0.65-f;
          float dist=dot(delta,delta);
          if(dist<first){second=first;first=dist;nearest=key;}else second=min(second,dist);
        }
        cell=nearest;
        float grain=settHash(cell);
        float aa=max(fwidth(grid.x),fwidth(grid.y));
        float joint=mix(smoothstep(0.01,0.045,second-first),0.9,smoothstep(0.25,0.9,aa));
        vec2 centre=(cell+0.5)*0.115;
        float wave=abs(mod(centre.y+0.72*sin(centre.x*1.32)+1.8,3.6)-1.8);
        float dark=1.0-smoothstep(0.25,0.36,wave);
        vec3 stone=mix(summerCream,summerBasalt,dark)*(0.94+grain*0.12);
        stone*=mix(0.82,1.0,joint);
        diffuseColor.rgb=mix(diffuseColor.rgb,stone,mask);`
      )
  }
  material.customProgramCacheKey = () => 'summer-floripa-stone-v1'
}
