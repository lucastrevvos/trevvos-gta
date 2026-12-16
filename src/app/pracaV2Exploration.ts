// Composition root: reuse the tested Lab capabilities without importing
// another feature from within the V2 renderer or changing the old sessions.
import { blocked, colliderBounds, type Collider } from '../features/graphics-lab/physics'
import { createPlayer, surfaceGradient, PLAYER_CONFIG } from '../features/graphics-lab/player'
import { StaticSpatialIndex } from '../features/graphics-lab/spatialIndex'
import { loadLabAvatar, loadOriginalAvatar, LAB_AVATAR } from '../features/graphics-lab/assets'
import { createCharacterVisual, type CharacterVisual } from '../features/graphics-lab/characterVisual'
import { attachLabInput, type Orbit } from '../features/graphics-lab/input'
import { createThirdPersonCamera } from '../features/graphics-lab/camera'
import { createGameLoop } from '../features/graphics-lab/gameLoop'
import { disposeCharacter } from '../shared/avatarAsset'
import { dem } from '../features/praca-v2/terrainModel'
import { urbanWalkAltitude } from '../features/praca-v2/sidewalks'
import { signalPlacements,SIGNAL_RADIUS,updateSignalVisual } from '../features/praca-v2/streetFurniture'
import survey from '../features/praca-v2/survey.json'
import { createMobility } from '../features/graphics-lab/mobility'
import { createBicycleVisual } from '../features/graphics-lab/bicycleVisual'
import { BICYCLE_CONFIG } from '../features/graphics-lab/bicycle'
import {createTransportFleet,type VehicleKind} from '../features/praca-v2/transportFleet'
import {CAR_CONFIG} from '../features/praca-v2/carRoad'
import {createTrafficSession} from '../features/praca-v2/trafficSession'
import {createCarVisual} from '../features/praca-v2/carVisual'
import {createScooterVisual} from '../features/praca-v2/scooterVisual'
import {createV2PedestrianSession} from '../features/praca-v2/pedestrianSimulation'
import {SCOOTER_CONFIG} from '../features/praca-v2/transportFleet'
import {Group,Mesh,TorusGeometry,MeshBasicMaterial} from 'three'
import {buildMissions,createMissionSession} from '../features/praca-v2/missions'
import type { MountExplorer } from '../features/praca-v2/explorationContract'

export const ground=(x:number,z:number)=>{
  const h=urbanWalkAltitude(x,z)
  return h===null?NaN:h-dem.originAltitude
}
export const explorationBounds={minX:dem.bounds[0]+1,minZ:dem.bounds[1]+1,maxX:dem.bounds[2]-1,maxZ:dem.bounds[3]-1}

export function explorationColliders():Collider[]{
  const colliders:Collider[]=[]
  for(const r of survey.records){
    // All building polygons, including unrendered partial footprints, guard
    // the mapped space. No physical obstacles inferred from facade decoration.
    if(r.type==='Polygon'&&['building','equipment','monument'].includes(r.category)){
      const c:Collider={id:r.id,type:'polygon',rings:r.paths.map(ring=>ring.slice(0,-1).map(([x,z])=>({x,z})))}
      c.bounds=colliderBounds(c)
      colliders.push(c)
    }else if(r.type==='Point'&&r.category==='tree'){
      // Figueira roots are estimated to reach 4.7 m in the current model.
      // Reserve their envelope; other trunks have <=0.32 m base extent.
      colliders.push({id:r.id,type:'circle',center:{x:r.anchor[0],z:r.anchor[1]},radius:r.id==='node/5711754286'?4.85:.32})
    }else if(r.type==='Point'&&r.category==='monument'){
      const [x,z]=r.anchor,half=r.tags.memorial==='statue'?.875:.44
      const c:Collider={id:r.id,type:'polygon',rings:[[ {x:x-half,z:z-half},{x:x+half,z:z-half},{x:x+half,z:z+half},{x:x-half,z:z+half} ]]}
      c.bounds=colliderBounds(c);colliders.push(c)
    }
  }
  for(const p of signalPlacements())colliders.push({id:p.id,type:'circle',center:{x:p.x,z:p.z},radius:SIGNAL_RADIUS})
  return colliders
}

export function createExplorationWorld(){
  const colliders=explorationColliders()
  const source=new StaticSpatialIndex(colliders,colliderBounds,16)
  // The first candidate is a mapped footway junction (way/673892325/326).
  // Check the body, terrain support and a short northbound approach.
  const candidates=[{x:6.7824,z:23.7805},{x:15.8157,z:21.4756},{x:26.3596,z:2.3049}]
  const spawn=candidates.find(p=>Array.from({length:13},(_,i)=>({x:p.x,z:p.z-i*.5})).every(q=>
    q.x>explorationBounds.minX&&q.x<explorationBounds.maxX&&q.z>explorationBounds.minZ&&q.z<explorationBounds.maxZ&&Number.isFinite(ground(q.x,q.z))&&!colliders.some(c=>blocked(q,c))))
  if(!spawn)throw Error('No supported clear V2 spawn')
  const player=createPlayer(ground)
  Object.assign(player,spawn,{y:ground(spawn.x,spawn.z)+PLAYER_CONFIG.groundClearance})
  return {player,colliders,source,bounds:explorationBounds,ground}
}

export function createV2Mobility(world:ReturnType<typeof createExplorationWorld>){
  const {player,source,bounds,colliders}=world
  const mobilityWorld={playable:bounds,collisionSource:source,bicycleCollisionSource:source,surface:ground,slope:(x:number,z:number)=>surfaceGradient(ground,x,z)}
  const candidates=[1.85,2.1,2.3].flatMap(d=>[0,Math.PI,Math.PI/4,3*Math.PI/4].map(a=>({x:player.x+d*Math.cos(a),z:player.z+d*Math.sin(a)})))
  const point=candidates.find(p=>p.x>BICYCLE_CONFIG.radius+bounds.minX&&p.x<bounds.maxX-BICYCLE_CONFIG.radius&&p.z>bounds.minZ+BICYCLE_CONFIG.radius&&p.z<bounds.maxZ-BICYCLE_CONFIG.radius&&Number.isFinite(ground(p.x,p.z))&&!colliders.some(c=>blocked(p,c,BICYCLE_CONFIG.radius))&&Math.abs(ground(p.x,p.z)-ground(player.x,player.z))<.18&&Array.from({length:9},(_,i)=>({x:player.x+(p.x-player.x)*i/8,z:player.z+(p.z-player.z)*i/8})).every(q=>!colliders.some(c=>blocked(q,c))&&Math.abs(ground(q.x,q.z)-ground(player.x,player.z))<.2))
  if(!point)throw Error('No supported V2 bicycle spawn')
  return {mobility:createMobility(point,ground),mobilityWorld}
}

export const mountPracaV2Explorer:MountExplorer=({scene,camera,renderer,obstacles,render,status,snapshot})=>{
  const world=createExplorationWorld(),{player}=world
  const {mobility,mobilityWorld}=createV2Mobility(world)
  let store:Storage|undefined
  try{store=window.localStorage}catch{/* private or blocked storage */}
  const missions=createMissionSession(buildMissions({bounds:world.bounds,ground,collisions:world.source}),store)
  const missionMarker=new Mesh(new TorusGeometry(2.5,.085,8,48),new MeshBasicMaterial({color:'#f0b72e'}))
  missionMarker.rotation.x=-Math.PI/2;missionMarker.visible=false;scene.add(missionMarker)
  const syncMission=()=>{const target=missions.target();missionMarker.visible=!!target;if(target)missionMarker.position.set(target.x,ground(target.x,target.z)+.15,target.z)}
  const params=new URLSearchParams(window.location.search)
  const traffic=createTrafficSession({bounds:world.bounds,ground,collisions:world.source},params.get('traffic')!=='off',params.get('quality')==='low'?'low':'balanced')
  scene.add(traffic.root)
  const signalGroup=scene.getObjectByName('V2.14 / semáforos cadastrados')
  const syncSignals=()=>{if(signalGroup instanceof Group)updateSignalVisual(signalGroup,traffic.signals())}
  syncSignals()
  const dynamicSource={query:(box:Parameters<typeof world.source.query>[0])=>[...world.source.query(box),...traffic.colliders()]}
  const fleet=createTransportFleet(mobility,player,{...mobilityWorld,collisionSource:dynamicSource,bicycleCollisionSource:dynamicSource})
  const bikeVisual=createBicycleVisual(),scooterVisual=createScooterVisual()
  const carVisual=fleet.vehicles.car?createCarVisual():undefined
  if(carVisual&&fleet.vehicles.car){carVisual.update(fleet.vehicles.car.bicycle,ground);scene.add(carVisual.model)}
  scooterVisual.update(fleet.vehicles.scooter.bicycle,false);scene.add(scooterVisual.model)
  bikeVisual.update(mobility.bicycle,false);scene.add(bikeVisual.model)
  const canvas=renderer.domElement,abort=new AbortController()
  const orbit:Orbit={yaw:0,pitch:.32,distance:5.5}
  let disposed=false,playing=true,failed=false
  let visual:CharacterVisual|undefined
  let input:ReturnType<typeof attachLabInput>|undefined
  let loop:ReturnType<typeof createGameLoop>|undefined
  let physicsMs=0
  let pedestrians:ReturnType<typeof createV2PedestrianSession>|undefined
  let pedestrianEnabled=new URLSearchParams(window.location.search).get('pedestrians')!=='off',pedestrianDensity=1,pedestrianProfile:'low'|'balanced'=new URLSearchParams(window.location.search).get('quality')==='low'?'low':'balanced'
  let pedestrianUnavailable=false,pedestrianLoading=false
  const follow=createThirdPersonCamera(camera,obstacles,ground)
  canvas.tabIndex=0
  const publish=(fps=0,cpuRenderMs=0)=>{
    if(disposed||!visual)return
    const a=visual.snapshot()
    snapshot({x:player.x,y:player.y,z:player.z,heading:player.heading,speed:player.speed,distance:player.distance,animation:player.animation,grounded:player.grounded,collision:player.collision,boundary:player.boundary,groundBlock:player.groundBlock,avatar:a.kind,fallback:a.fallback,fps,physicsMs,cpuRenderMs,transport:fleet.snapshot(),mission:missions.snapshot(player),traffic:traffic.snapshot(),signals:traffic.signals(),pedestrians:pedestrians?.snapshot(),pedestriansUnavailable:pedestrianUnavailable})
  }
  const updateVisual=(delta:number)=>{
    const mode=fleet.mode()
    bikeVisual.update(mobility.bicycle,mode==='bicycle')
    scooterVisual.update(fleet.vehicles.scooter.bicycle,mode==='scooter')
    if(carVisual&&fleet.vehicles.car)carVisual.update(fleet.vehicles.car.bicycle,ground)
    if(visual)visual.model.visible=mode!=='car'
    const vehicle=mode==='foot'||mode==='car'?null:fleet.vehicles[mode].bicycle
    visual?.update(vehicle?{...player,cycling:{standing:mode==='scooter',phase:vehicle.pedalPhase,steer:vehicle.steer,lean:vehicle.lean,pitch:vehicle.pitch}}:player,delta)
  }
  const interact=(kind?:VehicleKind)=>{if(!disposed&&!failed&&playing&&visual){const before=fleet.mode();fleet.interact(kind);if(before!=='car'&&fleet.mode()==='car'){orbit.distance=9;orbit.pitch=.45;orbit.yaw=-player.heading}else if(before==='car'&&fleet.mode()!=='car'){orbit.distance=5.5;orbit.pitch=.32}updateVisual(0);publish();render()}}
  function stop(){
    loop?.dispose();loop=undefined
    input?.dispose();input=undefined
    fleet.pause()
    if(visual){updateVisual(0);publish()}
  }
  function fail(){
    if(disposed||failed)return
    failed=true
    stop()
    status('error')
  }
  function start(){
    if(disposed||failed||!visual||loop||!playing)return
    input=attachLabInput(canvas,orbit,()=>fleet.pause(),interact)
    follow(player,orbit,0)
    render()
    loop=createGameLoop(delta=>{
      if(!input||!visual)return
      // Bound the simulation after a slow render. Focus/visibility still pause
      // the loop; never replay an unbounded backlog or teleport the player.
      delta=Math.min(delta,.2)
      const before=performance.now()
      const beforeMode=fleet.mode()
      fleet.update(input.read(),orbit.yaw,delta)
      if(beforeMode==='car'&&fleet.mode()!=='car'){orbit.distance=5.5;orbit.pitch=.32}
      physicsMs=performance.now()-before
      updateVisual(delta)
      follow(player,orbit,delta)
      const mode=fleet.mode()
      missions.update(player,mode,delta);syncMission()
      const parkedVehicles=[...(mode!=='bicycle'?[{...fleet.vehicles.bicycle.bicycle,radius:BICYCLE_CONFIG.radius}]:[]),...(mode!=='scooter'?[{...fleet.vehicles.scooter.bicycle,radius:SCOOTER_CONFIG.radius}]:[]),...(mode!=='car'&&fleet.vehicles.car?[{...fleet.vehicles.car.bicycle,radius:CAR_CONFIG.radius}]:[])]
      traffic.update(player,[{id:'player',x:player.x,z:player.z,radius:mode==='car'?CAR_CONFIG.radius:mode==='bicycle'?BICYCLE_CONFIG.radius:mode==='scooter'?SCOOTER_CONFIG.radius:.32},...parkedVehicles.map((v,i)=>({...v,id:'parked/'+i})),...(pedestrians?.obstacles()??[])],camera,delta)
      syncSignals()
      pedestrians?.update({player,bicycle:fleet.vehicles.bicycle.bicycle,riding:mode!=='foot',parkedVehicles:[...parkedVehicles,...traffic.obstacles()],daylight:1,rain:0,profile:pedestrianProfile},camera,delta)
    },render,m=>publish(m.fps,m.cpuRenderMs),fail)
  }
  async function load(){
    try{
      const avatar=await loadLabAvatar(abort.signal,renderer)
      if(disposed||failed){disposeCharacter(avatar);return}
      try{visual=createCharacterVisual(avatar,LAB_AVATAR.heightMeters)}
      catch(error){disposeCharacter(avatar);throw error}
      visual.update(player,0)
      scene.add(visual.model)
      scene.updateMatrixWorld(true)
      status('ready')
      publish()
      if(playing)start()
      else render()
      if(pedestrianEnabled)void loadPedestrians()
    }catch{if(!abort.signal.aborted)fail()}
  }
  async function loadPedestrians(){
    if(disposed||failed||pedestrians||pedestrianLoading||!pedestrianEnabled)return
    pedestrianLoading=true
    try{
      const template=await loadOriginalAvatar(abort.signal)
      if(disposed||failed){disposeCharacter(template);return}
      try{pedestrians=createV2PedestrianSession(template,{bounds:world.bounds,ground,collisions:world.source})}
      catch(error){disposeCharacter(template);throw error}
      pedestrianUnavailable=false
      pedestrians.configure(pedestrianEnabled,pedestrianDensity)
      scene.add(pedestrians.root)
      publish();render()
    }catch{if(!abort.signal.aborted){pedestrianUnavailable=true;publish()}}
    finally{pedestrianLoading=false}
  }
  // An async boundary prevents a StrictMode cleanup or stale load from
  // rearming a session after a context loss or route change.
  queueMicrotask(()=>{if(!disposed)void load()})
  return {
    startMission(id){if(!disposed&&!failed&&playing&&visual){missions.start(id);syncMission();publish();render();canvas.focus({preventScroll:true})}},
    cancelMission(){missions.cancel();syncMission();publish();render()},
    configurePedestrians(enabled,density){pedestrianEnabled=enabled;pedestrianDensity=density;pedestrians?.configure(enabled,density);if(enabled&&visual&&!pedestrians)void loadPedestrians();publish()},
    configureTraffic(enabled,density){traffic.configure(enabled,density);publish();render()},
    pedestrianQuality(value){pedestrianProfile=value;traffic.quality(value)},
    interact:(kind?:VehicleKind)=>{interact(kind);canvas.focus({preventScroll:true})},
    position:()=>({x:player.x,y:player.y,z:player.z}),
    focus:()=>{if(!disposed&&!failed&&playing)canvas.focus({preventScroll:true})},
    setPlaying(enabled){
      if(disposed||failed||playing===enabled)return
      playing=enabled
      if(enabled){start();canvas.focus({preventScroll:true})}
      else {stop();render()}
    },
    dispose(){
      if(disposed)return
      disposed=true
      abort.abort()
      stop()
      if(visual){visual.dispose();disposeCharacter(visual.model);visual=undefined}
      disposeCharacter(bikeVisual.model)
      disposeCharacter(scooterVisual.model)
      if(carVisual)disposeCharacter(carVisual.model)
      disposeCharacter(missionMarker)
      traffic.dispose()
      pedestrians?.dispose();pedestrians=undefined
    }
  }
}
