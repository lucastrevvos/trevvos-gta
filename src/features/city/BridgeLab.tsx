import {useEffect,useRef,useState} from 'react'
import {Scene,PerspectiveCamera,WebGLRenderer,Color,Fog,HemisphereLight,DirectionalLight,Mesh,PlaneGeometry,MeshStandardMaterial,Vector3,ACESFilmicToneMapping} from 'three'
import {attachLabInput} from '../graphics-lab/input'
import {createBicycle,stopBicycle} from '../graphics-lab/bicycle'
import {updateCar} from '../praca-v2/carPhysics'
import {createCarVisual} from '../praca-v2/carVisual'
import {CAR_CONFIG} from '../praca-v2/carRoad'
import {disposeCharacter} from '../../shared/avatarAsset'
import {bridgeAt,bridgeCanDrive,bridgeLength,bridgeProjection,bridgeSurface,bridgeWorld,createBridgeVisual} from './bridgeModel'

export function BridgeLab(){
  const canvas=useRef<HTMLCanvasElement>(null),reset=useRef<()=>void>(()=>{})
  const [status,setStatus]=useState('Carregando ponte…'),[speed,setSpeed]=useState(0),[progress,setProgress]=useState(0)
  useEffect(()=>{
    const element=canvas.current
    if(!element)return
    let renderer:WebGLRenderer
    try{renderer=new WebGLRenderer({canvas:element,antialias:true})}catch{const frame=requestAnimationFrame(()=>setStatus('WebGL indisponível'));return ()=>cancelAnimationFrame(frame)}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5))
    renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.1
    const scene=new Scene(),camera=new PerspectiveCamera(62,1,.1,1800)
    scene.background=new Color('#b9d5e7');scene.fog=new Fog('#b9d5e7',650,1700)
    scene.add(new HemisphereLight('#d9eaff','#9d9e8e',2))
    const light=new DirectionalLight('#fff3db',2.6);light.position.set(-80,140,70);scene.add(light)
    const bridge=createBridgeVisual(),world=bridgeWorld(),visual=createCarVisual()
    const sea=new Mesh(new PlaneGeometry(5000,5000),new MeshStandardMaterial({color:'#427e91',roughness:.48,metalness:.15}))
    sea.rotation.x=-Math.PI/2;sea.position.set(-1600,-13.496,400)
    scene.add(bridge,sea,visual.model)
    const start=bridgeAt(5)
    let car=createBicycle(start,bridgeSurface);car.heading=start.heading
    const orbit={yaw:-car.heading,pitch:.35,distance:10},look=new Vector3(),eye=new Vector3()
    const input=attachLabInput(element,orbit,()=>stopBicycle(car))
    reset.current=()=>{car=createBicycle(start,bridgeSurface);car.heading=start.heading;orbit.yaw=-car.heading;setProgress(0);setSpeed(0);element.focus()}
    const resize=()=>{const w=Math.max(1,element.clientWidth),h=Math.max(1,element.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
    const observer=new ResizeObserver(resize);observer.observe(element);resize()
    let last=performance.now(),published=0,frame=0,disposed=false
    const draw=(now:number)=>{
      if(disposed)return
      const delta=Math.max(0,Math.min(.1,(now-last)/1000));last=now
      updateCar(car,input.read(),delta,world,CAR_CONFIG,bridgeCanDrive,()=> 'road')
      visual.update(car,bridgeSurface)
      if(!input.orbiting())orbit.yaw=-car.heading
      const d=orbit.distance,c=Math.cos(orbit.pitch)
      look.set(car.x,car.y+1,car.z)
      eye.set(car.x+Math.sin(orbit.yaw)*d*c,car.y+2+Math.sin(orbit.pitch)*d,car.z+Math.cos(orbit.yaw)*d*c)
      camera.position.copy(eye);camera.lookAt(look)
      renderer.render(scene,camera)
      if(now-published>150){published=now;setSpeed(car.speed*3.6);setProgress(bridgeProjection(car).along)}
      frame=requestAnimationFrame(draw)
    }
    frame=requestAnimationFrame(now=>{setStatus('Ponte pronta');draw(now)})
    return ()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();input.dispose();disposeCharacter(bridge);disposeCharacter(sea);disposeCharacter(visual.model);renderer.dispose();reset.current=()=>{}}
  },[])
  return <section style={{padding:'1rem',maxWidth:1500,margin:'auto'}}>
    <p><a href="/summer-floripa?district=west&start=car">Voltar à cidade oeste</a></p>
    <h1>Summer Floripa · Ponte Hercílio Luz</h1>
    <p>Travessia experimental isolada, da ilha em direção ao continente. Eixo OSM real; perfil vertical e estrutura estilizados. Ainda não conectada ao mapa da cidade.</p>
    <canvas ref={canvas} tabIndex={0} aria-label="Tabuleiro dirigível da Ponte Hercílio Luz" style={{display:'block',width:'100%',height:'min(70vh,700px)',background:'#a7c5d4',outlineOffset:3}}/>
    <p role="status">{status}</p>
    <p>Velocidade: <output aria-label="Velocidade na ponte">{speed.toFixed(1)}</output> km/h · <output aria-label="Distância ao longo da ponte">{progress.toFixed(1)}</output> / {bridgeLength.toFixed(1)} m</p>
    <progress max={bridgeLength} value={progress} style={{width:'100%'}}/>
    <p>W acelera · S freia · A/D esterçam · Shift+S ré. Clique no cenário para controlar. {progress>=bridgeLength-4?'Cabeceira continental alcançada (fim do laboratório).':''}</p>
    <button onClick={()=>canvas.current?.focus()}>Dirigir</button> <button onClick={()=>reset.current()}>Reiniciar travessia</button>
    <p><small>Água apenas visual. Suporte físico limitado ao tabuleiro e à margem de segurança do carro. Sem terreno continental navegável, tráfego, ou indicação de regras reais de trânsito. © OpenStreetMap contributors · ODbL.</small></p>
  </section>
}
