import {useState,useMemo,type ChangeEvent} from 'react'
import {parseInventory,labels,type InventoryObject} from './editorModel'
import {reviewLandscape} from './landscapePreview'

export function LandscapeReviewPanel({onChange}:{onChange:(objects:InventoryObject[])=>void}){
  const [objects,setObjects]=useState<InventoryObject[]>([])
  const [selected,setSelected]=useState<string[]>([])
  const [visible,setVisible]=useState(true)
  const [message,setMessage]=useState('Nenhum objeto de levantamento complementar foi importado.')
  const reviews=useMemo(()=>objects.map(o=>({o,...reviewLandscape(o)})),[objects])
  async function importFile(e:ChangeEvent<HTMLInputElement>){
    const file=e.target.files?.[0];e.target.value=''
    if(!file)return
    try{
      if(file.size>15*1024*1024)throw Error('Inventário acima de 15 MB.')
      const inv=parseInventory(await file.text())
      const candidates=inv.objects.filter(o=>['garden','fence','tree','palm','bench','lamp','bin'].includes(o.category))
      setObjects(candidates);setSelected([]);onChange([])
      setMessage(candidates.length+' propostas importadas. Confira cada fonte e marque somente as que deseja inspecionar.')
    }catch(error){setMessage(String(error))}
  }
  function select(id:string,checked:boolean){
    const next=checked?[...selected,id]:selected.filter(v=>v!==id)
    if(next.length>40){setMessage('Limite de 40 objetos simultâneos na inspeção.');return}
    setSelected(next);onChange(visible?objects.filter(o=>next.includes(o.id)):[])
  }
  return <section className="v2-detail" aria-label="Revisão de paisagismo">
    <h2>V2.18.5 · Paisagismo e mobiliário</h2>
    <p>Inspeção local, sem colisores e sem publicação no jogo. Nenhuma posição foi criada automaticamente. Estado observado é declarado pelo autor, não verificado pelo editor. Para árvores, informe o diâmetro da copa no campo largura e a altura total. Para mobiliário, informe largura, comprimento, altura e orientação. Fontes de terceiros exigem autorização.</p>
    <label>Importar paisagismo (JSON)<input type="file" accept=".json,application/json" onChange={importFile}/></label>
    <p role="status">{message}</p>
    <p><output aria-label="Propostas de paisagismo selecionadas">{selected.length}</output> selecionadas · {reviews.filter(r=>r.eligible).length} elegíveis · {reviews.length} propostas</p>
    <label className="v2-inline"><input type="checkbox" checked={visible} onChange={e=>{const show=e.target.checked;setVisible(show);onChange(show?objects.filter(o=>selected.includes(o.id)):[])}}/> Mostrar paisagismo proposto</label>
    <div className="v2-list">{reviews.map(({o,eligible,errors,warnings})=><article key={o.id} style={{padding:8,borderBottom:'1px solid #809080'}}>
      <label className="v2-inline"><input type="checkbox" checked={selected.includes(o.id)} disabled={!eligible} onChange={e=>select(o.id,e.target.checked)}/>{o.name} · {o.category==='fence'?'Grade':labels[o.category]}</label>
      <small>{o.source} · {o.date} · incerteza {o.uncertainty} m</small>
      {['bench','lamp','bin'].includes(o.category)&&objects.some(other=>other.id!==o.id&&other.category===o.category&&Math.hypot(other.points[0][0]-o.points[0][0],other.points[0][1]-o.points[0][1])<Math.max(1,Math.min(3,o.uncertainty)))&&<p>Revisar: possível duplicidade no inventário importado.</p>}{errors.map(s=><p key={s}>Bloqueio: {s}</p>)}{warnings.map(s=><p key={s}>Revisar: {s}</p>)}
    </article>)}</div>
    <p><a href="/praca-xv-v2/editor">Desenhar propostas no editor geográfico</a></p>
  </section>
}
