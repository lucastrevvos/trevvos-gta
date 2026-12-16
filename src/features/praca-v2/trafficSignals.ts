import type {TrafficAgent,TrafficRoute} from './traffic'
import {mappedSignalAnchors} from './streetFurniture'
import type {Point} from '../graphics-lab/geography'

export type SignalPhase='green'|'yellow'|'red'
export type SignalAnchor=Point&{id:string}
export type SignalStop={id:string;at:number;stop:number}
export type SignalState=SignalAnchor&{phase:SignalPhase;remaining:number;controlled:boolean}
export const SIGNAL_CYCLE=24
export const signalAnchors:SignalAnchor[]=mappedSignalAnchors().map(s=>({id:s.id,x:s.anchor[0],z:s.anchor[1]}))
export function signalPhase(seconds:number,offset=0){
  const t=((seconds+offset)%SIGNAL_CYCLE+SIGNAL_CYCLE)%SIGNAL_CYCLE
  const phase:SignalPhase=t<10?'green':t<13?'yellow':'red'
  return {phase,remaining:(phase==='green'?10:phase==='yellow'?13:24)-t}
}
// Bind surveyed nodes to the actual validated corridor, not to the estimated pole.
// Stop the centre 3 m before the node. Ignore approaches too short to stop.
export function routeSignalStops(route:TrafficRoute,anchors:SignalAnchor[]=signalAnchors):SignalStop[]{
  return anchors.flatMap(a=>{
    let best=Infinity,along=0
    for(let i=1;i<route.points.length;i++){
      const p=route.points[i-1],q=route.points[i],dx=q.x-p.x,dz=q.z-p.z,l=dx*dx+dz*dz
      if(!l)continue
      const t=Math.max(0,Math.min(1,((a.x-p.x)*dx+(a.z-p.z)*dz)/l))
      const d=Math.hypot(a.x-p.x-dx*t,a.z-p.z-dz*t)
      if(d<best){best=d;along=route.distances[i-1]+Math.sqrt(l)*t}
    }
    return best<=.6&&along>=3.5&&along<=route.length+.001?[{id:a.id,at:along,stop:along-3}]:[]
  }).sort((a,b)=>a.stop-b.stop)
}
export function createSignalController(anchors:SignalAnchor[]=signalAnchors){
  let seconds=0
  const bindings=new Map<string,SignalStop[]>()
  const controlled=new Set<string>()
  const phase=(id:string)=>signalPhase(seconds,Math.max(0,anchors.findIndex(a=>a.id===id))*4)
  return {
    bind(routes:TrafficRoute[]){
      bindings.clear();controlled.clear()
      for(const route of routes){
        const stops=routeSignalStops(route,anchors)
        bindings.set(route.id,stops);stops.forEach(s=>controlled.add(s.id))
      }
    },
    tick(dt:number){if(Number.isFinite(dt)&&dt>0)seconds+=Math.min(.2,dt)},
    clearance(agent:TrafficAgent){
      let clear=Infinity
      for(const stop of bindings.get(agent.route.id)??[]){
        // A car already past the stop line clears the approach, even if
        // the phase changes. Yellow is treated as stop in this arcade model.
        if(agent.along<=stop.stop+.01&&phase(stop.id).phase!=='green')clear=Math.min(clear,Math.max(0,stop.stop-agent.along))
      }
      return clear
    },
    snapshot():SignalState[]{return anchors.map(a=>({...a,...phase(a.id),controlled:controlled.has(a.id)}))}
  }
}
