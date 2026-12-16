import type {MissionSnapshot} from './missions'

export function MissionPanel({mission,ready,onStart,onCancel,onFocus}:{mission?:MissionSnapshot;ready:boolean;onStart:(id:string)=>void;onCancel:()=>void;onFocus:()=>void}){
  if(!mission)return null
  return <section className="v2-detail" aria-label="Missões da Praça XV">
    <h3>Missões · Summer Floripa</h3>
    <p>Nível <output aria-label="Nível do jogador">{mission.level}</output> · <output aria-label="XP do jogador">{mission.xp}</output> XP · {mission.completed} concluídas</p>
    <p role="status">{mission.message}</p>
    {mission.active?<><strong>{mission.active.title} · {mission.active.step}/{mission.active.total}</strong><p>Destino: {mission.active.target.name} · <output aria-label="Distância da missão">{Math.round(mission.active.distance)}</output> m em linha reta.</p><p>Chegue a pé, pare dentro do marcador dourado por meio segundo.</p><button type="button" onClick={onFocus} disabled={!ready}>Voltar à missão</button> <button type="button" onClick={onCancel}>Cancelar missão</button></>:mission.available.map(m=><div key={m.id}><p><strong>{m.title}</strong> · {m.xp} XP<br/>{m.description} ({m.steps} {m.steps===1?'destino':'destinos'})</p><button type="button" disabled={!ready||m.completed} onClick={()=>onStart(m.id)}>{m.completed?'Concluída: ':'Iniciar: '}{m.title}</button></div>)}
    <small>{mission.saved?'Conclusões salvas neste navegador.':'Progresso somente nesta sessão.'} XP fictício, sem valor financeiro.</small>
  </section>
}
