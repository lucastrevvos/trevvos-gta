import { memo, useState } from 'react'
import { collisionLabel, destinations, headingDegrees, mapFeatures, mapHeight, mapWidth, nearestDestination, projectPoint, straightDistance } from './explorationMap'
import type { ExplorerSnapshot } from './explorationContract'

const MapBase=memo(function MapBase(){
  const layers=['plaza','garden','building','equipment','monument','path']
  return <g>{layers.flatMap(category=>mapFeatures.filter(r=>r.category===category).map(r=><path key={r.id} d={r.path} fillRule="evenodd" className={'v2-mini-'+category+(r.partial?' v2-mini-partial':'')}/>))}</g>
})

export function ExplorerMap({snapshot,playing,onFocus}:{snapshot:ExplorerSnapshot|null;playing:boolean;onFocus:()=>void}){
  const [targetId,setTargetId]=useState('')
  const destination=destinations.find(d=>d.id===targetId)
  const p=snapshot?projectPoint(snapshot):null
  const target=destination?projectPoint(destination):null
  const nearest=snapshot?nearestDestination(snapshot):null
  const collision=collisionLabel(snapshot?.collision??null)
  return <section className="v2-explorer-map" aria-label="Navegação pela Praça XV">
    <div className="v2-mini-head"><div><strong>Praça XV</strong><small>Florianópolis · {snapshot?.transport?.mode==='bicycle'?'bicicleta':snapshot?.transport?.mode==='scooter'?'patinete':snapshot?.transport?.mode==='car'?'carro':'exploração a pé'}</small></div><span>N ↑</span></div>
    <svg role="img" aria-label="Minimapa geográfico da Praça XV" viewBox={`0 0 ${mapWidth} ${mapHeight}`} className="v2-mini-map">
      <rect width={mapWidth} height={mapHeight} fill="#e9ece3"/>
      <MapBase/>
      <rect x="1" y="1" width={mapWidth-2} height={mapHeight-2} fill="none" stroke="#9d8a67" strokeWidth=".7" strokeDasharray="3 2"/>
      {p&&target&&<line x1={p.x} y1={p.y} x2={target.x} y2={target.y} stroke="#a06124" strokeWidth="1.1" strokeDasharray="3 2"/>}
      {destinations.map(d=>{const q=projectPoint(d);return <g key={d.id}><title>{d.name}</title><circle cx={q.x} cy={q.y} r={d.id===targetId?4.2:2.9} fill={d.id===targetId?'#a06124':'#395b50'} stroke="#fff" strokeWidth=".7"/><text x={q.x} y={q.y+.9} textAnchor="middle" fontSize="2.6" fontWeight="bold" fill="#fff">{d.number}</text></g>})}
      {snapshot?.transport&&snapshot.transport.mode!=='bicycle'&&(()=>{const b=projectPoint(snapshot.transport.parked);return <g data-testid="minimap-bicycle"><title>Bicicleta experimental estacionada</title><circle cx={b.x} cy={b.y} r="2.2" fill="#25857c" stroke="white" strokeWidth=".6"/></g>})()}
      {snapshot?.transport?.scooter&&snapshot.transport.mode!=='scooter'&&(()=>{const b=projectPoint(snapshot.transport.scooter);return <g data-testid="minimap-scooter"><title>Patinete experimental estacionado</title><circle cx={b.x} cy={b.y} r="2.2" fill="#c58b33" stroke="white" strokeWidth=".6"/></g>})()}
      {snapshot?.transport?.car&&snapshot.transport.mode!=='car'&&(()=>{const b=projectPoint(snapshot.transport.car);return <g data-testid="minimap-car"><title>Carro experimental estacionado</title><rect x={b.x-2.6} y={b.y-1.8} width="5.2" height="3.6" rx=".7" fill="#356b9c" stroke="white" strokeWidth=".6"/></g>})()}
      {snapshot?.traffic?.vehicles.map(v=>{const q=projectPoint(v);return <g key={v.id} data-testid="minimap-traffic" transform={`translate(${q.x} ${q.y}) rotate(${headingDegrees(v.heading)})`}><title>Carro NPC</title><rect x="-1.4" y="-2.4" width="2.8" height="4.8" rx=".6" fill="#93634d" stroke="white" strokeWidth=".5"/></g>})}
      {snapshot?.signals?.map(v=>{const q=projectPoint(v);return <g key={v.id} data-testid="minimap-signal"><title>{v.phase==='red'?'Vermelho':v.phase==='yellow'?'Amarelo':'Verde'} · {Math.ceil(v.remaining)} s · {v.controlled?'corredor vinculado':'sem corredor vinculado'}</title><circle cx={q.x} cy={q.y} r="1.7" fill={v.phase==='red'?'#d64b44':v.phase==='yellow'?'#eebc33':'#3ca86a'} stroke="#303535" strokeWidth=".5"/></g>})}
      {snapshot?.mission?.active&&(()=>{const q=projectPoint(snapshot.mission.active.target);return <g data-testid="minimap-mission"><title>Destino da missão</title><circle cx={q.x} cy={q.y} r="5" fill="none" stroke="#d99a14" strokeWidth="1.8"/><circle cx={q.x} cy={q.y} r="1.7" fill="#d99a14"/></g>})()}
      {p&&snapshot&&<g data-testid="minimap-player" transform={`translate(${p.x} ${p.y}) rotate(${headingDegrees(snapshot.heading)})`}><circle r="4.7" fill="#d3e3f2" opacity=".85"/><path d="M0 -5 L3.5 3.5 L0 2 L-3.5 3.5 Z" fill="#21649b" stroke="white" strokeWidth=".7"/></g>}
      <path d={`M8 ${mapHeight-8} h20 m-20 -1.5 v3 m20 -3 v3`} stroke="#43514a" strokeWidth=".8" fill="none"/>
      <text x="18" y={mapHeight-10} textAnchor="middle" fontSize="3.1" fill="#43514a">20 m</text>
    </svg>
    <p className="v2-mini-caption">Norte para cima · OSM · tracejado cinza: volumes incompletos</p>
    <div className="v2-mini-destination">
      <label htmlFor="v2-destination">Ponto de interesse</label>
      <select id="v2-destination" value={targetId} onChange={e=>setTargetId(e.target.value)}>
        <option value="">Exploração livre</option>{destinations.map(d=><option key={d.id} value={d.id}>{d.number}. {d.name}</option>)}
      </select>
      {destination&&snapshot?<p><strong>{Math.round(straightDistance(snapshot,destination))} m</strong> em linha reta até a referência. Não é um trajeto navegável.</p>:<p>Selecione um ponto para destacá-lo no mapa.</p>}
      <p>Referência mais próxima: <output aria-label="Ponto turístico mais próximo">{nearest?nearest.destination.name+' · '+Math.round(nearest.distance)+' m':'…'}</output></p>
      {targetId&&playing&&<button type="button" onClick={onFocus}>Voltar aos controles</button>}
    </div>
    <p className="v2-mini-state">{!playing?'Câmera livre · personagem parado':snapshot?.boundary?'Limite temporário do recorte.':collision?'Obstáculo · '+collision:snapshot?.groundBlock==='slope'?'Inclinação acima do limite.':snapshot?.groundBlock==='step'?'Desnível acima do limite.':snapshot?.transport?.mode==='bicycle'?'W pedalar · S frear · E desmontar':snapshot?.transport?.mode==='scooter'?'W acelerar · S frear · E desmontar':snapshot?.transport?.mode==='car'?'W acelerar · S frear · Shift+S ré · E sair':'WASD / setas · Shift para correr · E montar'}</p>
  </section>
}
