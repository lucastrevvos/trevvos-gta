import {bridgeAt,bridgeLength,bridgeProjection,BRIDGE_WIDTH} from './bridgeModel'
import type {MobilityWorld} from '../graphics-lab/bicycle'
import type {Point} from '../graphics-lab/geography'
import {CAR_CONFIG} from '../praca-v2/carRoad'

// Approximate DEM landing heights from audited acquisition 129, NOT surveyed deck heights.
// Local vertical datum is 13.496 m. Smooth grade between the two endpoints.
const island=19.576773030279863-13.496,mainland=19.08426300111416-13.496
const blend=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
export function connectedDeckHeight(s:number){
  const t=Math.max(0,Math.min(1,s/bridgeLength))
  return island+(mainland-island)*t+12*Math.sin(Math.PI*t)
}
const radius=CAR_CONFIG.radius
const start=bridgeAt(0),end=bridgeAt(bridgeLength)
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const inDeck=(p:Point)=>{const q=bridgeProjection(p);return q.interior&&q.distance<=BRIDGE_WIDTH/2-radius+.00001}
const atPortal=(p:Point)=>Math.min(distance(p,start),distance(p,end))<=6
export function createBridgePassage(base:MobilityWorld,ready:(x:number,z:number)=>boolean){
  function surfaceFor(center:Point,x:number,z:number){
    const q=bridgeProjection({x,z})
    if(!(inDeck(center)||atPortal(center))||!q.interior||q.distance>BRIDGE_WIDTH/2)return base.surface(x,z)
    // A missing/uncommitted tile is never supplied by the permanent deck mesh.
    if(!ready(x,z))return NaN
    const w=blend(Math.min(q.along,bridgeLength-q.along)/12)
    const deck=connectedDeckHeight(q.along)
    if(w>=1)return deck
    const ground=base.surface(x,z)
    return Number.isFinite(ground)?ground+(deck-ground)*w:NaN
  }
  function canDrive(from:Point,next:Point){
    const a=inDeck(from),b=inDeck(next),q=bridgeProjection(next)
    if(a&&!b)return !q.interior&&atPortal(next)&&Number.isFinite(base.surface(next.x,next.z))
    if(!a&&b)return atPortal(from)&&atPortal(next)&&Number.isFinite(base.surface(from.x,from.z))
    return true
  }
  function worldFor(center:Point,w:MobilityWorld):MobilityWorld{
    const surface=(x:number,z:number)=>surfaceFor(center,x,z)
    return {...w,surface,slope:(x,z)=>({x:(surface(x+.1,z)-surface(x-.1,z))/.2,z:(surface(x,z+.1)-surface(x,z-.1))/.2}),
      collisionSource:{query:box=>{
        const candidates=w.collisionSource.query(box)
        // Override the water polygon exclusively for a vehicle already in the
        // guarded elevated corridor. Never discard streaming/physical colliders.
        // The per-substep portal/side check and four contact samples constrain exit.
        return inDeck(center)?candidates.filter(c=>!c.id.startsWith('coast/blocked/')):candidates
      }}}
  }
  return {surfaceFor,canDrive,worldFor,onDeck:inDeck}
}
