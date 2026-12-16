import { readFile } from 'node:fs/promises'
import { expect,test } from 'vitest'
import { altitude,buildTerrain,dem,clipSegment,drapedSegments } from './terrainModel'

test('every mesh vertex preserves the pinned DEM at 1:1 scale',async()=>{
  const source=JSON.parse(await readFile('scripts/geography/centro-source.json','utf8'))
  const geometry=buildTerrain()
  try{
    const pos=geometry.attributes.position
    expect(pos.count).toBe(dem.columns*dem.rows)
    expect(geometry.index!.count).toBe((dem.columns-1)*(dem.rows-1)*6)
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i)
      const original=source.dem.heights[`${x}:${z}`]
      expect(dem.heights[i]).toBe(original)
      expect(pos.getY(i)).toBeCloseTo(original-dem.originAltitude,4)
      expect(altitude(x,z)).toBeCloseTo(original,9)
      expect(geometry.attributes.normal.getY(i)).toBeGreaterThan(0)
    }
  }finally{geometry.dispose()}
})
test('interpolation uses the rendered triangle and refuses missing coverage',()=>{
  const [x,z,,maxZ]=dem.bounds
  expect(altitude(x-0.01,z)).toBeNull()
  expect(altitude(x,maxZ+0.01)).toBeNull()
  expect(altitude(NaN,z)).toBeNull()
  const a=dem.heights[0],b=dem.heights[1],c=dem.heights[dem.columns],d=dem.heights[dem.columns+1]
  expect(altitude(x+1,z+1)).toBeCloseTo(a+(b-a)/4+(c-a)/4,9)
  expect(altitude(x+3,z+3)).toBeCloseTo(d+(c-d)/4+(b-d)/4,9)
  expect(clipSegment([x-10,z-10],[x-2,z-2])).toBeNull()
  expect(clipSegment([x-10,z+2],[x+6,z+2])).toEqual([[x,z+2],[x+6,z+2]])
  const lines=drapedSegments([[[x-10,z+2],[x+6,z+2]]])
  expect(lines).toHaveLength(36)
  for(let i=0;i<lines.length;i+=3){
    expect(lines[i+1]).toBeCloseTo(altitude(lines[i],lines[i+2])!-dem.originAltitude+0.18,8)
  }
})
