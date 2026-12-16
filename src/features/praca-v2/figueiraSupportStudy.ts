import {BoxGeometry,CylinderGeometry,Group,Mesh,MeshStandardMaterial,Vector3,Quaternion} from 'three'
import {FIGUEIRA} from './firstArt'
import {artAltitude} from './cathedralGrade'
import {dem} from './terrainModel'

// Artistic study only: contacts follow the procedural tree, not a survey
// of the existing or replacement support system. Never add to gameplay.
export function createFigueiraSupportStudy(tree:Group){
  const group=new Group()
  group.name='Estudo ilustrativo de escoras — NÃO medido'
  group.userData={previewOnly:true,observed:false,source:'procedural branch contacts; historic support concept, not current layout'}
  const steel=new MeshStandardMaterial({color:'#637169',metalness:.45,roughness:.64})
  const pad=new MeshStandardMaterial({color:'#7f7361',roughness:.95})
  const axis=new Vector3(0,1,0)
  const samples=tree.userData.illustrativeSupports as number[][]
  for(const [x,y,z] of samples){
    const X=FIGUEIRA.x+x,Z=FIGUEIRA.z+z,base=artAltitude(X,Z)
    if(base===null)continue
    const bottom=new Vector3(X,base-dem.originAltitude,Z),top=new Vector3(X,tree.position.y+y-.16,Z)
    if(top.y-bottom.y<.5)continue
    const d=top.clone().sub(bottom)
    const pole=new Mesh(new CylinderGeometry(.055,.072,d.length(),12),steel)
    pole.position.copy(bottom).addScaledVector(d,.5);pole.quaternion.copy(new Quaternion().setFromUnitVectors(axis,d.clone().normalize()))
    const foot=new Mesh(new BoxGeometry(.28,.09,.28),steel);foot.position.copy(bottom);foot.position.y+=.045
    const saddle=new Mesh(new BoxGeometry(.32,.12,.22),pad);saddle.position.copy(top)
    for(const mesh of [pole,foot,saddle]){mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)}
  }
  return group
}
