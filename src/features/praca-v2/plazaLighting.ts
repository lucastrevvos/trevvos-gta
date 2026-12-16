import {Color,DirectionalLight,Fog,HemisphereLight,Scene,Vector3,type WebGLRenderer} from 'three'

export const lightingNames=['day','morning','afternoon','baseline'] as const
export type LightingPreset=typeof lightingNames[number]
export const lightingLabels:Record<LightingPreset,string>={day:'Dia de verão',morning:'Manhã',afternoon:'Fim de tarde',baseline:'Comparar V2.18.7'}
type Profile={solarHour:number;sun:string;direct:number;sky:string;ground:string;ambient:number;background:string;fog:string;near:number;far:number;exposure:number;shadowExtent:number}
export const profiles:Record<LightingPreset,Profile>={
  day:{solarHour:11,sun:'#fff1dc',direct:2.65,sky:'#dbe8ff',ground:'#a49477',ambient:1.55,background:'#b8d5e5',fog:'#c6d9e0',near:135,far:420,exposure:1.05,shadowExtent:88},
  morning:{solarHour:8,sun:'#ffe3bc',direct:2.35,sky:'#c3dcff',ground:'#a99072',ambient:1.45,background:'#c2dbea',fog:'#c9dce5',near:115,far:370,exposure:1.10,shadowExtent:88},
  afternoon:{solarHour:17,sun:'#ffd1a0',direct:2.25,sky:'#bdd0ec',ground:'#b48b69',ambient:1.25,background:'#e3c7b5',fog:'#d8c8ba',near:100,far:345,exposure:1.12,shadowExtent:100},
  baseline:{solarHour:11,sun:'#fff0d0',direct:3,sky:'#d5e8fb',ground:'#9a8466',ambient:2,background:'#b5d5e6',fog:'#c3d7d9',near:100,far:340,exposure:1.15,shadowExtent:35}
}
// Approximate summer-solstice solar direction at the plaza latitude.
// Solar time, not civil time; no live weather or date claim.
// X east, Y up, Z south.
export function summerSunDirection(solarHour:number){
  const rad=Math.PI/180,latitude=-27.5975*rad,declination=-23.44*rad,h=(solarHour-12)*15*rad
  return new Vector3(-Math.cos(declination)*Math.sin(h),
    Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(h),
    -(Math.cos(latitude)*Math.sin(declination)-Math.sin(latitude)*Math.cos(declination)*Math.cos(h))).normalize()
}
export function applyPlazaLighting(scene:Scene,sun:DirectionalLight,hemisphere:HemisphereLight,renderer:Pick<WebGLRenderer,'toneMappingExposure'>,preset:LightingPreset){
  const p=profiles[preset]
  sun.color.set(p.sun);sun.intensity=p.direct
  hemisphere.color.set(p.sky);hemisphere.groundColor.set(p.ground);hemisphere.intensity=p.ambient
  scene.background=new Color(p.background);scene.fog=new Fog(p.fog,p.near,p.far)
  renderer.toneMappingExposure=p.exposure
  if(preset==='baseline')sun.position.set(-90,140,-60)
  else sun.position.copy(sun.target.position).addScaledVector(summerSunDirection(p.solarHour),180)
  const sc=sun.shadow.camera
  sc.left=-p.shadowExtent;sc.right=p.shadowExtent;sc.top=p.shadowExtent;sc.bottom=-p.shadowExtent
  sc.near=10;sc.far=preset==='baseline'?270:380;sc.updateProjectionMatrix()
  sun.shadow.normalBias=preset==='baseline'?.035:.065
  sun.shadow.bias=-.00015
  sun.shadow.needsUpdate=true
}
