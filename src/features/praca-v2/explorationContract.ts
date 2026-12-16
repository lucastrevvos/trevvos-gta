import type {MissionSnapshot} from './missions'
import type { Object3D, PerspectiveCamera, Scene, WebGLRenderer } from 'three'

export type ExplorerStatus='loading'|'ready'|'error'
export interface ExplorerSnapshot{
  x:number; y:number; z:number; heading:number
  speed:number; distance:number
  animation:'idle'|'walk'|'run'
  grounded:boolean
  collision:string|null
  boundary:boolean
  groundBlock:'slope'|'step'|null
  avatar:'human'|'original'
  fallback:boolean
  fps:number
  transport?:{mode:'foot'|'bicycle'|'scooter'|'car';near:boolean;nearScooter?:boolean;nearCar?:boolean;carSurface?:'road'|'pavement'|'offroad';car?:{x:number;z:number};message:string;parked:{x:number;z:number};scooter?:{x:number;z:number}}
  mission?:MissionSnapshot
  signals?:{id:string;x:number;z:number;phase:'red'|'yellow'|'green';remaining:number;controlled:boolean}[]
  traffic?:{enabled:boolean;density:number;target:number;active:number;moving:number;routes:number;distance:number;vehicles:{id:string;x:number;z:number;heading:number}[]}
  pedestrians?:{enabled:boolean;density:number;active:number;walking:number;target:number;nodes:number;estimated:number;distance:number;rendered:number;cpuMs:number}
  pedestriansUnavailable?:boolean
  physicsMs:number
  cpuRenderMs:number
}
export interface ExplorerController{
  startMission?:(id:string)=>void
  cancelMission?:()=>void
  configureTraffic?:(enabled:boolean,density:number)=>void
  configurePedestrians?:(enabled:boolean,density:number)=>void
  pedestrianQuality?:(value:'low'|'balanced')=>void
  interact?:(kind?:'bicycle'|'scooter'|'car')=>void
  setPlaying:(enabled:boolean)=>void
  focus:()=>void
  position:()=>{x:number;y:number;z:number}
  dispose:()=>void
}
export type MountExplorer=(config:{
  scene:Scene;camera:PerspectiveCamera;renderer:WebGLRenderer
  obstacles:Object3D[]
  render:()=>void
  status:(s:ExplorerStatus)=>void
  snapshot:(s:ExplorerSnapshot)=>void
})=>ExplorerController
