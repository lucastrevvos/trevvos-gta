import { expect,test } from 'vitest'
import { Mesh,Box3,Vector3 } from 'three'
import { createStreetFurniture,mappedSignalAnchors,signalPlacements,SIGNAL_RADIUS } from './streetFurniture'
import { sidewalkRise,CURB_HEIGHT,urbanWalkAltitude } from './sidewalks'
import { dem } from './terrainModel'
import survey from './survey.json'

test('signal anchors preserve the five original OSM points without inventing extra assets',()=>{
  const anchors=mappedSignalAnchors()
  expect(anchors).toHaveLength(5)
  expect(anchors.map(p=>p.id).sort()).toEqual(['node/6151964346','node/9112290330','node/9112290332','node/9112290359','node/9112290442'].sort())
  for(const a of anchors)expect(a.anchor).toEqual(survey.records.find(r=>r.id===a.id)!.anchor)
})
test('signal supports are deterministic, on full sidewalks and not at road nodes',()=>{
  const placements=signalPlacements()
  expect(placements.length).toBeGreaterThan(0)
  expect(placements.length).toBeLessThanOrEqual(5)
  expect(new Set(placements.map(p=>p.id)).size).toBe(placements.length)
  expect(signalPlacements()).toEqual(placements)
  for(const p of placements){
    expect(sidewalkRise(p.x,p.z)).toBe(CURB_HEIGHT)
    expect(p.offset).toBeGreaterThan(SIGNAL_RADIUS)
    expect(p.offset).toBeLessThan(10)
    expect(Math.hypot(p.x-p.anchor[0],p.z-p.anchor[1])).toBeCloseTo(p.offset,8)
    expect(mappedSignalAnchors().find(a=>a.id===p.id)?.anchor).toEqual(p.anchor)
  }
})
test('static models sit on the physical surface and share assets',()=>{
  const g=createStreetFurniture()
  try{
    expect(g.children).toHaveLength(signalPlacements().length)
    for(const p of signalPlacements()){
      const root=g.getObjectByName(p.id)!
      expect([root.position.x,root.position.z]).toEqual([p.x,p.z])
      expect(root.position.y).toBeCloseTo(urbanWalkAltitude(p.x,p.z)!-dem.originAltitude,7)
      expect(root.userData.positionSource).toContain('estimated')
      expect(new Box3().setFromObject(root).getSize(new Vector3()).y).toBeGreaterThan(3)
    }
  }finally{
    const geometries=new Set<Mesh['geometry']>(),materials=new Set<import('three').Material>()
    g.traverse(o=>{if(o instanceof Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)}})
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())
  }
})
