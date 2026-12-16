import survey from './survey.json'

export type XY=[number,number]
export type ControlPoint={pixel:XY;world:XY}
export type Calibration={matrix:[number,number,number,number,number,number];rms:number;maxError:number}
export const categories=['tree','palm','garden','fence','bench','lamp','bin'] as const
export type Category=typeof categories[number]
export const labels:Record<Category,string>={tree:'Árvore',palm:'Palmeira',garden:'Canteiro',fence:'Grade / cerca',bench:'Banco',lamp:'Poste',bin:'Lixeira'}
export const shapes:Record<Category,'point'|'line'|'polygon'>={tree:'point',palm:'point',garden:'polygon',fence:'line',bench:'point',lamp:'point',bin:'point'}
export type Reference={filename:string;width:number;height:number;source:string;date:string;permission:string;controls:ControlPoint[]}
export type InventoryObject={id:string;category:Category;name:string;points:XY[];width:number;length:number;height:number;rotation:number;source:string;date:string;uncertainty:number;status:'observed'|'estimated'|'pending';notes:string}
export type Inventory={schema:1;origin:number[];bounds:number[];reference:Reference|null;objects:InventoryObject[]}
export const emptyInventory=():Inventory=>({schema:1,origin:[...survey.origin],bounds:[...survey.bounds],reference:null,objects:[]})
export function inBounds([x,z]:XY){
  const [a,b,c,d]=survey.bounds
  return Number.isFinite(x)&&Number.isFinite(z)&&x>=a&&x<=c&&z>=b&&z<=d
}
export function fitAffine(points:ControlPoint[]):Calibration|null{
  if(points.length<3||points.some(p=>[...p.pixel,...p.world].some(v=>!Number.isFinite(v))))return null
  const n=points.length
  const mean=(key:'pixel'|'world',axis:number)=>points.reduce((s,p)=>s+p[key][axis],0)/n
  const u=mean('pixel',0),v=mean('pixel',1),x=mean('world',0),z=mean('world',1)
  let uu=0,uv=0,vv=0,ux=0,vx=0,uz=0,vz=0
  for(const p of points){
    const U=p.pixel[0]-u,V=p.pixel[1]-v,X=p.world[0]-x,Z=p.world[1]-z
    uu+=U*U;uv+=U*V;vv+=V*V;ux+=U*X;vx+=V*X;uz+=U*Z;vz+=V*Z
  }
  const det=uu*vv-uv*uv
  if(!Number.isFinite(det)||det<=1e-9*Math.max(1,uu*vv))return null
  const a=(vv*ux-uv*vx)/det,c=(uu*vx-uv*ux)/det,b=(vv*uz-uv*vz)/det,d=(uu*vz-uv*uz)/det
  const matrix:Calibration['matrix']=[a,b,c,d,x-a*u-c*v,z-b*u-d*v]
  if(matrix.some(k=>!Number.isFinite(k))||Math.abs(a*d-b*c)<1e-10)return null
  const errors=points.map(p=>{const q=transformPixel(matrix,p.pixel);return Math.hypot(q[0]-p.world[0],q[1]-p.world[1])})
  return {matrix,rms:Math.sqrt(errors.reduce((s,e)=>s+e*e,0)/n),maxError:Math.max(...errors)}
}
export function transformPixel([a,b,c,d,e,f]:Calibration['matrix'],[u,v]:XY):XY{return [a*u+c*v+e,b*u+d*v+f]}
const object=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v)
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)
const pair=(v:unknown):v is XY=>Array.isArray(v)&&v.length===2&&v.every(finite)
const str=(v:unknown):v is string=>typeof v==='string'&&v.length<=2000
const nonempty=(v:unknown):v is string=>str(v)&&v.trim().length>0
const date=(v:unknown):v is string=>str(v)&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
const num=(v:unknown,min:number,max:number)=>finite(v)&&v>=min&&v<=max
const same=(v:unknown,expected:number[])=>Array.isArray(v)&&v.length===expected.length&&v.every((x,i)=>x===expected[i])
export function validReference(v:unknown):v is Reference{
  if(!object(v)||!nonempty(v.filename)||!num(v.width,1,20000)||!num(v.height,1,20000)||!str(v.source)||!str(v.date)||!str(v.permission)||!Array.isArray(v.controls)||v.controls.length>100)return false
  if(!Number.isInteger(v.width)||!Number.isInteger(v.height))return false
  const w=v.width as number,h=v.height as number
  return v.controls.every(p=>object(p)&&pair(p.pixel)&&pair(p.world)&&p.pixel[0]>=0&&p.pixel[0]<=w&&p.pixel[1]>=0&&p.pixel[1]<=h&&inBounds(p.world))
}
export function validObject(v:unknown):v is InventoryObject{
  if(!object(v)||!nonempty(v.id)||!categories.includes(v.category as Category)||!nonempty(v.name)||!Array.isArray(v.points)||v.points.length>1000||!v.points.every(p=>pair(p)&&inBounds(p)))return false
  const shape=shapes[v.category as Category],n=v.points.length
  if(shape==='point'?n!==1:shape==='line'?n<2:n<3)return false
  if(new Set(v.points.map(p=>p.join(','))).size!==n)return false
  if(shape==='polygon'){
    const area=Math.abs(v.points.reduce((s,p,i)=>{const q=v.points as XY[];const b=q[(i+1)%n];return s+p[0]*b[1]-p[1]*b[0]},0))/2
    if(area<.01)return false
  }
  return num(v.width,0,200)&&num(v.length,0,200)&&num(v.height,0,100)&&num(v.rotation,-360,360)&&num(v.uncertainty,0,1000)&&['observed','estimated','pending'].includes(String(v.status))&&nonempty(v.source)&&date(v.date)&&str(v.notes)
}
export function parseInventory(raw:string):Inventory{
  const v:unknown=JSON.parse(raw)
  if(!object(v)||v.schema!==1||!same(v.origin,survey.origin)||!same(v.bounds,survey.bounds)||!(v.reference===null||validReference(v.reference))||!Array.isArray(v.objects)||v.objects.length>5000||!v.objects.every(validObject)||new Set(v.objects.map(o=>o.id)).size!==v.objects.length)throw Error('Inventário inválido ou de outro sistema de coordenadas.')
  return v as Inventory
}
export function draftObject(category:Category,points:XY[],source:string,date:string):InventoryObject{
  return {id:crypto.randomUUID(),category,name:labels[category],points,width:0,length:0,height:0,rotation:0,source,date,uncertainty:5,status:'pending',notes:''}
}
