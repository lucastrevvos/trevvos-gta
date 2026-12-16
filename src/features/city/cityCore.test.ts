import {expect,test} from 'vitest'
import {Group} from 'three'
import {cityCoreGround,cityCoreData,matchesCityCore,cityCoreBuilding} from './cityCore'
import {artAltitude} from '../praca-v2/cathedralGrade'
import {dem} from '../praca-v2/terrainModel'
import {createLabData,parseGeography,parseElevation} from '../graphics-lab/geography'
import {disposeCharacter} from '../../shared/avatarAsset'
import {readFileSync} from 'node:fs'

test('grade shares datum, preserves outside terrain and does not bridge missing data',()=>{
  const base=()=>25
  expect(cityCoreGround(base,0,0)).toBeCloseTo(artAltitude(0,0)!-dem.originAltitude)
  expect(cityCoreGround(base,dem.bounds[0],0)).toBe(25)
  expect(cityCoreGround(base,300,0)).toBe(25)
  expect(cityCoreGround(()=>NaN,0,0)).toBeNaN()
})
test('real coastal tile contains matching owned V2 landmarks with original anchors',()=>{
  const raw=JSON.parse(readFileSync('public/data/graphics-lab/coastal/0_0.json','utf8'))
  const geo=parseGeography(raw.geography),elevation=parseElevation(raw.elevation)
  const data=cityCoreData(createLabData({...geo,bbox:elevation.bbox},elevation))
  for(const id of ['way/131337293','way/150819853']){
    const entity=geo.features.find(f=>f.id===id)!
    expect(raw.owned).toContain(id)
    expect(matchesCityCore(entity)).toBe(true)
    expect(matchesCityCore({...entity,version:entity.version+1})).toBe(false)
    const model=cityCoreBuilding(entity,data)
    try{expect(model).toBeInstanceOf(Group);expect(model?.name).toBe(id);expect(model?.userData.cityCore).toBe(true);expect(model?.position.toArray().every(Number.isFinite)).toBe(true)}finally{if(model)disposeCharacter(model)}
  }
  expect(matchesCityCore(geo.features.find(f=>f.id==='node/5711754286')!)).toBe(true)
})
