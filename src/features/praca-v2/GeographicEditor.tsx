import {useState,useRef,type ChangeEvent,type MouseEvent} from 'react'
import survey from './survey.json'
import {categories,labels,shapes,emptyInventory,fitAffine,inBounds,validObject,parseInventory,draftObject,type XY,type Category,type Inventory,type InventoryObject,type Reference} from './editorModel'
import './geographicEditor.css'

const colors:Record<Category,string>={tree:'#2d8250',palm:'#478a35',garden:'#7d9e43',fence:'#515d57',bench:'#a46731',lamp:'#a57c17',bin:'#466f90'}
const path=(points:number[][],close=false)=>points.map(([x,z],i)=>(i?'L':'M')+x+' '+z).join(' ')+(close?' Z':'')
const [minX,minZ,maxX,maxZ]=survey.bounds
const centerX=(minX+maxX)/2,centerZ=(minZ+maxZ)/2
const round=(v:number)=>Math.round(v*100)/100
const point=(e:MouseEvent<SVGSVGElement>):XY|null=>{
  const c=e.currentTarget.getScreenCTM()
  if(!c)return null
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(c.inverse())
  return [round(p.x),round(p.y)]
}
function readFile(file:File):Promise<string>{
  return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(Error('Não foi possível abrir a imagem.'));r.readAsDataURL(file)})
}
async function dimensions(src:string){
  const img=new Image();img.src=src;await img.decode()
  return {width:img.naturalWidth,height:img.naturalHeight}
}
function ObjectMark({entry,selected=false}:{entry:InventoryObject;selected?:boolean}){
  const [x,z]=entry.points[0],color=colors[entry.category],stroke=selected?'#fbbf24':color
  return <g><title>{entry.name} · {entry.status}</title>{shapes[entry.category]==='point'?<g transform={`translate(${x} ${z}) rotate(${entry.rotation})`}>
    {entry.category==='tree'||entry.category==='palm'?<><circle r={Math.max(.9,entry.width/2)} fill={color} fillOpacity=".45" stroke={stroke} strokeWidth=".5"/><circle r=".6" fill="#243b32"/></>:<rect x={-Math.max(.8,entry.length/2)} y={-Math.max(.6,entry.width/2)} width={Math.max(1.6,entry.length)} height={Math.max(1.2,entry.width)} rx=".3" fill={color} stroke={stroke} strokeWidth=".5"/>}
    </g>:<path d={path(entry.points,shapes[entry.category]==='polygon')} fill={shapes[entry.category]==='polygon'?color:'none'} fillOpacity=".4" stroke={stroke} strokeWidth={selected?1.25:.8}/>}</g>
}
export function GeographicEditor(){
  const [inventory,setInventory]=useState<Inventory>(emptyInventory)
  const [image,setImage]=useState<string|null>(null)
  const [opacity,setOpacity]=useState(.65),[showBase,setShowBase]=useState(true)
  const [mode,setMode]=useState<'inspect'|'calibrate'|'draw'>('inspect')
  const [pixel,setPixel]=useState<XY|null>(null)
  const [category,setCategory]=useState<Category>('tree'),[vertices,setVertices]=useState<XY[]>([])
  const [draft,setDraft]=useState<InventoryObject|null>(null)
  const [message,setMessage]=useState('Importe uma referência autorizada ou consulte a planta OSM.')
  const [zoom,setZoom]=useState(1),[focus,setFocus]=useState<XY>([centerX,centerZ])
  const imageSequence=useRef(0)
  const ref=inventory.reference,calibration=ref?fitAffine(ref.controls):null
  const permitted=Boolean(ref?.source.trim()&&ref?.permission.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(ref.date))
  const width=(maxX-minX)/zoom,height=(maxZ-minZ)/zoom
  const view=`${focus[0]-width/2} ${focus[1]-height/2} ${width} ${height}`
  function referencePatch(patch:Partial<Reference>){setInventory(old=>old.reference?{...old,reference:{...old.reference,...patch}}:old)}
  function resetView(){setZoom(1);setFocus([centerX,centerZ])}
  async function openImage(e:ChangeEvent<HTMLInputElement>){
    const file=e.target.files?.[0];e.target.value=''
    if(!file)return
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024){setMessage('Use PNG, JPEG ou WebP de até 20 MB.');return}
    const token=++imageSequence.current
    try{
      const src=await readFile(file),dim=await dimensions(src)
      if(token!==imageSequence.current)return
      if(dim.width>20000||dim.height>20000)throw Error('Dimensão máxima: 20.000 pixels por eixo.')
      setImage(src);setPixel(null);setMode('inspect')
      setInventory(old=>{
        const same=old.reference?.filename===file.name&&old.reference.width===dim.width&&old.reference.height===dim.height
        return {...old,reference:same?old.reference:{filename:file.name,...dim,source:'',date:'',permission:'',controls:[]}}
      })
      setMessage('Imagem aberta localmente. Confirme fonte, data e autorização; depois calibre.')
    }catch(error){if(token===imageSequence.current)setMessage(String(error))}
  }
  function startDraft(points:XY[]){
    setDraft(draftObject(category,points,ref?.source??'',ref?.date??''))
    setVertices([]);setMode('inspect');setMessage('Preencha a proveniência e as medidas; salve o objeto como proposta.')
  }
  function onMap(e:MouseEvent<SVGSVGElement>){
    const p=point(e);if(!p||!inBounds(p))return
    if(mode==='calibrate'){
      if(!pixel||!ref||!permitted){setMessage('Escolha primeiro o ponto correspondente na foto e informe os metadados.');return}
      if(ref.controls.length>=100){setMessage('Limite de 100 pontos de controle.');return}
      referencePatch({controls:[...ref.controls,{pixel,world:p}]});setPixel(null);setMessage('Par registrado. Escolha o próximo ponto identificável na imagem.')
    }else if(mode==='draw'){
      if(shapes[category]==='point')startDraft([p])
      else setVertices(old=>[...old,p])
    }else{
      setFocus(p);setMessage(`X ${p[0].toFixed(2)} m · Z ${p[1].toFixed(2)} m`)
    }
  }
  function updateDraft(patch:Partial<InventoryObject>){setDraft(old=>old?{...old,...patch}:null)}
  function saveDraft(){
    if(!draft||!validObject(draft)){setMessage('Confira nome, geometria, data válida, fonte e medidas.');return}
    setInventory(old=>({...old,objects:[...old.objects.filter(o=>o.id!==draft.id),draft]}));setMessage('Objeto salvo no inventário de propostas. Exporte o JSON para preservar.');setDraft(null)
  }
  function exportJson(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(inventory,null,2)+'\n'],{type:'application/json'}))
    const a=document.createElement('a');a.href=url;a.download='praca-xv-inventario-v1.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
    setMessage('Inventário exportado; a imagem original não está incluída.')
  }
  async function importJson(e:ChangeEvent<HTMLInputElement>){
    const file=e.target.files?.[0];e.target.value=''
    if(!file)return
    if(file.size>15*1024*1024){setMessage('JSON acima de 15 MB.');return}
    try{const next=parseInventory(await file.text());imageSequence.current++;setInventory(next);setImage(null);setPixel(null);setDraft(null);setVertices([]);setMode('inspect');setMessage('Inventário importado. Reabra a mesma imagem original para visualizar a calibração.')}
    catch(error){setMessage(String(error))}
  }
  return <section className="geo-editor" aria-label="Editor geográfico">
    <header className="ge-header"><div><p className="ge-kicker">TREVVOS / RECONSTRUÇÃO V2.18.2</p><h1>Trevvos Geographic Editor</h1><p>Praça XV · inventário espacial de referência</p></div><nav><a href="/praca-xv-v2">Planta OSM</a><a href="/praca-xv-v2/explore">Voltar ao simulador</a></nav></header>
    <p className="ge-notice">Ambiente de propostas. A planta original é somente leitura; nenhum objeto entra no jogo automaticamente. Exporte seu trabalho antes de sair.</p>
    <div className="ge-top"><label className="ge-file">Abrir imagem local<input type="file" accept="image/png,image/jpeg,image/webp" onChange={openImage}/></label><label className="ge-file">Importar inventário<input type="file" accept=".json,application/json" onChange={importJson}/></label><button onClick={exportJson}>Exportar JSON</button><span>{inventory.objects.length} objetos propostos · {ref?.controls.length??0} pontos de controle</span></div>
    <div className="ge-layout">
      <div className="ge-main">
        {ref&&<section className="ge-panel"><h2>Referência local</h2><p>{ref.filename} · {ref.width} × {ref.height} px {image?'':'· imagem não anexada'}</p><div className="ge-fields"><label>Fonte / identificação<input value={ref.source} onChange={e=>referencePatch({source:e.target.value})}/></label><label>Data da referência<input type="date" value={ref.date} onChange={e=>referencePatch({date:e.target.value})}/></label><label>Licença / autorização<input value={ref.permission} onChange={e=>referencePatch({permission:e.target.value})} placeholder="Autoria própria ou autorização documentada"/></label></div>
          <p>Calibre com pelo menos 3 pontos não colineares; prefira 4 ou mais, distribuídos pela área. Clique na foto e depois no mesmo ponto na planta.</p>
          <div className="ge-actions"><button disabled={!image||!permitted} aria-pressed={mode==='calibrate'} onClick={()=>{setMode('calibrate');setVertices([]);setDraft(null);setPixel(null)}}>Calibrar imagem</button><button disabled={!ref.controls.length} onClick={()=>referencePatch({controls:ref.controls.slice(0,-1)})}>Remover último par</button><button onClick={()=>{referencePatch({controls:[]});setPixel(null)}}>Limpar calibração</button></div>
          {image&&<svg className="ge-reference" aria-label="Imagem de referência para calibração" viewBox={`0 0 ${ref.width} ${ref.height}`} onClick={e=>{if(mode!=='calibrate')return;const p=point(e);if(p&&p[0]>=0&&p[0]<=ref.width&&p[1]>=0&&p[1]<=ref.height){setPixel(p);setMessage('Agora clique na mesma referência na planta métrica.')}}}>
            <image href={image} width={ref.width} height={ref.height}/>
            {ref.controls.map((c,i)=><g key={i}><circle cx={c.pixel[0]} cy={c.pixel[1]} r={ref.width/110} fill="#f0b52d" stroke="#111" strokeWidth={ref.width/450}/><text x={c.pixel[0]+ref.width/85} y={c.pixel[1]} fontSize={ref.width/55} fill="#fff" stroke="#222" strokeWidth={ref.width/1000}>{i+1}</text></g>)}
            {pixel&&<circle cx={pixel[0]} cy={pixel[1]} r={ref.width/90} fill="none" stroke="#f5bf2a" strokeWidth={ref.width/350}/>}
          </svg>}
          <p aria-label="Resultado da calibração">{calibration?`Ajuste afim · RMS ${calibration.rms.toFixed(2)} m · erro máximo ${calibration.maxError.toFixed(2)} m${ref.controls.length===3?' · três pontos ajustam exatamente; adicione pontos independentes para conferir.':''}`:'Calibração pendente ou pontos colineares.'}</p>
          <label>Opacidade da referência <input type="range" min="0" max="1" step=".05" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/></label>
        </section>}
        <section className="ge-panel"><div className="ge-actions"><h2>Planta métrica</h2><button onClick={resetView}>Visão geral</button><button onClick={()=>setZoom(z=>Math.min(8,z*1.5))}>Aproximar</button><button onClick={()=>setZoom(z=>Math.max(1,z/1.5))}>Afastar</button><label><input type="checkbox" checked={showBase} onChange={e=>setShowBase(e.target.checked)}/> OSM</label></div>
          <svg aria-label="Planta editável da Praça XV" className="ge-map" viewBox={view} onClick={onMap}>
            <rect x={minX} y={minZ} width={maxX-minX} height={maxZ-minZ} fill="#e5e9df"/>
            {calibration&&image&&ref&&permitted&&<image href={image} width={ref.width} height={ref.height} transform={`matrix(${calibration.matrix.join(' ')})`} opacity={opacity}/>}
            {showBase&&survey.records.filter(r=>['plaza','building','garden','path','equipment','monument','tree'].includes(r.category)).map(r=><g key={r.id}><title>{r.name} · {r.id}</title>{r.type==='Point'?<circle cx={r.anchor[0]} cy={r.anchor[1]} r="1.3" fill={r.category==='tree'?'#378454':'#605482'} stroke="#fafafa" strokeWidth=".3"/>:<path d={r.paths.map(p=>path(p,r.type==='Polygon')).join(' ')} fill={r.type==='Polygon'?(r.category==='garden'?'#79a36a':r.category==='plaza'?'#c1cba0':'#777f79'):'none'} fillOpacity={r.category==='plaza'?.07:.25} stroke={r.category==='path'?'#77796c':'#58675c'} strokeWidth={r.category==='plaza'?.9:.45} fillRule="evenodd"/>}</g>)}
            {inventory.objects.filter(o=>o.id!==draft?.id).map(o=><ObjectMark key={o.id} entry={o}/>)}
            {draft&&<ObjectMark entry={draft} selected/>}
            {vertices.length>0&&<g><path d={path(vertices)} fill="none" stroke="#e19519" strokeWidth=".9"/>{vertices.map(([x,z],i)=><circle key={i} cx={x} cy={z} r=".7" fill="#e19519"/>)}</g>}
            {ref?.controls.map((c,i)=><g key={i}><circle cx={c.world[0]} cy={c.world[1]} r="1.2" fill="#f0b52d" stroke="#232a25" strokeWidth=".3"/><text x={c.world[0]+1.4} y={c.world[1]} fontSize="2.5" fill="#192b20">{i+1}</text></g>)}
          </svg><p>Norte ↑ · X leste / Z sul · metros · {mode==='calibrate'?'calibração':mode==='draw'?'desenho':'inspeção; clique para centralizar'}</p>
        </section>
      </div>
      <aside className="ge-panel ge-sidebar"><h2>Objetos</h2><div className="ge-categories">{categories.map(c=><button key={c} aria-pressed={category===c} onClick={()=>{setCategory(c);setVertices([])}}><span style={{background:colors[c]}}/>{labels[c]}</button>)}</div>
        <div className="ge-actions"><button onClick={()=>{setMode('draw');setVertices([]);setDraft(null);setMessage(shapes[category]==='point'?'Clique na posição do objeto.':'Clique em cada vértice e conclua a geometria.')}}>Desenhar {labels[category].toLowerCase()}</button><button onClick={()=>{setMode('inspect');setVertices([]);setPixel(null)}}>Cancelar desenho</button></div>
        {mode==='draw'&&shapes[category]!=='point'&&<div className="ge-actions"><button disabled={vertices.length<(shapes[category]==='polygon'?3:2)} onClick={()=>startDraft(vertices)}>Concluir geometria ({vertices.length})</button><button disabled={!vertices.length} onClick={()=>setVertices(v=>v.slice(0,-1))}>Desfazer ponto</button></div>}
        {draft&&<section className="ge-form"><h3>Editar proposta</h3><label>Nome<input value={draft.name} onChange={e=>updateDraft({name:e.target.value})}/></label>
          <details><summary>Coordenadas ({draft.points.length} pontos)</summary>{draft.points.map(([x,z],i)=><div className="ge-fields" key={i}><label>X {i+1}<input type="number" step=".01" value={x} onChange={e=>updateDraft({points:draft.points.map((p,j)=>j===i?[Number(e.target.value),p[1]]:p)})}/></label><label>Z {i+1}<input type="number" step=".01" value={z} onChange={e=>updateDraft({points:draft.points.map((p,j)=>j===i?[p[0],Number(e.target.value)]:p)})}/></label></div>)}</details>
          <div className="ge-fields">{([['width','Largura / diâmetro (m)'],['length','Comprimento (m)'],['height','Altura (m)'],['rotation','Rotação (°)'],['uncertainty','Incerteza (m)']] as const).map(([k,label])=><label key={k}>{label}<input type="number" step=".1" value={draft[k]} onChange={e=>updateDraft({[k]:Number(e.target.value)})}/></label>)}</div>
          <label>Fonte do objeto<input value={draft.source} onChange={e=>updateDraft({source:e.target.value})}/></label><label>Data de observação<input type="date" value={draft.date} onChange={e=>updateDraft({date:e.target.value})}/></label>
          <label>Estado<select value={draft.status} onChange={e=>updateDraft({status:e.target.value as InventoryObject['status']})}><option value="pending">Pendente</option><option value="observed">Observado</option><option value="estimated">Estimado</option></select></label>
          <label>Notas / evidência<textarea value={draft.notes} onChange={e=>updateDraft({notes:e.target.value})}/></label>
          <p>Medida 0 = desconhecida. Estado observado não equivale a aprovação para o jogo.</p>
          <div className="ge-actions"><button onClick={saveDraft}>Salvar proposta</button><button onClick={()=>setDraft(null)}>Descartar edição</button></div></section>}
        <h3>Inventário de propostas ({inventory.objects.length})</h3><div className="ge-list">{inventory.objects.map(o=><article key={o.id}><button onClick={()=>{setDraft({...o,points:o.points.map(p=>[...p] as XY)});setMode('inspect');setFocus(o.points[0])}}>{o.name} · {o.status}</button><button aria-label={`Excluir ${o.name}`} onClick={()=>{setInventory(old=>({...old,objects:old.objects.filter(v=>v.id!==o.id)}));if(draft?.id===o.id)setDraft(null)}}>Excluir</button></article>)}</div>
      </aside>
    </div>
    <p role="status" className="ge-status">{message}</p><footer>Base: OpenStreetMap contributors · ODbL 1.0. Imagens locais não são enviadas ao servidor nem incluídas no JSON. Não use material sem autorização de derivação.</footer>
  </section>
}
