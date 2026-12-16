import { useEffect, useRef, useState } from 'react'
import {
  AmbientLight, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute,
  GridHelper, Group, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial,
  PerspectiveCamera, Raycaster, Scene, SphereGeometry, Vector2, Vector3, WebGLRenderer,
  type Material
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { altitude, buildTerrain, dem, drapedSegments } from './terrainModel'
import survey from './survey.json'
import './survey.css'

const plaza=survey.records.find(r=>r.id===survey.plazaId)!
const inspect=survey.records.filter(r=>['equipment','monument'].includes(r.category)||['node/5711754286','way/131337293','way/150819853'].includes(r.id))
type Controls={reset:(top:boolean)=>void;overlay:(visible:boolean)=>void;locate:(x:number,z:number)=>void}
type Point={x:number;z:number;h:number}
export function TerrainV2(){
  const host=useRef<HTMLDivElement>(null),controls=useRef<Controls|null>(null)
  const [error,setError]=useState('')
  const [point,setPoint]=useState<Point|null>(null)
  const [overlay,setOverlay]=useState(true)
  const [selected,setSelected]=useState('')
  useEffect(()=>{
    const element=host.current
    if(!element)return
    let active=true
    let renderer:WebGLRenderer|undefined
    try{
      renderer=new WebGLRenderer({antialias:true,alpha:false})
    }catch{
      queueMicrotask(()=>{if(active)setError('WebGL indisponível neste navegador. A tabela de cotas continua acessível.')})
      return ()=>{active=false}
    }
    const gl=renderer
    const scene=new Scene()
    scene.background=new Color('#e5e8df')
    const camera=new PerspectiveCamera(45,1,0.5,1200)
    const orbit=new OrbitControls(camera,gl.domElement)
    orbit.enableDamping=false
    orbit.minDistance=12
    orbit.maxDistance=480
    orbit.maxPolarAngle=Math.PI/2-0.04
    orbit.target.set(0,0,-30)
    const ground=new Mesh(buildTerrain(),new MeshStandardMaterial({vertexColors:true,roughness:1}))
    scene.add(ground,new AmbientLight('#ffffff',1.1))
    const sun=new DirectionalLight('#fff0d0',2.0)
    sun.position.set(-90,140,-60)
    scene.add(sun)
    const outlines=new Group()
    const line=(paths:number[][][],color:string,offset:number)=>{
      const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(drapedSegments(paths,offset),3))
      const l=new LineSegments(g,new LineBasicMaterial({color}))
      outlines.add(l)
    }
    line(survey.records.filter(r=>r.category==='path').flatMap(r=>r.paths),'#74827c',0.22)
    line(plaza.paths,'#264d40',0.48)
    line(inspect.filter(r=>r.type==='Polygon').flatMap(r=>r.paths),'#a47538',0.34)
    const anchorGeometry=new SphereGeometry(0.65,12,8)
    const anchorMaterial=new MeshStandardMaterial({color:'#ac7135'})
    for(const r of inspect){
      const [x,z]=r.anchor,h=altitude(x,z)
      if(h===null)continue
      const mark=new Mesh(anchorGeometry,anchorMaterial)
      mark.position.set(x,h-dem.originAltitude+0.85,z)
      outlines.add(mark)
    }
    scene.add(outlines)
    const grid=new GridHelper(20,4,'#42554a','#819086')
    const [gx,gz]=[-95,80],gh=altitude(gx,gz)
    if(gh!==null){grid.position.set(gx,gh-dem.originAltitude+0.3,gz);scene.add(grid)}
    const pin=new Mesh(new SphereGeometry(0.85,16,12),new MeshStandardMaterial({color:'#246b9c'}))
    pin.visible=false
    scene.add(pin)
    const render=()=>{if(active)gl.render(scene,camera)}
    const locate=(x:number,z:number)=>{
      const h=altitude(x,z)
      if(h===null)return
      setPoint({x,z,h})
      pin.position.set(x,h-dem.originAltitude+0.9,z)
      pin.visible=true
      render()
    }
    const reset=(top:boolean)=>{
      orbit.target.set(0,0,-28)
      camera.position.set(top?0.01:155,top?345:155,top?-27.99:180)
      orbit.update()
      render()
    }
    controls.current={reset,overlay(visible){outlines.visible=visible;render()},locate}
    gl.setPixelRatio(Math.min(window.devicePixelRatio||1,2))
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
      if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>4||e.button!==0)return
      const rect=gl.domElement.getBoundingClientRect()
      mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1)
      ray.setFromCamera(mouse,camera)
      const hit=ray.intersectObject(ground)[0]
      if(hit)locate(hit.point.x,hit.point.z)
    }
    const lost=(e:Event)=>{e.preventDefault();active=false;setError('Contexto WebGL perdido. Recarregue a página para voltar à inspeção.') }
    gl.domElement.addEventListener('pointerdown',pointerDown)
    gl.domElement.addEventListener('pointerup',pointerUp)
    gl.domElement.addEventListener('webglcontextlost',lost)
    orbit.addEventListener('change',render)
    reset(false)
    resize()
    return ()=>{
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
        if(o instanceof Mesh||o instanceof LineSegments){
          geometries.add(o.geometry)
          for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)
        }
      })
      geometries.forEach(g=>g.dispose())
      materials.forEach(m=>m.dispose())
      gl.dispose()
      gl.forceContextLoss()
      gl.domElement.remove()
    }
  },[])
  return <section className="v2-survey" aria-label="Praça XV V2 terreno">
    <header className="v2-head"><div><p className="v2-kicker">TREVVOS / RECONSTRUÇÃO V2 · 02</p><h1>Terreno da Praça XV</h1><p>Base de elevação · escala 1:1 · inspeção provisória</p></div><a href="/praca-xv-v2">Voltar à planta V2.01</a></header>
    <div className="v2-notice"><strong>Relevo aproximado, não levantamento topográfico.</strong> A grade de 4 m foi reamostrada de uma fonte DEM grosseira. Não contém degraus, rampas, muretes ou cotas de passeio medidos. Nenhum objeto artístico é desenhado.</div>
    <div className="v2-metrics">
      <div><small>Amostras do recorte</small><strong>{dem.heights.length.toLocaleString('pt-BR')}</strong></div>
      <div><small>Dimensões da malha</small><strong>{dem.bounds[2]-dem.bounds[0]} × {dem.bounds[3]-dem.bounds[1]} m</strong></div>
      <div><small>Cotas DEM no recorte</small><strong>{Math.min(...dem.heights).toFixed(1)}–{Math.max(...dem.heights).toFixed(1)} m</strong></div>
      <div><small>Exagero vertical</small><strong>1×</strong></div>
    </div>
    <div className="v2-workspace"><div className="v2-map-panel">
      <div className="v2-toolbar"><strong>Inspeção 3D</strong><div><button onClick={()=>controls.current?.reset(false)}>Perspectiva</button> <button onClick={()=>controls.current?.reset(true)}>Vista superior</button></div></div>
      <div ref={host} className="v2-terrain-canvas"/>
      {error&&<p role="alert">{error}</p>}
      <p className="v2-map-foot">Arraste para girar, botão direito para deslocar, roda para aproximar. Clique no solo para consultar cota. Contornos: verde escuro = praça, cinza = caminhos, ocre = âncoras/footprints cadastrados. Grade de referência: 20 × 20 m.</p>
      <label className="v2-inline"><input type="checkbox" checked={overlay} onChange={e=>{setOverlay(e.target.checked);controls.current?.overlay(e.target.checked)}}/> Mostrar referências OSM</label>
    </div><aside className="v2-inventory">
      <h2>Conferência de elevação</h2>
      <p>Selecione um elemento existente para consultar o DEM no ponto de referência (não a altura do objeto).</p>
      <label>Elemento<select className="v2-terrain-select" value={selected} onChange={e=>{
        setSelected(e.target.value)
        const r=inspect.find(r=>r.id===e.target.value)
        if(r){
          const [x,z]=r.anchor,h=altitude(x,z)
          if(h!==null){setPoint({x,z,h});controls.current?.locate(x,z)}
        }
      }}><option value="">Selecionar…</option>{inspect.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      {point?<section className="v2-detail" aria-label="Cota consultada"><h3>Cota aproximada</h3><p><strong>{point.h.toFixed(2)} m</strong> no referencial vertical da fonte</p><p>X {point.x.toFixed(2)} m · Z {point.z.toFixed(2)} m</p><p>Y local {(point.h-dem.originAltitude).toFixed(2)} m · origem {dem.originAltitude} m</p></section>:<p>Nenhum ponto consultado.</p>}
      <h3>Limites</h3><p>Não foram alterados valores DEM para acomodar futuras construções. A interpolação segue a triangulação da superfície. Sem extrapolação fora da grade.</p>
      <p>Este visual de inspeção não é a direção artística final do jogo.</p>
    </aside></div>
    <section className="v2-gaps"><h2>Fontes</h2><p>Elevação: Mapzen / Tilezen, USGS e NOAA; <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a>. <a href={dem.source}>Tile de origem</a>. <a href="/data/graphics-lab/LICENSE.txt">Atribuição e limitações</a>.</p><p>Traçados: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors · ODbL 1.0</a>. Geometrias e âncoras não foram deslocadas.</p><p>Etapa 02 pendente de avaliação. Não iniciar pavimentação antes de conferir o relevo.</p></section>
  </section>
}
