import {expect,test} from 'vitest'
import {Box3,InstancedMesh,Mesh,Vector3} from 'three'
import {createFigueira,FIGUEIRA} from './firstArt'
import {createFigueiraSupportStudy} from './figueiraSupportStudy'
import {prepareFoliageDetail} from './explorationQuality'
import {disposeCharacter} from '../../shared/avatarAsset'

test('Figueira detail keeps position and leaf budget, with bounded crown and denser bark',()=>{
  const a=createFigueira(false),b=createFigueira()
  try{
    expect(b.position.toArray()).toEqual(a.position.toArray())
    expect(b.position.x).toBe(FIGUEIRA.x);expect(b.position.z).toBe(FIGUEIRA.z)
    expect(b.userData.illustrativeSupports).toEqual(a.userData.illustrativeSupports)
    expect((b.children[0] as Mesh).geometry.attributes.position.count).toBeGreaterThan((a.children[0] as Mesh).geometry.attributes.position.count)
    const leaves=b.children[1] as InstancedMesh,base=a.children[1] as InstancedMesh
    expect(leaves.count).toBe(base.count)
    const core=b.getObjectByName('Figueira / núcleo da copa') as InstancedMesh
    expect(core.count).toBe(218)
    const size=new Box3().setFromObject(b).getSize(new Vector3())
    expect(size.x).toBeLessThan(32)
    expect(new Box3().setFromObject(b).max.y-b.position.y).toBeLessThanOrEqual(13.5)
    const quality=prepareFoliageDetail(b);quality('low')
    expect(core.count).toBe(218);expect(leaves.count).toBe(Math.ceil(base.count/4))
    quality('balanced');expect(leaves.count).toBe(base.count)
  }finally{disposeCharacter(a);disposeCharacter(b)}
})
test('support study is separate, explicitly illustrative and follows procedural contacts',()=>{
  const tree=createFigueira(),study=createFigueiraSupportStudy(tree)
  try{
    expect(study.userData.previewOnly).toBe(true)
    expect(study.userData.observed).toBe(false)
    expect(study.children.length).toBeGreaterThan(0)
    expect(study.children.length).toBeLessThanOrEqual(15)
    expect(study.parent).toBeNull()
    expect(new Box3().setFromObject(study).isEmpty()).toBe(false)
  }finally{disposeCharacter(study);disposeCharacter(tree)}
})
