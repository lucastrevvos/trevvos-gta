import {readFile,writeFile} from 'node:fs/promises'

function extractTerrain(source,survey){
  const dem=source.dem,step=dem.step;
  if(step!==4||!Number.isFinite(dem.originAltitude))throw Error('Invalid pinned DEM');
  const [west,north,east,south]=survey.bounds;
  const bounds=[Math.floor(west/step)*step,Math.floor(north/step)*step,Math.ceil(east/step)*step,Math.ceil(south/step)*step];
  const [minX,minZ,maxX,maxZ]=bounds,columns=(maxX-minX)/step+1,rows=(maxZ-minZ)/step+1;
  const heights=[];
  for(let z=minZ;z<=maxZ;z+=step)for(let x=minX;x<=maxX;x+=step){
    const h=dem.heights[`${x}:${z}`];
    if(!Number.isFinite(h))throw Error(`Missing elevation ${x}:${z}`);
    heights.push(h);
  }
  return {schema:1,source:dem.source,inputSha256:dem.inputSha256,origin:survey.origin,originAltitude:dem.originAltitude,step,bounds,columns,rows,heights};
}

const source=JSON.parse(await readFile(new URL('../geography/centro-source.json',import.meta.url),'utf8'))
const survey=JSON.parse(await readFile(new URL('../../src/features/praca-v2/survey.json',import.meta.url),'utf8'))
const path=new URL('../../src/features/praca-v2/terrain.json',import.meta.url)
const content=JSON.stringify(extractTerrain(source,survey),null,2)+'\n'
if(process.argv.includes('--check')){
  if(await readFile(path,'utf8')!==content)throw Error('V2 terrain drift')
  console.log('V2 terrain samples reproducible')
}else await writeFile(path,content)
