import { BoxGeometry,CylinderGeometry,Group,Mesh,MeshStandardMaterial,TorusGeometry,Vector3,Quaternion } from 'three'
import type { BicycleState } from '../graphics-lab/bicycle'

// Original stylized metric model; the front is -Z.
export function createScooterVisual(){
  const model=new Group(),chassis=new Group(),steering=new Group(),front=new Group(),rear=new Group()
  model.name='Trevvos electric scooter · original MIT'
  model.userData={original:true,license:'MIT',units:'metres'}
  model.add(chassis);chassis.add(steering,rear);steering.add(front)
  const paint=new MeshStandardMaterial({color:'#e1a447',roughness:.53,metalness:.35})
  const rubber=new MeshStandardMaterial({color:'#242a2c',roughness:.95})
  const metal=new MeshStandardMaterial({color:'#a9b1b0',roughness:.42,metalness:.55})
  function mesh(parent:Group,g:BoxGeometry|CylinderGeometry|TorusGeometry,m:MeshStandardMaterial,x:number,y:number,z:number){
    const o=new Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o
  }
  function tube(parent:Group,a:number[],b:number[],radius:number,m:MeshStandardMaterial){
    const A=new Vector3(...a),B=new Vector3(...b),d=B.clone().sub(A),mid=A.clone().add(B).multiplyScalar(.5)
    const o=mesh(parent,new CylinderGeometry(radius,radius,d.length(),12),m,mid.x,mid.y,mid.z)
    o.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),d.normalize()))
  }
  mesh(chassis,new BoxGeometry(.19,.09,.61),paint,0,.135,.045)
  mesh(chassis,new BoxGeometry(.18,.015,.54),rubber,0,.188,.045)
  tube(chassis,[0,.135,.34],[0,.125,.415],.04,metal)
  rear.position.set(0,.125,.415)
  steering.position.set(0,.125,-.415)
  tube(steering,[0,0,0],[0,.99,.09],.027,metal)
  tube(steering,[0,.99,.09],[-.26,.99,.09],.018,metal)
  tube(steering,[0,.99,.09],[.26,.99,.09],.018,metal)
  for(const sign of [-1,1])tube(steering,[sign*.17,.99,.09],[sign*.28,.99,.09],.025,rubber)
  mesh(steering,new BoxGeometry(.09,.075,.065),paint,0,.95,.035)
  for(const wheel of [front,rear]){
    const tire=new TorusGeometry(.102,.023,8,28);tire.rotateY(Math.PI/2)
    mesh(wheel,tire,rubber,0,0,0)
    const hub=new CylinderGeometry(.08,.08,.055,20);hub.rotateZ(Math.PI/2)
    mesh(wheel,hub,metal,0,0,0)
    tube(wheel,[0,0,0],[0,.085,0],.007,rubber)
  }
  return {model,update(s:BicycleState,riding:boolean){
    model.position.set(s.x,s.y,s.z);model.rotation.y=-s.heading
    chassis.rotation.set(s.pitch,0,riding?s.lean:0)
    steering.rotation.y=-s.steer
    front.rotation.x=rear.rotation.x=-s.wheelAngle
  }}
}
