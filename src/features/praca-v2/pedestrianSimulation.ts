import {Frustum,Matrix4,Sphere,Vector3,type Object3D,type PerspectiveCamera} from 'three'
import {createPedestrians,stepPedestrians,type PedestrianInput} from '../graphics-lab/pedestrians'
import {createPedestrianVisual} from '../graphics-lab/pedestrianVisual'
import type {PedestrianSupport} from '../graphics-lab/pedestrianGraph'
import {buildV2PedestrianGraph} from './pedestrianNetwork'

export function createV2PedestrianSession(template:Object3D,support:PedestrianSupport){
  const graph=buildV2PedestrianGraph(support),state=createPedestrians(),visual=createPedestrianVisual(template)
  const frustum=new Frustum(),matrix=new Matrix4(),sphere=new Sphere(new Vector3(),1.5)
  let disposed=false,ms=0
  return {
    root:visual.root,
    configure(enabled:boolean,density:number){state.enabled=enabled;state.density=Math.max(0,Math.min(1,Number.isFinite(density)?density:1))},
    update(input:Omit<PedestrianInput,'visible'>,camera:PerspectiveCamera,delta:number){
      if(disposed)return
      const start=performance.now()
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      stepPedestrians(state,graph,support,{...input,visible:p=>{sphere.center.set(p.x,support.ground(p.x,p.z)+.9,p.z);return frustum.intersectsSphere(sphere)}},delta)
      visual.update(state.agents,camera,delta,input.profile)
      ms=performance.now()-start
    },
    obstacles(){return state.agents.map(a=>({x:a.x,z:a.z,radius:.32,id:a.id}))},
    snapshot(){return {enabled:state.enabled,density:state.density,active:state.agents.length,walking:state.agents.filter(a=>a.speed>.05).length,target:state.target,nodes:graph.nodes.length,estimated:graph.nodes.filter(n=>n.estimated).length,distance:state.agents.reduce((sum,a)=>sum+a.distance,0),rendered:visual.snapshot().rendered,cpuMs:ms}},
    dispose(){if(disposed)return;disposed=true;visual.dispose();state.agents.length=0}
  }
}
