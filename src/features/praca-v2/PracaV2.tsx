import { useState } from 'react'
import survey from './survey.json'
import './survey.css'

type Entry = (typeof survey.records)[number]
const layers = [
  ['plaza', 'Limite da praça', '#557864'],
  ['building', 'Edificações', '#9b9c99'],
  ['garden', 'Áreas verdes cadastradas', '#75a568'],
  ['fair', 'Área de feira', '#c5a777'],
  ['path', 'Ruas e caminhos', '#a49d8e'],
  ['equipment', 'Equipamentos', '#cf8a4c'],
  ['monument', 'Monumentos', '#ad86c4'],
  ['tree', 'Árvores', '#407c48'],
  ['furniture', 'Mobiliário cadastrado', '#4789a2']
] as const
const toPath = (ring: number[][]) =>
  ring.map(([x, z], i) => `${i ? 'L' : 'M'}${x},${z}`).join(' ')
const gaps = [
  ['Arborização', '4 pontos internos no snapshot; estudo de 2026: 175 indivíduos (resultado parcial). Faltam coordenadas, espécie e porte por indivíduo.'],
  ['Jardins e grades', 'Nenhum dos cinco jardins OSM do recorte intersecta o polígono da praça. Faltam contornos internos medidos e configuração atual do paisagismo. Não derivar canteiros de caminhos.'],
  ['Bancos, postes e lixeiras', 'Faltam posições e orientação dos itens sem cadastro.'],
  ['Equipamentos e monumentos', 'Footprints e pontos OSM disponíveis; confirmar posição, orientação das fachadas e medidas em referência atual.'],
  ['Terreno e pavimento', 'Faltam levantamento de cotas, limites dos degraus e padrões reais de pedra. A etapa 02 usa somente o DEM disponível, provisoriamente.']
]
const sources = [
  ['GeoPortal oficial — mapa e exportação', 'https://geoportal.pmf.sc.gov.br/map'],
  ['REPLAN — dados e metadados', 'https://redeplanejamento.pmf.sc.gov.br/pt-BR/gestao-territorial/geoportal'],
  ['Levantamento arbóreo, 27/04/2026', 'https://doity.com.br/anais/-orum-Catarinense%20de%20Arborizac%C3%A3o%20Urbana%20e%20VII%20Encontro%20Regional%20Sul/trabalho/516263'],
  ['Prefeitura — revitalização, 22/09/2026', 'https://www.floripa.sc.gov.br/radio/noticia.php?id=86'],
  ['Referência de diagnóstico arbóreo — FloripAmanhã', 'https://floripamanha.org/2026/09/floripamanha-participa-de-nova-etapa-de-revitalizacao-da-figueira-centenaria-da-praca-xv/'],
  ['Banca — reportagem e fotografia UFSC', 'https://cotidiano.sites.ufsc.br/dona-solange-e-a-resistencia-de-uma-das-bancas-de-jornais-mais-antigas-de-florianopolis%EF%BF%BC/'],
  ['Centro Leste — anteprojeto de requalificação do entorno (2022)', 'https://redeplanejamento.pmf.sc.gov.br/pt-BR/projetos/centro-leste'],
  ['SIGSC — ortofoto e modelos de terreno de 2010', 'https://sigsc.sc.gov.br/download/'],
  ['GeoPortal — canais oficiais de atendimento', 'https://redeplanejamento.pmf.sc.gov.br/pt-BR/servicos/perguntas-frequentes'],
  ['Direção artística (não é fonte geográfica)', 'https://summer-afternoon.vlucendo.com/']
]
export function PracaV2() {
  const [visible, setVisible] = useState<string[]>(layers.map(([key]) => key))
  const [selected, setSelected] = useState(survey.plazaId)
  const [query, setQuery] = useState('')
  const [insideOnly, setInsideOnly] = useState(false)
  const [scale, setScale] = useState(1)
  const entry = survey.records.find((r) => r.id === selected)!
  const [minX, minZ, maxX, maxZ] = survey.bounds
  const width = (maxX - minX) / scale, height = (maxZ - minZ) / scale
  const centerX = scale === 1 ? (minX + maxX) / 2 : entry.anchor[0]
  const centerZ = scale === 1 ? (minZ + maxZ) / 2 : entry.anchor[1]
  const shown = survey.records.filter(r => visible.includes(r.category) && (!insideOnly || r.inside))
  const results = shown.filter(r => (r.name + ' ' + r.id).toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')))
  const ordered = layers.flatMap(([key, , color]) => shown.filter(r => r.category === key).map(r => ({ r, color })))
  function select(r: Entry) { setSelected(r.id) }
  return (
    <section className="v2-survey" aria-label="Praça XV V2">
      <header className="v2-head">
        <div><p className="v2-kicker">TREVVOS / RECONSTRUÇÃO V2 · 01</p><h1>Praça XV de Novembro</h1><p>Planta de referência espacial · Florianópolis</p></div>
        <div><div className="v2-status">ACEITE ESPACIAL PENDENTE</div><p><a href="/praca-xv-v2/terrain">Etapa 02 · terreno</a> · <a href="/praca-xv-v2/preview">Inspeção gráfica</a> · <a href="/praca-xv-v2/explore">Explorar a praça</a> · <a href="/praca-xv-v2/editor">Editor geográfico</a></p></div>
      </header>
      <div className="v2-notice"><strong>Antes de modelar, conferir.</strong> Esta é uma planta do snapshot OSM de 12/12/2026, não uma vistoria atual. As lacunas permanecem sem geometria inventada.</div>
      <div className="v2-metrics">
        <div><small>Área do polígono OSM</small><strong>{survey.areaM2.toLocaleString('pt-BR')} m²</strong></div>
        <div><small>Registros no recorte</small><strong>{survey.records.length}</strong></div>
        <div><small>Árvores internas no OSM</small><strong>{survey.records.filter(r=>r.category==='tree' && r.inside).length}</strong></div>
        <div><small>Indivíduos no estudo 2026</small><strong>175 <small>parcial</small></strong></div>
      </div>
      <div className="v2-workspace">
        <div className="v2-map-panel">
          <div className="v2-toolbar"><strong>Planta métrica</strong> <a href="/data/praca-xv-v2.geojson" download>Exportar GeoJSON (QGIS)</a><div><button onClick={()=>setScale(1)} disabled={scale===1}>Visão geral</button> <button onClick={()=>setScale(2.5)} disabled={scale===2.5}>Aproximar seleção</button></div></div>
          <svg role="img" aria-label="Planta georreferenciada da Praça XV" viewBox={`${centerX-width/2} ${centerZ-height/2} ${width} ${height}`} className="v2-map">
            {ordered.map(({r,color})=>(
              <g key={r.id} onClick={()=>select(r)} className="v2-feature">
                <title>{r.name} · {r.id}</title>
                {r.type==='Point' ? <circle cx={r.anchor[0]} cy={r.anchor[1]} r={r.category==='tree'?1.6:1.9} fill={color} stroke={selected===r.id?'#101e29':'#f9f6ed'} strokeWidth={selected===r.id?1:0.45}/> :
                  <path d={r.paths.map(p=>toPath(p)+(r.type==='Polygon'?' Z':'')).join(' ')} fill={r.type==='Polygon'?color:'none'} fillRule="evenodd" fillOpacity={r.category==='plaza'?0.15:0.75} stroke={selected===r.id?'#142d44':color} strokeWidth={selected===r.id?1.6:r.category==='path'?0.8:0.6}/>}
              </g>
            ))}
            {shown.filter(r=>['equipment','monument','fair'].includes(r.category)||r.id==='node/5711754286'||r.id==='way/131337293'||r.id==='way/150819853').map(r=><circle key={r.id} cx={r.anchor[0]} cy={r.anchor[1]} r={3} fill="none" stroke="#263c42" strokeWidth=".45" pointerEvents="none"/>)}
            <g pointerEvents="none">
              <path d={`M${centerX-width/2+8},${centerZ-height/2+22} v-12 l-3,5 m3,-5 l3,5`} fill="none" stroke="#243b40" strokeWidth=".8"/>
              <text x={centerX-width/2+6.5} y={centerZ-height/2+7} fontSize="4" fill="#243b40">N</text>
              <path d={`M${centerX-width/2+8},${centerZ+height/2-9} h20`} stroke="#243b40" strokeWidth="1.2"/>
              <text x={centerX-width/2+8} y={centerZ+height/2-11} fontSize="3.4" fill="#243b40">20 m</text>
            </g>
          </svg>
          <p className="v2-map-foot">Norte ↑ · X leste / Z sul · escala local aproximada WGS84 · clique na planta ou selecione na lista.</p>
          <fieldset className="v2-layers"><legend>Camadas</legend>{layers.map(([key,label,color])=><label key={key}><input type="checkbox" checked={visible.includes(key)} onChange={e=>setVisible(old=>e.target.checked?[...old,key]:old.filter(k=>k!==key))}/><span className="v2-dot" style={{background:color}}/>{label}</label>)}</fieldset>
        </div>
        <aside className="v2-inventory">
          <h2>Conferir elementos</h2>
          <label>Buscar nome ou ID<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ex.: Figueira, Banca, Catedral"/></label>
          <label className="v2-inline"><input type="checkbox" checked={insideOnly} onChange={e=>setInsideOnly(e.target.checked)}/> Apenas registros que intersectam a praça</label>
          <p>{results.length} registros visíveis na lista</p>
          <div className="v2-list" aria-label="Inventário cartográfico">{results.map(r=><button key={r.id} aria-pressed={selected===r.id} onClick={()=>select(r)}><strong>{r.name}</strong><small>{r.id}</small></button>)}</div>
          <section className="v2-detail" aria-label="Elemento selecionado">
            <h3>{entry.name}</h3><p>{entry.id} · v{entry.version} · {entry.type}</p>
            <p>Âncora de conferência: X {entry.anchor[0].toFixed(2)} m · Z {entry.anchor[1].toFixed(2)} m. Para polígonos, centro da caixa envolvente; não é porta, centroide ou posição medida.</p>
            <p>Relação com a praça: {entry.inside ? 'intersecta o polígono OSM' : 'entorno, fora do polígono'}. Estado: registro OSM, sem vistoria atual. Altura, orientação e material não certificados.</p>
            <a href={`https://www.openstreetmap.org/${entry.id}`} target="_blank" rel="noreferrer">Conferir no OpenStreetMap</a>
            <details><summary>Coordenadas originais (longitude, latitude)</summary><pre>{JSON.stringify(entry.geometry,null,2)}</pre></details>
          </section>
        </aside>
      </div>
      <section className="v2-gaps"><h2>Lacunas espaciais ainda abertas</h2>{gaps.map(([name,description])=><article key={name}><strong>{name}</strong><p>{description}</p></article>)}<h2>Fontes e referências</h2><ul>{sources.map(([label,url])=><li key={url}><a href={url} target="_blank" rel="noreferrer">{label}</a></li>)}</ul><p>Os links são referências externas; nenhuma foto ou camada municipal foi incorporada sem confirmação de licença. © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors · ODbL 1.0</a>.</p><a href="/data/graphics-lab/LICENSE.txt">Avisos da base de dados</a> · <a href="/graphics-lab">Laboratório de engenharia anterior</a></section>
    </section>
  )
}
