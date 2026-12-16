import { readFile, writeFile } from 'node:fs/promises'

function buildSurvey(source) {
  const geo=source.geography, [lon,lat]=geo.origin, rad=Math.PI/180, e2=6.69437999014e-3, s=Math.sin(lat*rad), d=Math.sqrt(1-e2*s*s);
  const sx=6378137/d*Math.cos(lat*rad)*rad, sz=6378137*(1-e2)/(d*d*d)*rad;
  const local=([x,y])=>[(x-lon)*sx,-(y-lat)*sz].map(v=>Number(v.toFixed(4)));
  const plazaId="way/130549883", plaza=geo.features.find(f=>f.id===plazaId);
  if(!plaza||plaza.geometry.type!=="Polygon") throw new Error("Missing pinned Praça XV polygon");
  const boundary=plaza.geometry.coordinates[0].map(local);
  const bounds=[Math.floor(Math.min(...boundary.map(p=>p[0]))-35),Math.floor(Math.min(...boundary.map(p=>p[1]))-80),Math.ceil(Math.max(...boundary.map(p=>p[0]))+35),Math.ceil(Math.max(...boundary.map(p=>p[1]))+30)];
  const inside=(p,ring)=>{let result=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])result=!result;}return result;};
  const equipment=new Set(["way/673893585","way/673893584","way/985862702"]);
  const records=[];
  for(const f of geo.features){
    const t=f.tags,g=f.geometry;
    const category=f.id===plazaId?"plaza":equipment.has(f.id)?"equipment":t.historic==="memorial"||t.historic==="monument"?"monument":t.natural==="tree"?"tree":t.amenity==="bench"||t.highway==="street_lamp"||t.amenity==="waste_basket"?"furniture":f.id==="way/673890683"?"fair":t.leisure==="garden"||t.landuse==="grass"||t.natural==="grassland"?"garden":t.building||t["building:part"]?"building":t.highway&&!["construction","proposed"].includes(t.highway)?"path":null;
    if(!category)continue;
    const groups=g.type==="Point"?[[g.coordinates]]:g.type==="LineString"?[g.coordinates]:g.coordinates;
    const paths=groups.map(r=>r.map(local)), pts=paths.flat();
    const minX=Math.min(...pts.map(p=>p[0])),maxX=Math.max(...pts.map(p=>p[0])),minZ=Math.min(...pts.map(p=>p[1])),maxZ=Math.max(...pts.map(p=>p[1]));
    if(maxX<bounds[0]||maxZ<bounds[1]||minX>bounds[2]||minZ>bounds[3])continue;
    const anchor=[(minX+maxX)/2,(minZ+maxZ)/2].map(v=>Number(v.toFixed(4)));
    records.push({id:f.id,version:f.version,category,name:t.name||({"plaza":"Praça XV",equipment:"Equipamento",monument:"Monumento",tree:"Árvore",furniture:"Mobiliário",fair:"Área de feira",garden:"Área verde",building:"Edificação",path:t.highway==="steps"?"Degraus":"Via / caminho"})[category],type:g.type,geometry:g.coordinates,paths,anchor,inside:pts.some(p=>inside(p,boundary))||f.id===plazaId,tags:t});
  }
  records.sort((a,b)=>a.id.localeCompare(b.id,"en"));
  const polygonArea=Math.abs(boundary.reduce((v,a,i)=>{const b=boundary[(i+1)%boundary.length];return v+a[0]*b[1]-b[0]*a[1]},0)/2);
  return {schema:1,source:geo.source,capturedAt:geo.capturedAt,license:geo.license,origin:geo.origin,bounds,plazaId,areaM2:Math.round(polygonArea),records};
}

const source = JSON.parse(await readFile(new URL('../geography/centro-source.json', import.meta.url), 'utf8'))
const result = JSON.stringify(buildSurvey(source), null, 2) + '\n'
const output = new URL('../../src/features/praca-v2/survey.json', import.meta.url)
if (process.argv.includes('--check')) {
  if (await readFile(output, 'utf8') !== result) throw new Error('Praça XV V2 survey drift; regenerate explicitly')
  console.log('Praça XV V2 survey reproducible')
} else await writeFile(output, result)
