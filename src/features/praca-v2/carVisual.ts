import {BoxGeometry,CylinderGeometry,Group,Mesh,MeshStandardMaterial} from 'three'
import {wheelContacts} from './carPhysics'
import type {BicycleState} from '../graphics-lab/bicycle'

// Original stylized compact, 3.6 x 1.7 m; no manufacturer identity.
export function createCarVisual(color='#4b718c'){
  const model=new Group(),body=new Group()
  model.name='Carro compacto experimental';model.add(body)
  const paint=new MeshStandardMaterial({color,roughness:.36,metalness:.42})
  const glass=new MeshStandardMaterial({color:'#344b59',roughness:.24,metalness:.3})
  const rubber=new MeshStandardMaterial({color:'#242728',roughness:.94})
  const trim=new MeshStandardMaterial({color:'#aeb6b6',roughness:.5,metalness:.5})
  const white=new MeshStandardMaterial({color:'#fff2d6',emissive:'#55451d',roughness:.5})
  const red=new MeshStandardMaterial({color:'#a72d27',roughness:.55})
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:MeshStandardMaterial)=>{
    const mesh=new Mesh(new BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;body.add(mesh)
  }
  box(1.56,.48,3.6,0,.58,0,paint)
  box(1.40,.47,1.72,0,1.02,.1,glass)
  box(1.44,.10,1.76,0,1.30,.10,paint)
  box(1.59,.14,.12,0,.39,-1.76,trim);box(1.59,.14,.12,0,.39,1.76,trim)
  for(const side of [-1,1]){
    box(.33,.16,.055,side*.51,.70,-1.80,white)
    box(.31,.16,.055,side*.51,.70,1.80,red)
    box(.055,.035,.24,side*.79,.78,.12,trim)
  }
  const wheels:{pivot:Group;roll:Group;front:boolean}[]=[]
  for(const x of [-.74,.74])for(const z of [-1.21,1.21]){
    const pivot=new Group(),roll=new Group();pivot.position.set(x,.31,z);pivot.add(roll);model.add(pivot)
    const tire=new Mesh(new CylinderGeometry(.31,.31,.20,18),rubber);tire.rotation.z=Math.PI/2;tire.castShadow=tire.receiveShadow=true;roll.add(tire)
    const rim=new Mesh(new CylinderGeometry(.18,.18,.21,12),trim);rim.rotation.z=Math.PI/2;roll.add(rim)
    wheels.push({pivot,roll,front:z<0})
  }
  return {model,update(car:BicycleState,surface?:(x:number,z:number)=>number){
    model.position.set(car.x,car.y,car.z);model.rotation.y=-car.heading
    body.rotation.x=car.pitch;body.rotation.z=car.lean
    const contacts=surface?wheelContacts(car,car.heading,surface):[]
    for(const [i,w] of wheels.entries()){
      const h=contacts[i]
      w.pivot.position.y=Number.isFinite(h)?Math.max(.31-.22,Math.min(.31+.22,.31+h-car.y+.03)):.31
      w.pivot.rotation.y=w.front?-car.steer:0;w.roll.rotation.x=car.wheelAngle
    }
  }}
}
