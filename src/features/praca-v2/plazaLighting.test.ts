import {expect,test} from 'vitest'
import {Color,DirectionalLight,Fog,HemisphereLight,Scene} from 'three'
import {applyPlazaLighting,summerSunDirection,profiles,lightingNames} from './plazaLighting'

test('summer solar direction uses east in the morning, west in the afternoon and high noon',()=>{
  const morning=summerSunDirection(8),noon=summerSunDirection(12),afternoon=summerSunDirection(17)
  expect(morning.x).toBeGreaterThan(0)
  expect(afternoon.x).toBeLessThan(0)
  expect(noon.y).toBeGreaterThan(.99)
  for(const v of [morning,noon,afternoon]){expect(v.length()).toBeCloseTo(1);expect(v.y).toBeGreaterThan(0)}
})
test('lighting comparison changes only atmosphere and sun parameters, preserving shadow resolution and target',()=>{
  const scene=new Scene(),sun=new DirectionalLight(),hemi=new HemisphereLight(),renderer={toneMappingExposure:1}
  sun.target.position.set(-6,0,8)
  sun.shadow.mapSize.set(1024,1024)
  const target=sun.target.position.clone()
  try{
    for(const name of lightingNames){
      applyPlazaLighting(scene,sun,hemi,renderer,name)
      expect(renderer.toneMappingExposure).toBe(profiles[name].exposure)
      expect(sun.intensity).toBe(profiles[name].direct)
      expect(hemi.intensity).toBe(profiles[name].ambient)
      expect((scene.background as Color).getHexString()).toBe(profiles[name].background.slice(1))
      expect((scene.fog as Fog).far).toBeGreaterThan((scene.fog as Fog).near)
      expect(sun.shadow.camera.right).toBe(profiles[name].shadowExtent)
      expect(sun.shadow.mapSize.x).toBe(1024)
      expect(sun.target.position.equals(target)).toBe(true)
    }
    expect(sun.position.toArray()).toEqual([-90,140,-60])
  }finally{sun.shadow.dispose()}
})
