import { readFile, writeFile } from 'node:fs/promises'

function intersectsPlaza(paths,type,boundary){
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const on=(a,b,p)=>Math.abs(cross(a,b,p))<1e-8&&p[0]>=Math.min(a[0],b[0])-1e-8&&p[0]<=Math.max(a[0],b[0])+1e-8&&p[1]>=Math.min(a[1],b[1])-1e-8&&p[1]<=Math.max(a[1],b[1])+1e-8;
  const segments=(r)=>r.slice(1).map((b,i)=>[r[i],b]);
  const inRing=(p,r)=>{
    if(segments(r).some(([a,b])=>on(a,b,p)))return true;
    let hit=false;
    for(let i=1;i<r.length;i++){
      const a=r[i-1],b=r[i];
      if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
    }
    return hit;
  };
  const intersects=(a,b,c,d)=>{
    const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);
    return on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)||((x>0)!==(y>0)&&(z>0)!==(w>0));
  };
  if(paths.flat().some(p=>inRing(p,boundary)))return true;
  if(type==='Point')return false;
  if(paths.some(r=>segments(r).some(([a,b])=>segments(boundary).some(([c,d])=>intersects(a,b,c,d)))))return true;
  return type==='Polygon'&&inRing(boundary[0],paths[0])&&!paths.slice(1).some(r=>inRing(boundary[0],r));
}

function asGeoJSON(survey){
  return {type:'FeatureCollection',name:'Praça XV — recorte de conferência Trevvos V2',attribution:'© OpenStreetMap contributors',license:survey.license,source:survey.source,capturedAt:survey.capturedAt,features:survey.records.map(r=>({type:'Feature',id:r.id,geometry:{type:r.type,coordinates:r.geometry},properties:{name:r.name,category:r.category,osm_id:r.id,osm_version:r.version,intersects_plaza:r.inside,source_status:'OSM snapshot; field verification pending',tags:r.tags}}))};
}

function buildSurvey(source) {
  const geo=source.geography, [lon,lat]=geo.origin, rad=Math.PI/180, e2=6.69437999014e-3, s=Math.sin(lat*rad), d=Math.sqrt(1-e2*s*s);
  const sx=6378137/d*Math.cos(lat*rad)*rad, sz=6378137*(1-e2)/(d*d*d)*rad;
  const local=([x,y])=>[(x-lon)*sx,-(y-lat)*sz].map(v=>Number(v.toFixed(4)));
  const plazaId="way/130549883", plaza=geo.features.find(f=>f.id===plazaId);
  if(!plaza||plaza.geometry.type!=="Polygon") throw new Error("Missing pinned Praça XV polygon");
  const boundary=plaza.geometry.coordinates[0].map(local);
  const bounds=[Math.floor(Math.min(...boundary.map(p=>p[0]))-35),Math.floor(Math.min(...boundary.map(p=>p[1]))-80),Math.ceil(Math.max(...boundary.map(p=>p[0]))+35),Math.ceil(Math.max(...boundary.map(p=>p[1]))+30)];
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
    records.push({id:f.id,version:f.version,category,name:t.name||({"plaza":"Praça XV",equipment:"Equipamento",monument:"Monumento",tree:"Árvore",furniture:"Mobiliário",fair:"Área de feira",garden:"Área verde",building:"Edificação",path:t.highway==="steps"?"Degraus":"Via / caminho"})[category],type:g.type,geometry:g.coordinates,paths,anchor,inside:intersectsPlaza(paths,g.type,boundary),tags:t});
  }
  records.sort((a,b)=>a.id.localeCompare(b.id,"en"));
  const polygonArea=Math.abs(boundary.reduce((v,a,i)=>{const b=boundary[(i+1)%boundary.length];return v+a[0]*b[1]-b[0]*a[1]},0)/2);
  return {schema:1,source:geo.source,capturedAt:geo.capturedAt,license:geo.license,origin:geo.origin,bounds,plazaId,areaM2:Math.round(polygonArea),records};
}

const source = JSON.parse(await readFile(new URL('../geography/centro-source.json', import.meta.url), 'utf8'))
const survey = buildSurvey(source)
const outputs = [
  [new URL('../../src/features/praca-v2/survey.json', import.meta.url), survey],
  [new URL('../../public/data/praca-xv-v2.geojson', import.meta.url), asGeoJSON(survey)]
]
for (const [output, value] of outputs) {
  const result = JSON.stringify(value, null, 2) + '\n'
  if (process.argv.includes('--check')) {
    if (await readFile(output, 'utf8') !== result) throw new Error('Praça XV V2 survey drift: ' + output.pathname)
  } else await writeFile(output, result)
}
if (process.argv.includes('--check')) console.log('Praça XV V2 survey and GeoJSON reproducible')
