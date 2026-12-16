import { useEffect, useRef, useState } from 'react'
import {
  AmbientLight, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute,
  GridHelper, Group, InstancedMesh, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial,
  PerspectiveCamera, Raycaster, Scene, SphereGeometry, Vector2, WebGLRenderer,
  type Object3D,
  ACESFilmicToneMapping, PCFSoftShadowMap, Fog, HemisphereLight,
  type Material
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { altitude, buildTerrain, dem, drapedSegments } from './terrainModel'
import { artAltitude, buildArtTerrain, createCathedralSteps } from './cathedralGrade'
import { urbanWalkAltitude } from './sidewalks'
import { createStreetFurniture,mappedSignalAnchors,signalPlacements } from './streetFurniture'
import survey from './survey.json'
import { createFirstArt, createFigueira, FIGUEIRA, type PavingStyle } from './firstArt'
import { createMonuments } from './monuments'
import { createEquipment } from './equipment'
import { createArchitecture, mappedBuildings, CATHEDRAL, PALACE } from './architecture'
import type { ExplorerController, ExplorerSnapshot, ExplorerStatus, MountExplorer } from './explorationContract'
import { EXPLORATION_QUALITY, prepareFoliageDetail, type ExplorationQuality } from './explorationQuality'
import {MissionPanel} from './MissionPanel'
import { ExplorerMap } from './ExplorerMap'
import {createFigueiraSupportStudy} from './figueiraSupportStudy'
import {applyPlazaLighting,lightingNames,lightingLabels,type LightingPreset} from './plazaLighting'
import {createLandscapePreview} from './landscapePreview'
import {LandscapeReviewPanel} from './LandscapeReviewPanel'
import type {InventoryObject} from './editorModel'
import {disposeCharacter} from '../../shared/avatarAsset'
import './survey.css'

const plaza=survey.records.find(r=>r.id===survey.plazaId)!
const inspect=survey.records.filter(r=>['equipment','monument','tree','garden'].includes(r.category)||mappedBuildings().some(b=>b.id===r.id))
type Controls={startMission:(id:string)=>void;cancelMission:()=>void;traffic:(enabled:boolean,density:number)=>void;lighting:(preset:LightingPreset)=>void;paving:(style:PavingStyle)=>void;figueira:(detail:boolean,support:boolean)=>void;landscape:(objects:InventoryObject[])=>void;reset:(top:boolean)=>void;overlay:(visible:boolean)=>void;vegetation:(visible:boolean)=>void;monuments:(visible:boolean)=>void;equipment:(visible:boolean)=>void;architecture:(visible:boolean)=>void;roads:(visible:boolean)=>void;sidewalks:(visible:boolean)=>void;furniture:(visible:boolean)=>void;facades:(visible:boolean)=>void;focus:(id:string)=>void;playing:(enabled:boolean)=>void;focusPlayer:()=>void;interact:(kind?:'bicycle'|'scooter'|'car')=>void;pedestrians:(enabled:boolean,density:number)=>void;quality:(value:ExplorationQuality)=>void;locate:(x:number,z:number)=>void}
type Point={x:number;z:number;h:number}
const initialQuality=():ExplorationQuality=>new URLSearchParams(window.location.search).get('quality')==='low'?'low':'balanced'
export function TerrainV2({art=false,mountExplorer}:{art?:boolean;mountExplorer?:MountExplorer}){
  const host=useRef<HTMLDivElement>(null),controls=useRef<Controls|null>(null)
  const [error,setError]=useState('')
  const [point,setPoint]=useState<Point|null>(null)
  const [overlay,setOverlay]=useState(!art)
  const [vegetation,setVegetation]=useState(true)
  const [lighting,setLighting]=useState<LightingPreset>('day')
  const [pavingStyle,setPavingStyle]=useState<PavingStyle>('detailed')
  const [figueiraDetail,setFigueiraDetail]=useState(true)
  const [figueiraSupport,setFigueiraSupport]=useState(false)
  const [monuments,setMonuments]=useState(true)
  const [equipment,setEquipment]=useState(true)
  const [architecture,setArchitecture]=useState(true)
  const [roads,setRoads]=useState(true)
  const [sidewalks,setSidewalks]=useState(true)
  const [furniture,setFurniture]=useState(true)
  const [facades,setFacades]=useState(true)
  const [selected,setSelected]=useState('')
  const [playing,setPlaying]=useState(true)
  const [explorerStatus,setExplorerStatus]=useState<ExplorerStatus>('loading')
  const [snapshot,setSnapshot]=useState<ExplorerSnapshot|null>(null)
  const [pedestrianEnabled,setPedestrianEnabled]=useState(()=>new URLSearchParams(window.location.search).get('pedestrians')!=='off')
  const [pedestrianDensity,setPedestrianDensity]=useState(1)
  const [trafficEnabled,setTrafficEnabled]=useState(()=>new URLSearchParams(window.location.search).get('traffic')!=='off')
  const [trafficDensity,setTrafficDensity]=useState(1)
  const [quality,setQuality]=useState<ExplorationQuality>(initialQuality)
  const [automaticLow,setAutomaticLow]=useState(false)
  useEffect(()=>{
    const element=host.current
    if(!element)return
    let active=true
    let followPlayer=Boolean(mountExplorer)
    let explorer:ExplorerController|undefined
    let currentQuality=initialQuality(),manualQuality=new URLSearchParams(window.location.search).has('quality'),slowReports=0
    let renderer:WebGLRenderer|undefined
    try{
      renderer=new WebGLRenderer({antialias:!mountExplorer,alpha:false})
    }catch{
      queueMicrotask(()=>{if(active)setError('WebGL indisponível neste navegador. A tabela de cotas continua acessível.')})
      return ()=>{active=false}
    }
    const gl=renderer
    const scene=new Scene()
    scene.background=new Color(art?'#b5d5e6':'#e5e8df')
    if(art){scene.fog=new Fog('#c3d7d9',100,340);gl.toneMapping=ACESFilmicToneMapping;gl.toneMappingExposure=1.15;gl.shadowMap.enabled=true;gl.shadowMap.type=PCFSoftShadowMap}
    const camera=new PerspectiveCamera(45,1,0.5,1200)
    const orbit=new OrbitControls(camera,gl.domElement)
    orbit.enableDamping=false
    orbit.enabled=!followPlayer
    orbit.minDistance=art?2.5:12
    orbit.maxDistance=480
    orbit.maxPolarAngle=art?Math.PI/2+.1:Math.PI/2-0.04
    orbit.target.set(0,0,-30)
    const sceneAltitude=art?urbanWalkAltitude:altitude
    const ground=new Mesh(art?buildArtTerrain():buildTerrain(),new MeshStandardMaterial({vertexColors:true,roughness:1}))
    if(art){ground.material.vertexColors=false;ground.material.color.set('#a69f87');ground.receiveShadow=true}
    scene.add(ground)
    const hemisphere=art?new HemisphereLight('#d5e8fb','#9a8466',2.0):null
    if(hemisphere)scene.add(hemisphere)
    else scene.add(new AmbientLight('#ffffff',1.1))
    const sun=new DirectionalLight('#fff0d0',art?3.0:2.0)
    sun.position.set(-90,140,-60)
    scene.add(sun)
    const artwork=art?createFirstArt():null
    const monumentGroup=art?createMonuments():null
    if(monumentGroup)scene.add(monumentGroup)
    const equipmentGroup=art?createEquipment():null
    if(equipmentGroup)scene.add(equipmentGroup)
    const architectureGroup=art?createArchitecture():null
    if(architectureGroup)scene.add(architectureGroup)
    let baselineArchitecture:Group|null=null,showArchitecture=true,showFacades=true
    const updateArchitecture=()=>{
      if(architectureGroup)architectureGroup.visible=showArchitecture&&showFacades
      if(!showFacades&&architectureGroup&&!baselineArchitecture){baselineArchitecture=createArchitecture(false);scene.add(baselineArchitecture)}
      if(baselineArchitecture)baselineArchitecture.visible=showArchitecture&&!showFacades
    }
    const furnitureGroup=art?createStreetFurniture():null
    if(furnitureGroup)scene.add(furnitureGroup)
    const cathedralSteps=art?createCathedralSteps():null
    if(cathedralSteps)scene.add(cathedralSteps)
    if(artwork){
      scene.add(artwork.group)
      sun.target.position.set(FIGUEIRA.x,0,FIGUEIRA.z)
      scene.add(sun.target)
      sun.castShadow=true
      sun.shadow.mapSize.set(mountExplorer?1024:2048,mountExplorer?1024:2048)
      const sc=sun.shadow.camera;sc.left=-35;sc.right=35;sc.top=35;sc.bottom=-35;sc.near=10;sc.far=270;sc.updateProjectionMatrix()
      sun.shadow.normalBias=.035;sun.shadow.bias=-.00015
      if(hemisphere)applyPlazaLighting(scene,sun,hemisphere,gl,'day')
    }
    const outlines=new Group()
    const line=(paths:number[][][],color:string,offset:number)=>{
      const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(drapedSegments(paths,offset).map((v,i,vertices)=>art&&i%3===1?(artAltitude(vertices[i-1],vertices[i+1])??dem.originAltitude)-dem.originAltitude+offset:v),3))
      const l=new LineSegments(g,new LineBasicMaterial({color}))
      outlines.add(l)
    }
    line(survey.records.filter(r=>r.category==='path').flatMap(r=>r.paths),'#74827c',0.22)
    line(plaza.paths,'#264d40',0.48)
    line(inspect.filter(r=>r.type==='Polygon').flatMap(r=>r.paths),'#a47538',0.34)
    const anchorGeometry=new SphereGeometry(0.65,12,8)
    const anchorMaterial=new MeshStandardMaterial({color:'#ac7135'})
    for(const r of inspect){
      const [x,z]=r.anchor,h=sceneAltitude(x,z)
      if(h===null)continue
      const mark=new Mesh(anchorGeometry,anchorMaterial)
      mark.position.set(x,h-dem.originAltitude+0.85,z)
      outlines.add(mark)
    }
    outlines.visible=!art
    scene.add(outlines)
    const grid=new GridHelper(20,4,'#42554a','#819086')
    const [gx,gz]=[-95,80],gh=altitude(gx,gz)
    if(gh!==null){grid.position.set(gx,gh-dem.originAltitude+0.3,gz);grid.visible=!art;scene.add(grid)}
    const pin=new Mesh(new SphereGeometry(0.85,16,12),new MeshStandardMaterial({color:'#246b9c'}))
    pin.visible=false
    scene.add(pin)
    const render=()=>{if(active)gl.render(scene,camera)}
    const figueira=artwork?.group.getObjectByName(FIGUEIRA.id) as Group|undefined
    let figueiraBaseline:Group|undefined,supportStudy:Group|undefined
    const setFigueira=(detail:boolean,support:boolean)=>{
      if(!figueira||mountExplorer)return
      if(!detail&&!figueiraBaseline){figueiraBaseline=createFigueira(false);scene.add(figueiraBaseline)}
      figueira.visible=detail
      if(figueiraBaseline)figueiraBaseline.visible=!detail
      if(support&&!supportStudy){supportStudy=createFigueiraSupportStudy(figueira);scene.add(supportStudy)}
      if(supportStudy)supportStudy.visible=support
      render()
    }
    let landscape:Group|null=null
    const setLandscape=(objects:InventoryObject[])=>{
      if(!active||!art||mountExplorer)return
      if(landscape)disposeCharacter(landscape)
      landscape=objects.length?createLandscapePreview(objects):null
      if(landscape)scene.add(landscape)
      render()
    }
    const setFoliage=mountExplorer&&artwork?prepareFoliageDetail(artwork.group):null
    const applyQuality=(value:ExplorationQuality)=>{
      explorer?.pedestrianQuality?.(value)
      if(!mountExplorer)return
      currentQuality=value
      const settings=EXPLORATION_QUALITY[value]
      gl.setPixelRatio(Math.min(window.devicePixelRatio||1,settings.pixelRatio))
      gl.shadowMap.enabled=settings.shadows
      setFoliage?.(value)
      render()
    }
    const locate=(x:number,z:number)=>{
      const h=altitude(x,z),visualH=sceneAltitude(x,z)
      if(h===null||visualH===null)return
      setPoint({x,z,h})
      pin.position.set(x,visualH-dem.originAltitude+0.9,z)
      pin.visible=true
      render()
    }
    const reset=(top:boolean)=>{
      if(art&&!top){
        const h=(altitude(FIGUEIRA.x,FIGUEIRA.z)??dem.originAltitude)-dem.originAltitude
        const x=FIGUEIRA.x+9,z=FIGUEIRA.z+16
        const eye=(altitude(x,z)??dem.originAltitude)-dem.originAltitude+2.1
        orbit.target.set(FIGUEIRA.x,h+4.5,FIGUEIRA.z)
        camera.position.set(x,eye,z)
      }else{orbit.target.set(0,0,-28);camera.position.set(top?0.01:155,top?345:155,top?-27.99:180)}
      orbit.update()
      render()
    }
    const focus=(id:string)=>{
      const r=inspect.find(r=>r.id===id&&['monument','equipment','building'].includes(r.category))
      if(!r)return
      const [x,z]=r.anchor,h=sceneAltitude(x,z)
      if(h===null)return
      const y=h-dem.originAltitude
      if(r.id===CATHEDRAL||r.id===PALACE){
        const landmark=architectureGroup?.getObjectByName(r.id)
        const base=landmark?.position.y??y
        const dx=plaza.anchor[0]-x,dz=plaza.anchor[1]-z,len=Math.hypot(dx,dz)
        const distance=r.id===CATHEDRAL?60:49
        const ex=x+dx/len*distance,ez=z+dz/len*distance
        const eye=sceneAltitude(ex,ez)
        orbit.target.set(x,base+(r.id===CATHEDRAL?11:5),z)
        camera.position.set(ex,Math.max(base+5,(eye??h)-dem.originAltitude+3.5),ez)
        orbit.update()
        render()
        return
      }
      const building=architectureGroup?.getObjectByName(r.id)
      const front=building?.userData.frontEdge
      if(building&&typeof front==='number'&&front>=0){
        const ring=r.paths[0].slice(0,-1),a=ring[front],b=ring[(front+1)%ring.length]
        const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
        const sign=Math.sign(ring.reduce((s,p,i)=>{const q=ring[(i+1)%ring.length];return s+p[0]*q[1]-p[1]*q[0]},0))
        const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,base=building.position.y
        const distance=Math.max(7,Math.min(14,len*.85)),ex=mx+dz/len*sign*distance,ez=mz-dx/len*sign*distance
        const eye=sceneAltitude(ex,ez)
        orbit.target.set(mx,base+2,mz)
        camera.position.set(ex,Math.max(base+2.5,(eye??h)-dem.originAltitude+1.7),ez)
        orbit.update();render();return
      }
      const distance=r.category==='equipment'?14:r.type==='Polygon'?7:r.tags.memorial==='statue'?7:3.6
      orbit.target.set(x,y+(r.type==='Polygon'?2.0:r.tags.memorial==='statue'?2.7:1.4),z)
      const ex=x+distance*.60,ez=z+distance*.80
      const eye=sceneAltitude(ex,ez)
      camera.position.set(ex,Math.max(y+2,(eye??h)-dem.originAltitude+1.7),ez)
      orbit.update()
      render()
    }
    const setPlay=(enabled:boolean)=>{
      if(!explorer)return
      followPlayer=enabled
      orbit.enabled=!enabled
      explorer.setPlaying(enabled)
      if(!enabled){const p=explorer.position();orbit.target.set(p.x,p.y+1.15,p.z);orbit.update();render()}
    }
    controls.current={startMission(id){explorer?.startMission?.(id)},cancelMission(){explorer?.cancelMission?.()},traffic(enabled,density){explorer?.configureTraffic?.(enabled,density)},lighting(preset){if(hemisphere){applyPlazaLighting(scene,sun,hemisphere,gl,preset);render()}},paving(style){if(!mountExplorer){artwork?.setPavingStyle(style);render()}},figueira:setFigueira,landscape:setLandscape,reset,playing:setPlay,focusPlayer(){explorer?.focus()},interact(kind){explorer?.interact?.(kind)},pedestrians(enabled,density){explorer?.configurePedestrians?.(enabled,density)},quality(value){manualQuality=true;slowReports=0;applyQuality(value)},overlay(visible){outlines.visible=visible;render()},vegetation(visible){if(artwork)artwork.vegetation.visible=visible;render()},monuments(visible){if(monumentGroup)monumentGroup.visible=visible;render()},equipment(visible){if(equipmentGroup)equipmentGroup.visible=visible;render()},architecture(visible){showArchitecture=visible;updateArchitecture();if(cathedralSteps)cathedralSteps.visible=visible;render()},facades(visible){showFacades=visible;updateArchitecture();render()},roads(visible){if(artwork)artwork.roads.visible=visible;render()},sidewalks(visible){if(artwork)artwork.sidewalks.visible=visible;render()},furniture(visible){if(furnitureGroup)furnitureGroup.visible=visible;render()},focus,locate}
    if(mountExplorer){
      const settings=EXPLORATION_QUALITY[currentQuality]
      gl.setPixelRatio(Math.min(window.devicePixelRatio||1,settings.pixelRatio))
      gl.shadowMap.enabled=settings.shadows
      setFoliage?.(currentQuality)
    }else gl.setPixelRatio(Math.min(window.devicePixelRatio||1,2))
    gl.domElement.setAttribute('aria-label','Terreno tridimensional da Praça XV')
    element.append(gl.domElement)
    const resize=()=>{
      const w=Math.max(1,element.clientWidth),h=Math.max(1,element.clientHeight)
      gl.setSize(w,h)
      camera.aspect=w/h
      camera.updateProjectionMatrix()
      render()
    }
    const observer=new ResizeObserver(resize)
    observer.observe(element)
    const ray=new Raycaster(),mouse=new Vector2()
    let down={x:0,y:0}
    const pointerDown=(e:PointerEvent)=>{down={x:e.clientX,y:e.clientY}}
    const pointerUp=(e:PointerEvent)=>{
      if(followPlayer||Math.hypot(e.clientX-down.x,e.clientY-down.y)>4||e.button!==0)return
      const rect=gl.domElement.getBoundingClientRect()
      mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1)
      ray.setFromCamera(mouse,camera)
      const hit=ray.intersectObject(ground)[0]
      if(hit)locate(hit.point.x,hit.point.z)
    }
    const lost=(e:Event)=>{e.preventDefault();active=false;explorer?.dispose();setError('Contexto WebGL perdido. Recarregue a página para voltar à inspeção.') }
    gl.domElement.addEventListener('pointerdown',pointerDown)
    gl.domElement.addEventListener('pointerup',pointerUp)
    gl.domElement.addEventListener('webglcontextlost',lost)
    orbit.addEventListener('change',render)
    reset(false)
    resize()
    if(mountExplorer){
      const obstacles:Object3D[]=[]
      for(const root of [architectureGroup,equipmentGroup,monumentGroup,furnitureGroup])root?.traverse(o=>{if(o instanceof Mesh)obstacles.push(o)})
      artwork?.group.getObjectByName(FIGUEIRA.id)?.traverse(o=>{if(o instanceof Mesh&&!(o instanceof InstancedMesh))obstacles.push(o)})
      for(const tree of artwork?.vegetation.children??[])if(tree instanceof Group)tree.traverse(o=>{if(o instanceof Mesh&&!(o instanceof InstancedMesh))obstacles.push(o)})
      try{
        explorer=mountExplorer({scene,camera,renderer:gl,obstacles,render,status:s=>{if(active)setExplorerStatus(s)},snapshot:s=>{
          if(!active)return
          setSnapshot(s)
          if(!manualQuality&&followPlayer&&currentQuality==='balanced'&&s.fps>0){
            slowReports=s.fps<5?slowReports+1:0
            if(slowReports>=3){
              setQuality('low');setAutomaticLow(true);applyQuality('low')
            }
          }
        }})
      }catch{
        queueMicrotask(()=>{if(active)setExplorerStatus('error')})
      }
    }
    return ()=>{
      explorer?.dispose()
      if(landscape)disposeCharacter(landscape)
      active=false
      controls.current=null
      observer.disconnect()
      orbit.removeEventListener('change',render)
      orbit.dispose()
      gl.domElement.removeEventListener('pointerdown',pointerDown)
      gl.domElement.removeEventListener('pointerup',pointerUp)
      gl.domElement.removeEventListener('webglcontextlost',lost)
      const geometries=new Set<BufferGeometry>(),materials=new Set<Material>()
      scene.traverse(o=>{
        if(o instanceof InstancedMesh)o.dispose()
        if(o instanceof Mesh||o instanceof LineSegments){
          geometries.add(o.geometry)
          for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)
        }
      })
      geometries.forEach(g=>g.dispose())
      materials.forEach(m=>m.dispose())
      artwork?.textures.forEach(t=>t.dispose())
      sun.shadow.dispose()
      gl.dispose()
      gl.forceContextLoss()
      gl.domElement.remove()
    }
  },[art,mountExplorer])
  return <section className={mountExplorer?"v2-survey v2-play":"v2-survey"} aria-label="Praça XV V2 terreno">
    <header className="v2-head"><div><p className="v2-kicker">TREVVOS / RECONSTRUÇÃO V2 · {art?'22':'02'}</p><h1>{mountExplorer?'Summer Floripa · exploração a pé':art?'Summer Floripa · primeiro estudo gráfico':'Terreno da Praça XV'}</h1><p>{art?'Catedral, Palácio e arquitetura do entorno · escala métrica':'Base de elevação · escala 1:1 · inspeção provisória'}</p></div><div><a href="/summer-floripa">Explorar a cidade ampliada</a> · <a href="/praca-xv-v2">Planta V2.01</a> · <a href="/praca-xv-v2/editor">Editor geográfico</a> · <a href={art?"/praca-xv-v2/terrain":"/praca-xv-v2/preview"}>{art?'Modo técnico':'Primeiros gráficos'}</a>{art&&<> · <a href={mountExplorer?'/praca-xv-v2/preview':'/praca-xv-v2/explore'}>{mountExplorer?'Voltar à inspeção':'Explorar com personagem'}</a></>}</div></header>
    {mountExplorer&&<details className="v2-play-notes"><summary>Sobre a reconstrução e limitações</summary><p>Geografia OSM, terreno aproximado e arte estilizada. Catedral e Palácio: ajuste local estimado de relevo; escada central da Catedral; interiores fechados. Mobiliário, canteiros internos e edifícios parciais ainda incompletos. Colisores estimados. Consulte a <a href="/praca-xv-v2/preview">inspeção gráfica</a> e a <a href="/praca-xv-v2">planta espacial</a> para detalhes.</p></details>}
    {!mountExplorer&&<div className="v2-notice">{art?<><strong>Primeira cena artística, não praça completa.</strong> Figueira em posição OSM; altura e DAP publicados, copa estimada. Caminhos com largura estimada e pedra autoral, sem reproduzir os mosaicos de Hassis. 13 árvores adicionais em pontos OSM (3 dentro, 10 no entorno), com porte e espécie não verificados. Os cinco jardins cadastrados ficam no entorno. Canteiros internos sem levantamento permanecem neutros. Seis monumentos em posições OSM; formas, alturas e orientações estilizadas, sem retratos certificados. Banca, floricultura e posto representados pelos footprints OSM, com exteriores aproximados e situação atual não vistoriada. Arquitetura: {mappedBuildings().length} edifícios dentro da grade, incluindo Catedral e Palácio; fachadas autorais estilizadas e alturas OSM ou estimadas. Prédios cortados pelo recorte permanecem sem modelo. Catedral e Palácio: correções artísticas locais de cotas; escada central da Catedral estimada; DEM técnico preservado.</>:<><strong>Relevo aproximado, não levantamento topográfico.</strong> A grade de 4 m foi reamostrada de uma fonte DEM grosseira. Não contém degraus, rampas, muretes ou cotas de passeio medidos. Nenhum objeto artístico é desenhado.</>}</div>}
    {art&&!mountExplorer&&<LandscapeReviewPanel onChange={objects=>controls.current?.landscape(objects)}/>}
    {!mountExplorer&&<div className="v2-metrics">
      <div><small>Amostras do recorte</small><strong>{dem.heights.length.toLocaleString('pt-BR')}</strong></div>
      <div><small>Dimensões da malha</small><strong>{dem.bounds[2]-dem.bounds[0]} × {dem.bounds[3]-dem.bounds[1]} m</strong></div>
      <div><small>Cotas DEM no recorte</small><strong>{Math.min(...dem.heights).toFixed(1)}–{Math.max(...dem.heights).toFixed(1)} m</strong></div>
      <div><small>Exagero vertical</small><strong>1×</strong></div>
    </div>}
    <div className="v2-workspace"><div className="v2-map-panel">
      <div className="v2-toolbar"><strong>{mountExplorer?'Exploração 3D':'Inspeção 3D'}</strong><div>{mountExplorer&&<><button disabled={explorerStatus!=='ready'||Boolean(error)} onClick={()=>{if(playing)controls.current?.focusPlayer();else{controls.current?.playing(true);setPlaying(true)}}}>Controlar personagem</button> <button disabled={explorerStatus!=='ready'||!playing||Boolean(error)} onClick={()=>{controls.current?.playing(false);setPlaying(false)}}>Câmera livre</button> </>}{(!mountExplorer||!playing)&&<><button onClick={()=>controls.current?.reset(false)}>Perspectiva</button> <button onClick={()=>controls.current?.reset(true)}>Vista superior</button></>}</div></div>
      <div ref={host} className="v2-terrain-canvas"/>
      {error&&<p role="alert">{error}</p>}
      {mountExplorer&&<section className="v2-explore-hud" aria-label="Exploração a pé">
        <p role="status" aria-label="Estado da exploração">{explorerStatus==='ready'?'Personagem pronto':explorerStatus==='loading'?'Carregando personagem…':'Personagem indisponível'}</p>
        <label>Qualidade da exploração <select aria-label="Qualidade da exploração" value={quality} onChange={e=>{const value=e.target.value==='low'?'low':'balanced';setQuality(value);setAutomaticLow(false);controls.current?.quality(value)}}><option value="balanced">Equilibrado · sombras</option><option value="low">Leve · sem sombras, resolução e folhas reduzidas</option></select></label>
        {automaticLow&&<p>Perfil leve ativado automaticamente devido à baixa taxa de quadros. Você pode voltar ao equilibrado.</p>}
        <p>{playing?'WASD / setas para andar · Shift para correr · E para montar no veículo mais próximo ou desmontar · arrastar para girar · roda para zoom.':'Câmera livre · arraste, desloque e aproxime. O personagem permanece no mesmo ponto.'}</p>
        <label className="v2-inline"><input type="checkbox" checked={trafficEnabled} onChange={e=>{setTrafficEnabled(e.target.checked);controls.current?.traffic(e.target.checked,trafficDensity)}}/> Tráfego simulado</label>
        <label>Densidade de tráfego <input type="range" aria-label="Densidade de tráfego" min="0" max="1" step=".25" value={trafficDensity} onChange={e=>{const d=Number(e.target.value);setTrafficDensity(d);controls.current?.traffic(trafficEnabled,d)}}/></label>
        <p><output aria-label="Carros NPC ativos">{snapshot?.traffic?.active??0}</output> carros NPC · <output aria-label="Carros NPC em movimento">{snapshot?.traffic?.moving??0}</output> em movimento · <output aria-label="Corredores de tráfego">{snapshot?.traffic?.routes??0}</output> corredores · <output aria-label="Distância do tráfego">{(snapshot?.traffic?.distance??0).toFixed(2)}</output> m · circulação experimental</p>
        <p><output aria-label="Semáforos ativos">{snapshot?.signals?.length??0}</output> semáforos · <output aria-label="Semáforos vinculados ao tráfego">{snapshot?.signals?.filter(s=>s.controlled).length??0}</output> vinculados a corredores · <output aria-label="Semáforos vermelhos">{snapshot?.signals?.filter(s=>s.phase==='red').length??0}</output> vermelhos · ciclos experimentais</p>
        <label className="v2-inline"><input type="checkbox" checked={pedestrianEnabled} onChange={e=>{setPedestrianEnabled(e.target.checked);controls.current?.pedestrians(e.target.checked,pedestrianDensity)}}/> Pedestres simulados</label>
        <label>Densidade de pedestres <input type="range" aria-label="Densidade de pedestres" min="0" max="1" step=".25" value={pedestrianDensity} onChange={e=>{const d=Number(e.target.value);setPedestrianDensity(d);controls.current?.pedestrians(pedestrianEnabled,d)}}/></label>
        <p><output aria-label="Pedestres ativos">{snapshot?.pedestrians?.active??0}</output> pedestres · <output aria-label="Pedestres caminhando">{snapshot?.pedestrians?.walking??0}</output> caminhando · <output aria-label="Nós de circulação">{snapshot?.pedestrians?.nodes??0}</output> nós · <output aria-label="Distância dos pedestres">{(snapshot?.pedestrians?.distance??0).toFixed(2)}</output> m · {snapshot?.pedestriansUnavailable?'NPCs indisponíveis':snapshot?.pedestrians?'Simulação local':'Preparando NPCs'}</p>
        <p>Transporte: <output aria-label="Modo de transporte">{snapshot?.transport?.mode==='bicycle'?'Bicicleta':snapshot?.transport?.mode==='scooter'?'Patinete':snapshot?.transport?.mode==='car'?'Carro':'A pé'}</output> · <output aria-label="Velocidade em km/h">{((snapshot?.speed??0)*3.6).toFixed(1)}</output> km/h {snapshot?.transport?.mode==='foot'?<><button disabled={!playing||explorerStatus!=='ready'||!snapshot.transport.near} onClick={()=>controls.current?.interact('bicycle')}>Montar bicicleta</button> <button disabled={!playing||explorerStatus!=='ready'||!snapshot.transport.nearScooter} onClick={()=>controls.current?.interact('scooter')}>Montar patinete</button> {snapshot.transport.car&&<button disabled={!playing||explorerStatus!=='ready'||!snapshot.transport.nearCar} onClick={()=>controls.current?.interact('car')}>Entrar no carro</button>}</>:snapshot?.transport&&<button disabled={!playing||explorerStatus!=='ready'} onClick={()=>controls.current?.interact()}>Desmontar {snapshot.transport.mode==='bicycle'?'bicicleta':snapshot.transport.mode==='car'?'carro':'patinete'}</button>}</p>
        {snapshot?.transport&&snapshot.transport.mode!=='foot'&&<p>W / ↑ {snapshot.transport.mode==='bicycle'?'pedalar':'acelerar'} · S / ↓ frear · A/D virar · Shift+S ré assistida · E desmontar.</p>}
        {snapshot?.transport?.mode==='car'&&<p>Carro experimental · circulação livre · guias transponíveis · limite de 80 km/h em via · câmera externa. Piso: <output aria-label="Piso do carro">{snapshot.transport.carSurface==='road'?'Via':snapshot.transport.carSurface==='pavement'?'Calçada / pavimento':'Fora do pavimento'}</output>.</p>}
        {snapshot?.transport?.mode==='foot'&&snapshot.transport.car&&<p>Carro a {Math.round(Math.hypot(snapshot.x-snapshot.transport.car.x,snapshot.z-snapshot.transport.car.z))} m. Procure o marcador azul no minimapa.</p>}
        {snapshot?.transport?.message&&<p role="status">{snapshot.transport.message}</p>}
        <p><output aria-label="Distância percorrida">{(snapshot?.distance??0).toFixed(2)}</output> m · <output aria-label="Velocidade em metros por segundo">{(snapshot?.speed??0).toFixed(2)}</output> m/s · <output aria-label="Animação atual">{snapshot?.animation??'idle'}</output></p>
        <p>Posição: <output aria-label="Posição do personagem">{snapshot?snapshot.x.toFixed(2)+' / '+snapshot.z.toFixed(2):'…'}</output> · <output aria-label="Avatar">{snapshot?.avatar==='human'?'Humano CC0':snapshot?.avatar==='original'?'Original MIT (referência/fallback)':'…'}</output></p>
        <p><output aria-label="Colisão">{snapshot?.collision??(snapshot?.boundary?'Limite do recorte':snapshot?.groundBlock??'livre')}</output> · <output aria-label="FPS">{(snapshot?.fps??0).toFixed(1)}</output> FPS · CPU física {(snapshot?.physicsMs??0).toFixed(2)} ms · CPU render {(snapshot?.cpuRenderMs??0).toFixed(2)} ms</p>
        <p>Colisores aproximados de troncos, raízes e pedestais; contornos de edifícios e equipamentos OSM (inclusive os parciais não renderizados). Não é inventário físico completo. <a href="/models/human/LICENSE.txt">Licença do personagem</a>.</p>
      </section>}
      <p className="v2-map-foot">Arraste para girar, botão direito para deslocar, roda para aproximar. Clique no solo para consultar cota. Contornos: verde escuro = praça, cinza = caminhos, ocre = âncoras/footprints cadastrados. {art?'Referências cartográficas disponíveis no seletor.':'Grade de referência: 20 × 20 m.'}</p>
      {art&&<label>Iluminação da praça <select aria-label="Iluminação da praça" value={lighting} onChange={e=>{const value=e.target.value as LightingPreset;setLighting(value);controls.current?.lighting(value)}}>{lightingNames.map(name=><option key={name} value={name}>{lightingLabels[name]}</option>)}</select></label>}
      {art&&!mountExplorer&&<p>Horários solares de verão aproximados, com cores artísticas. Não correspondem ao clima atual.</p>}
      {art&&!mountExplorer&&<><label>Material do pavimento<select value={pavingStyle} onChange={e=>{const style=e.target.value as PavingStyle;setPavingStyle(style);controls.current?.paving(style)}}><option value="detailed">Petit pavé detalhado</option><option value="baseline">Comparar V2.18.6</option><option value="study">Estudo geométrico autoral (não Hassis)</option></select></label><p>Os caminhos OSM são preservados. O estudo geométrico é uma amostra de material, não a disposição real dos mosaicos de Hassis.</p></>}
      {art&&!mountExplorer&&<><label className="v2-inline"><input type="checkbox" checked={figueiraDetail} onChange={e=>{setFigueiraDetail(e.target.checked);controls.current?.figueira(e.target.checked,figueiraSupport)}}/> Figueira detalhada (comparar V2.18.5)</label><label className="v2-inline"><input type="checkbox" checked={figueiraSupport} onChange={e=>{setFigueiraSupport(e.target.checked);controls.current?.figueira(figueiraDetail,e.target.checked)}}/> Estudo ilustrativo de escoras (não medido)</label><p>Escoras experimentais, não representam o sistema real atual. Desligadas na exploração.</p></>}
      {art&&!mountExplorer&&<label className="v2-inline"><input type="checkbox" checked={vegetation} onChange={e=>{setVegetation(e.target.checked);controls.current?.vegetation(e.target.checked)}}/> Mostrar vegetação cadastrada (comparar V2.03)</label>}
      {art&&!mountExplorer&&<label className="v2-inline"><input type="checkbox" checked={monuments} onChange={e=>{setMonuments(e.target.checked);controls.current?.monuments(e.target.checked)}}/> Mostrar monumentos (comparar V2.04)</label>}
      {art&&!mountExplorer&&<label className="v2-inline"><input type="checkbox" checked={equipment} onChange={e=>{setEquipment(e.target.checked);controls.current?.equipment(e.target.checked)}}/> Mostrar equipamentos (comparar V2.05)</label>}
      {art&&!mountExplorer&&<label className="v2-inline"><input type="checkbox" checked={furniture} onChange={e=>{setFurniture(e.target.checked);controls.current?.furniture(e.target.checked)}}/> Mostrar semáforos estimados ({signalPlacements().length}/{mappedSignalAnchors().length})</label>}
      {art&&!mountExplorer&&<label className="v2-inline"><input type="checkbox" checked={sidewalks} onChange={e=>{setSidewalks(e.target.checked);controls.current?.sidewalks(e.target.checked)}}/> Mostrar calçadas estimadas</label>}
      {art&&!mountExplorer&&<label className="v2-inline"><input type="checkbox" checked={roads} onChange={e=>{setRoads(e.target.checked);controls.current?.roads(e.target.checked)}}/> Mostrar ruas cadastradas</label>}
      {art&&!mountExplorer&&<label className="v2-inline"><input type="checkbox" checked={facades} onChange={e=>{setFacades(e.target.checked);controls.current?.facades(e.target.checked)}}/> Detalhes de fachadas (comparar V2.14)</label>}
      {art&&!mountExplorer&&<label className="v2-inline"><input type="checkbox" checked={architecture} onChange={e=>{setArchitecture(e.target.checked);controls.current?.architecture(e.target.checked)}}/> Mostrar arquitetura (comparar V2.06)</label>}
      <label className="v2-inline"><input type="checkbox" disabled={Boolean(mountExplorer)&&playing} checked={overlay} onChange={e=>{setOverlay(e.target.checked);controls.current?.overlay(e.target.checked)}}/> Mostrar referências OSM</label>
    </div><aside className="v2-inventory">
      {mountExplorer&&<MissionPanel mission={snapshot?.mission} ready={playing&&explorerStatus==='ready'} onStart={id=>controls.current?.startMission(id)} onCancel={()=>controls.current?.cancelMission()} onFocus={()=>controls.current?.focusPlayer()}/>}
      {mountExplorer&&<ExplorerMap snapshot={snapshot} playing={playing} onFocus={()=>controls.current?.focusPlayer()}/>}
      <div className={mountExplorer&&playing?"v2-technical-hidden":""}><h2>Conferência de elevação</h2>
      <p>Selecione um elemento existente para consultar o DEM no ponto de referência (não a altura do objeto).</p>
      <label>Elemento<select aria-label="Elemento" disabled={Boolean(mountExplorer)&&playing} className="v2-terrain-select" value={selected} onChange={e=>{
        setSelected(e.target.value)
        const r=inspect.find(r=>r.id===e.target.value)
        if(r){
          const [x,z]=r.anchor,h=altitude(x,z)
          if(h!==null){setPoint({x,z,h});controls.current?.locate(x,z)}
        }
      }}><option value="">Selecionar…</option>{inspect.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      {art&&<button disabled={Boolean(mountExplorer)&&playing||!inspect.some(r=>r.id===selected&&['monument','equipment','building'].includes(r.category))} onClick={()=>controls.current?.focus(selected)}>{inspect.find(r=>r.id===selected)?.category==='building'?'Aproximar edifício':inspect.find(r=>r.id===selected)?.category==='equipment'?'Aproximar equipamento':'Aproximar monumento'}</button>}
      {point?<section className="v2-detail" aria-label="Cota consultada"><h3>Cota aproximada</h3><p><strong>{point.h.toFixed(2)} m</strong> no referencial vertical da fonte</p><p>X {point.x.toFixed(2)} m · Z {point.z.toFixed(2)} m</p><p>Y local {(point.h-dem.originAltitude).toFixed(2)} m · origem {dem.originAltitude} m</p></section>:<p>Nenhum ponto consultado.</p>}
      <h3>Limites</h3><p>DEM original preservado. Na arte, há ajustes locais estimados junto à Catedral e ao Palácio; as cotas consultadas continuam sendo do DEM original. Sem extrapolação fora da grade.</p>
      <p>Este visual de inspeção não é a direção artística final do jogo.</p></div>
    </aside></div>
    <section className="v2-gaps"><h2>Fontes</h2><p>Elevação: Mapzen / Tilezen, USGS e NOAA; <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a>. <a href={dem.source}>Tile de origem</a>. <a href="/data/graphics-lab/LICENSE.txt">Atribuição e limitações</a>.</p><p>Traçados: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors · ODbL 1.0</a>. Geometrias e âncoras não foram deslocadas.</p><p>{mountExplorer?'V2.18 adiciona pedestres simulados em caminhos OSM e calçadas estimadas; sem contagem real ou colisão rígida com NPCs. Bancos, lixeiras e iluminação sem coordenadas permanecem pendentes. Homologação humana pendente.':art?'V2.15 detalha fachadas com aparência estimada; os usos e footprints vêm do OSM. Larguras estimadas onde ausentes. V2.03 aceita com ressalvas pelo PO. Canteiros internos, mobiliário e edifícios parciais pendentes.':'Etapa 02 provisória; o PO autorizou avançar com os dados disponíveis.'}</p></section>
  </section>
}
