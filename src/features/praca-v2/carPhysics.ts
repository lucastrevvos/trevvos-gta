import {moveWithCollisions} from '../graphics-lab/physics'
import {stopBicycle,type BicycleState,type MobilityWorld,BICYCLE_CONFIG} from '../graphics-lab/bicycle'
import type {PlayerInput} from '../graphics-lab/player'
import type {Point} from '../graphics-lab/geography'
import {onRoad,CAR_CONFIG} from './carRoad'
import {sidewalkRise} from './sidewalks'
import {mappedPavingSegments} from './firstArt'

export const TRACK_WIDTH=1.48
export type CarSurface='road'|'pavement'|'offroad'
const paths=mappedPavingSegments()
export function classifyCarSurface(p:Point):CarSurface{
  if(onRoad(p))return 'road'
  if(sidewalkRise(p.x,p.z)>0||paths.some(s=>{
    const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],t=Math.max(0,Math.min(1,((p.x-s.a[0])*dx+(p.z-s.a[1])*dz)/(dx*dx+dz*dz||1)))
    return Math.hypot(p.x-s.a[0]-t*dx,p.z-s.a[1]-t*dz)<=s.width/2
  }))return 'pavement'
  return 'offroad'
}
export const grip={road:{speed:1,accel:1,steer:1,drag:1},pavement:{speed:.65,accel:.8,steer:.85,drag:1.2},offroad:{speed:.45,accel:.58,steer:.65,drag:1.65}} as const
export function wheelContacts(p:Point,heading:number,surface:MobilityWorld['surface'],wheelbase=CAR_CONFIG.wheelbase){
  const sin=Math.sin(heading),cos=Math.cos(heading)
  return [-1,1].flatMap(side=>[1,-1].map(axle=>surface(p.x+side*TRACK_WIDTH/2*cos+axle*wheelbase/2*sin,p.z+side*TRACK_WIDTH/2*sin-axle*wheelbase/2*cos)))
}
const mean=(a:number[])=>a.reduce((s,v)=>s+v,0)/a.length
const finite=(a:number[])=>a.every(Number.isFinite)
const approach=(v:number,t:number,amount:number)=>v<t?Math.min(t,v+amount):Math.max(t,v-amount)
export function updateCar(b:BicycleState,input:PlayerInput,dt:number,w:MobilityWorld,c:typeof BICYCLE_CONFIG=CAR_CONFIG,canDrive?: (point:Point)=>boolean,terrain:(point:Point)=>CarSurface=classifyCarSurface){
  b.physicsSteps=0
  if(!Number.isFinite(dt)||dt<0||dt>c.maxDelta){stopBicycle(b);return}
  b.remainder+=dt;b.collision=null;b.boundary=false;b.groundBlock=null
  while(b.remainder+1e-10>=c.fixedStep){
    const step=c.fixedStep;b.remainder=Math.max(0,b.remainder-step);b.physicsSteps++
    const previous=wheelContacts(b,b.heading,w.surface,c.wheelbase)
    if(!finite(previous)||!Number.isFinite(w.surface(b.x,b.z))){stopBicycle(b);b.collision='stream/unsupported';return}
    const g=grip[terrain(b)],speedLimit=c.maxSpeed*g.speed
    if(b.driveSpeed>speedLimit)b.driveSpeed=approach(b.driveSpeed,speedLimit,c.braking*step)
    else if(input.forward>0)b.driveSpeed=approach(b.driveSpeed,speedLimit,c.acceleration*g.accel*step)
    else if(input.forward<0&&input.run)b.driveSpeed=approach(b.driveSpeed,-c.reverseMaxSpeed,c.braking*step)
    else b.driveSpeed=approach(b.driveSpeed,0,(input.forward<0?c.braking:c.coasting*g.drag)*step)
    const targetSteer=Math.max(-1,Math.min(1,input.right))*(.66-.34*Math.min(1,Math.abs(b.driveSpeed)/c.maxSpeed))*g.steer
    b.steer+=(targetSteer-b.steer)*-Math.expm1(-step/.16)
    // Bound lateral acceleration as speed rises. Keep low-speed maneuverability.
    const yawLimit=Math.min(1.4,6*g.steer/Math.max(1,Math.abs(b.driveSpeed)))
    const heading=b.heading+Math.max(-yawLimit,Math.min(yawLimit,b.driveSpeed/c.wheelbase*Math.tan(b.steer)))*step
    const result=moveWithCollisions(b,Math.sin(heading)*b.driveSpeed*step,-Math.cos(heading)*b.driveSpeed*step,w.collisionSource,w.playable,c.radius)
    let next=result.point,contacts=wheelContacts(next,heading,w.surface,c.wheelbase)
    const centre=w.surface(next.x,next.z),oldCentre=w.surface(b.x,b.z)
    const rise=Math.max(centre-oldCentre,...contacts.map((h,i)=>h-previous[i]))
    const pitch=Math.atan2((contacts[0]+contacts[2]-contacts[1]-contacts[3])/2,c.wheelbase)
    const roll=Math.atan2((contacts[2]+contacts[3]-contacts[0]-contacts[1])/2,TRACK_WIDTH)
    const tooSteep=Math.hypot(pitch,roll)>c.maxSlopeDegrees*Math.PI/180&&rise>.001
    if((canDrive&&!canDrive(next))||!finite(contacts)||!Number.isFinite(centre)||rise>c.maxStepHeight||tooSteep){
      if(canDrive&&!canDrive(next))b.collision='road/restricted'
      else if(!finite(contacts)||!Number.isFinite(centre))b.collision='stream/unsupported'
      else b.groundBlock=rise>c.maxStepHeight?'step':'slope'
      next={x:b.x,z:b.z};contacts=previous;b.driveSpeed=0
    }else{
      b.heading=heading
      // A discrete curb hit consumes speed; smooth grades do not.
      if(rise>.045)b.driveSpeed*=.65
    }
    const floor=Math.max(mean(contacts),w.surface(next.x,next.z)-.10)+.03
    if(floor>=b.y||b.grounded&&b.y-floor<=c.groundSnap){b.y=floor;b.velocityY=0;b.grounded=true}
    else{b.grounded=false;b.velocityY=Math.max(-20,b.velocityY-c.gravity*step);b.y+=b.velocityY*step;if(b.y<=floor){b.y=floor;b.velocityY=0;b.grounded=true}}
    const dx=next.x-b.x,dz=next.z-b.z,traveled=Math.hypot(dx,dz)
    b.x=next.x;b.z=next.z;b.velocityX=dx/step;b.velocityZ=dz/step;b.speed=traveled/step;b.distance+=traveled
    b.wheelAngle+=traveled*Math.sign(b.driveSpeed)/c.wheelRadius
    const front=(contacts[0]+contacts[2])/2,rear=(contacts[1]+contacts[3])/2
    const left=(contacts[0]+contacts[1])/2,right=(contacts[2]+contacts[3])/2
    const blend=-Math.expm1(-step/.12)
    b.pitch+=(Math.atan2(front-rear,c.wheelbase)-b.pitch)*blend
    b.lean+=(Math.atan2(right-left,TRACK_WIDTH)-b.lean)*blend
    b.slopeDegrees=Math.hypot(b.pitch,b.lean)*180/Math.PI
    b.collision=result.collision??b.collision;b.boundary||=result.boundary
    if(result.collision||result.boundary)b.driveSpeed=0
    b.animation='idle'
  }
}
