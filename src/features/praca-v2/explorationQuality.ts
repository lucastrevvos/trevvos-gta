import { InstancedMesh, type Object3D } from 'three'

export type ExplorationQuality='balanced'|'low'
export const EXPLORATION_QUALITY={
  balanced:{pixelRatio:1,shadows:true,leafFraction:1},
  low:{pixelRatio:.55,shadows:false,leafFraction:.25}
} as const

// Interleave the existing instances once so a low-detail prefix samples the
// whole crown, instead of dropping the last three quarters of its branches.
// Keep each matrix paired with its original color; full count is reversible.
export function prepareFoliageDetail(root:Object3D){
  const entries:{mesh:InstancedMesh;count:number}[]=[]
  root.traverse(o=>{
    if(!(o instanceof InstancedMesh)||o.userData.keepFullDetail)return
    const count=o.count,matrices=o.instanceMatrix.array,original=matrices.slice()
    const colors=o.instanceColor?.array,originalColors=colors?.slice()
    let dst=0
    for(let offset=0;offset<4;offset++)for(let src=offset;src<count;src+=4){
      for(let k=0;k<16;k++)matrices[dst*16+k]=original[src*16+k]
      if(colors&&originalColors)for(let k=0;k<3;k++)colors[dst*3+k]=originalColors[src*3+k]
      dst++
    }
    o.instanceMatrix.needsUpdate=true
    if(o.instanceColor)o.instanceColor.needsUpdate=true
    // Cache the entire crown's bounds, also valid for any subset.
    o.computeBoundingSphere()
    entries.push({mesh:o,count})
  })
  return (quality:ExplorationQuality)=>{
    for(const {mesh,count} of entries)mesh.count=Math.ceil(count*EXPLORATION_QUALITY[quality].leafFraction)
  }
}
