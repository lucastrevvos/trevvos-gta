import {artAltitude} from '../praca-v2/cathedralGrade'
import {dem} from '../praca-v2/terrainModel'
import {createArchitecture,mappedBuildings} from '../praca-v2/architecture'
import {createFigueira,FIGUEIRA} from '../praca-v2/firstArt'
import {Group} from 'three'
import survey from '../praca-v2/survey.json'
import type {LabData,Point,GeoEntity} from '../graphics-lab/geography'

const buildingIds=new Set(mappedBuildings().map(r=>r.id))
export function cityCoreGround(base:LabData['ground'],x:number,z:number){
  const h=base(x,z),a=artAltitude(x,z)
  if(!Number.isFinite(h)||a===null)return h
  const [minX,minZ,maxX,maxZ]=dem.bounds
  const t=Math.max(0,Math.min(1,Math.min(x-minX,z-minZ,maxX-x,maxZ-z)/12))
  const weight=t*t*(3-2*t)
  return h+(a-dem.originAltitude-h)*weight
}
export function cityCoreData(data:LabData):LabData{
  if(data.coordinates.origin.longitude!==dem.origin[0]||data.coordinates.origin.latitude!==dem.origin[1]||data.elevation.originAltitude!==dem.originAltitude)throw Error('Datum V2 incompatível com a cidade')
  return {...data,ground:(x,z)=>cityCoreGround(data.ground,x,z)}
}
export function matchesCityCore(entity:GeoEntity){
  const record=survey.records.find(r=>r.id===entity.id)
  return !!record&&record.version===entity.version&&record.type===entity.geometry.type&&JSON.stringify(record.geometry)===JSON.stringify(entity.geometry.coordinates)
}
export function cityCoreBuilding(entity:GeoEntity,data:LabData){
  const id=entity.id
  if(!buildingIds.has(id)||!matchesCityCore(entity))return undefined
  const group=createArchitecture(true,key=>key===id,(x,z)=>data.ground(x,z)+dem.originAltitude)
  const model=group.children[0]
  if(!(model instanceof Group))return undefined
  model.removeFromParent()
  model.userData.cityCore=true
  return model
}
export function cityCoreFigueira(data:LabData,point:Point){
  const model=createFigueira()
  // Preserve surveyed XY, adapt only the vertical datum to the resident grade.
  model.position.set(point.x,data.ground(point.x,point.z),point.z)
  model.userData.cityCore=true
  return model
}
export const cityCoreFigueiraId=FIGUEIRA.id
