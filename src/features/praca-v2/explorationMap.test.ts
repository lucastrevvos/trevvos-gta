import {expect,test} from 'vitest'
import survey from './survey.json'
import { collisionLabel,destinations,headingDegrees,mapBounds,mapFeatures,mapHeight,mapWidth,nearestDestination,projectPoint,straightDistance } from './explorationMap'
test('minimap preserves scale and north is negative Z',()=>{
  expect(projectPoint({x:mapBounds.minX,z:mapBounds.minZ})).toEqual({x:0,y:0})
  expect(projectPoint({x:mapBounds.maxX,z:mapBounds.maxZ})).toEqual({x:mapWidth,y:mapHeight})
  expect(projectPoint({x:0,z:-10}).y).toBe(projectPoint({x:0,z:0}).y-10)
  expect(headingDegrees(Math.PI/2)).toBe(90)
  expect(headingDegrees(-Math.PI/2)).toBe(270)
  expect(straightDistance({x:0,z:0},{x:3,z:4})).toBe(5)
})
test('destinations retain all selected OSM anchors and never imply a route',()=>{
  expect(destinations).toHaveLength(11)
  for(const d of destinations){
    const r=survey.records.find(r=>r.id===d.id)!
    expect([d.x,d.z]).toEqual(r.anchor)
    expect(nearestDestination(d).destination.id).toBe(d.id)
    expect(nearestDestination(d).distance).toBe(0)
  }
  expect(mapFeatures.filter(r=>r.category==='building'&&r.partial)).toHaveLength(37)
  expect(collisionLabel('way/131337293')).toBe('Catedral Metropolitana')
  expect(collisionLabel('way/1046999621')).toContain('não renderizado')
})
