import {pedestrianClear,type PedestrianSupport} from '../graphics-lab/pedestrianGraph'
import type {Point} from '../graphics-lab/geography'
import {clipSegment} from './terrainModel'
import survey from './survey.json'

export const MISSION_SAVE_KEY='trevvos.praca-xv.missions.v1'
export const missionDefinitions=[
  {id:'figueira',title:'Conheça a Figueira',description:'Visite a Figueira Centenária.',xp:100,landmarks:['node/5711754286']},
  {id:'memorias',title:'Memórias da praça',description:'Passe pelos monumentos de Cruz e Sousa e Victor Meirelles.',xp:150,landmarks:['node/6310957845','node/6310957846']},
  {id:'patrimonio',title:'Rota do patrimônio',description:'Visite o entorno do Palácio Cruz e Sousa e da Catedral Metropolitana.',xp:250,landmarks:['way/150819853','way/131337293']}
] as const
export type MissionTarget=Point&{id:string;name:string;source:string}
export type Mission={id:string;title:string;description:string;xp:number;targets:MissionTarget[]}
export type MissionSnapshot={available:{id:string;title:string;description:string;xp:number;steps:number;completed:boolean}[];xp:number;level:number;completed:number;active:{id:string;title:string;step:number;total:number;target:MissionTarget;distance:number}|null;message:string;saved:boolean}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export function buildMissions(support:PedestrianSupport):Mission[]{
  // Candidate arrival points on mapped public paths, not inside a landmark.
  const candidates:{p:Point;source:string}[]=[]
  for(const r of survey.records){
    const t=r.tags as Record<string,string|undefined>
    if(r.type!=='LineString'||!['footway','path','pedestrian'].includes(t.highway??'')||['no','private'].includes(t.access??'')||['no','private'].includes(t.foot??'')||t.indoor==='yes')continue
    for(const line of r.paths)for(let i=1;i<line.length;i++){
      const pair=clipSegment(line[i-1],line[i]);if(!pair)continue
      const [a,b]=pair,n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2))
      for(let j=0;j<=n;j++)candidates.push({p:{x:a[0]+(b[0]-a[0])*j/n,z:a[1]+(b[1]-a[1])*j/n},source:r.id})
    }
  }
  return missionDefinitions.flatMap(m=>{
    const targets:MissionTarget[]=[]
    for(const id of m.landmarks){
      const r=survey.records.find(r=>r.id===id)
      if(!r)return []
      const anchor={x:r.anchor[0],z:r.anchor[1]}
      const candidate=candidates.filter(c=>dist(c.p,anchor)<=40&&targets.every(t=>dist(c.p,t)>5)).sort((a,b)=>dist(a.p,anchor)-dist(b.p,anchor)).find(c=>pedestrianClear(c.p,c.p,support)&&candidates.some(other=>other.source===c.source&&dist(c.p,other.p)>.8&&dist(c.p,other.p)<=2.1&&pedestrianClear(c.p,other.p,support)))
      if(!candidate)return []
      targets.push({id,name:r.name,...candidate.p,source:candidate.source})
    }
    return [{id:m.id,title:m.title,description:m.description,xp:m.xp,targets}]
  })
}
type SaveStore=Pick<Storage,'getItem'|'setItem'>
export function readMissionProgress(raw:string|null){
  try{
    const value=JSON.parse(raw??'null')
    if(value?.version!==1||!Array.isArray(value.completed))return []
    return [...new Set<string>(value.completed.filter((id:unknown)=>typeof id==='string'&&missionDefinitions.some(m=>m.id===id)))]
  }catch{return []}
}
export function createMissionSession(missions:Mission[],store?:SaveStore){
  let saved=!!store,completed:string[]=[]
  try{completed=readMissionProgress(store?.getItem(MISSION_SAVE_KEY)??null)}catch{saved=false}
  let active:Mission|undefined,step=0,message='Escolha uma missão ou explore livremente.',hold=0
  function persist(){
    try{store?.setItem(MISSION_SAVE_KEY,JSON.stringify({version:1,completed}));saved=!!store}catch{saved=false}
  }
  return {
    start(id:string){
      const m=missions.find(m=>m.id===id)
      if(!m||active||completed.includes(id))return false
      active=m;step=0;hold=0;message='Missão iniciada. Siga o marcador e chegue a pé.';return true
    },
    cancel(){if(active){active=undefined;step=0;hold=0;message='Missão cancelada. Explore livremente.'}},
    update(player:Point&{speed:number;grounded:boolean},mode:string,dt:number){
      if(!active||!Number.isFinite(dt)||dt<=0)return
      const target=active.targets[step]
      if(mode!=='foot'||!player.grounded||player.speed>.6||dist(player,target)>2.5){hold=0;return}
      hold+=Math.min(dt,.2)
      if(hold<.5)return
      hold=0;step++
      if(step===active.targets.length){
        completed=[...new Set([...completed,active.id])]
        message='Missão concluída! +'+active.xp+' XP.'
        active=undefined;step=0;persist()
      }else message='Destino visitado. Siga para o próximo ponto.'
    },
    target:()=>active?.targets[step],
    snapshot(player:Point):MissionSnapshot{
      const xp=missionDefinitions.filter(m=>completed.includes(m.id)).reduce((n,m)=>n+m.xp,0)
      return {available:missions.map(m=>({id:m.id,title:m.title,description:m.description,xp:m.xp,steps:m.targets.length,completed:completed.includes(m.id)})),xp,level:1+Math.floor(xp/150),completed:completed.length,active:active?{id:active.id,title:active.title,step:step+1,total:active.targets.length,target:active.targets[step],distance:dist(player,active.targets[step])}:null,message,saved}
    }
  }
}
