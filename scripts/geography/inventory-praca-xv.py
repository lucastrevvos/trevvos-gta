"""Offline inventory only: no scenery generation, network or invented furniture."""
import hashlib
import json
import math
import sys
from pathlib import Path
from html import escape

source_path = Path('scripts/geography/centro-source.json')
source = json.loads(source_path.read_text(encoding='utf-8'))
notes = json.loads(Path('scripts/geography/praca-xv-references.json').read_text(encoding='utf-8'))
features = source['geography']['features']
plaza = next(f for f in features if f['id'] == 'way/130549883')
ring = plaza['geometry']['coordinates'][0]
lat = math.radians(source['geography']['origin'][1])
d = math.sqrt(1 - 0.00669437999014 * math.sin(lat) ** 2)
east = 6378137 / d * math.cos(lat) * math.pi / 180
north = 6378137 * (1 - 0.00669437999014) / d**3 * math.pi / 180
origin = source['geography']['origin']

def local(p):
    return ((p[0] - origin[0]) * east, -(p[1] - origin[1]) * north)

def points(g):
    return [g['coordinates']] if g['type'] == 'Point' else g['coordinates'] if g['type'] == 'LineString' else [p for r in g['coordinates'] for p in r]

def center(g):
    ps = points(g)
    return [(min(p[i] for p in ps) + max(p[i] for p in ps)) / 2 for i in [0, 1]]

def inside(p):
    result = False
    for a, b in zip(ring[:-1], ring[1:]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0]-a[0]) * (p[1]-a[1]) / (b[1]-a[1]) + a[0]:
            result = not result
    return result

def kind(f):
    t = f['tags']
    if f['id'] in notes['equipment']: return 'equipamento'
    if f['id'] == plaza['id']: return 'praça/piso'
    if t.get('natural') == 'tree': return 'árvore'
    if t.get('memorial') == 'bust': return 'busto'
    if t.get('historic') in ['monument', 'memorial'] or t.get('tourism') == 'artwork': return 'monumento'
    if t.get('barrier'): return 'grade/murete'
    if t.get('highway') == 'steps': return 'degraus'
    if t.get('highway') in ['footway', 'path', 'pedestrian', 'crossing']: return 'acesso/caminho'
    if t.get('amenity') == 'bench': return 'banco'
    if t.get('amenity') == 'waste_basket': return 'lixeira'
    if t.get('highway') in ['street_lamp', 'traffic_signals']: return 'iluminação/sinalização'
    if t.get('landuse') in ['grass', 'flowerbed'] or t.get('leisure') == 'garden': return 'canteiro'
    if 'Feira' in t.get('name', ''): return 'feira temporária'
    return 'entorno'

explicit = set(notes['equipment']) | {plaza['id'], 'way/673890683', 'way/673893583', 'way/131337293', 'way/150819853'}
elements = []
for f in sorted(features, key=lambda f: f['id']):
    if f['id'] not in explicit and not inside(center(f['geometry'])): continue
    t = f['tags']; k = kind(f); spec = notes['equipment'].get(f['id'])
    if k == 'entorno' and f['id'] not in explicit: continue
    dimensions = {'known': None, 'estimate': None, 'source': 'sem levantamento dimensional'}
    if f['geometry']['type'] == 'Polygon':
        ps = [local(p) for p in f['geometry']['coordinates'][0]]
        edges = [math.dist(a, b) for a,b in zip(ps[:-1],ps[1:])]
        area = abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(ps[:-1],ps[1:])))/2
        dimensions.update({'footprintAreaM2': round(area, 3), 'edgeLengthsM': [round(v,3) for v in edges], 'source': 'cálculo métrico sobre footprint OSM, sem precisão cadastral certificada'})
    if spec: dimensions['estimate'] = {'heightM': spec['heightEstimateMeters'], 'uncertaintyM': spec['heightUncertaintyMeters'], 'source': 'comparação visual, não medida em campo'}
    game = 'sem modelo específico'
    if (f['geometry']['type'] == 'Point' and (t.get('natural') == 'tree' or t.get('historic') in ['memorial','monument'] or t.get('amenity') == 'bench' or t.get('highway') == 'street_lamp')) or (f['geometry']['type'] == 'LineString' and t.get('highway')) or (f['geometry']['type'] == 'Polygon' and (t.get('leisure') == 'park' or t.get('landuse') == 'grass')): game = 'genérico'
    if f['id'] in ['node/5711754286','way/131337293','way/150819853']: game = 'específico procedural aproximado existente'
    elements.append({'id':f['id'],'name':spec['name'] if spec else t.get('name',k),'type':k,'geometry':f['geometry'],'coordinate':center(f['geometry']),'geometrySource': 'OSM snapshot 2026-12-12', 'version':f['version'], 'permanence':'temporário; área mapeada, arranjo variável' if k == 'feira temporária' else 'fixo no snapshot; presença atual não vistoriada', 'dimensions':dimensions,'references':spec['references'] if spec else ['osm'],'visual':spec['visual'] if spec else 'Aparência específica não levantada nesta entrega.', 'gameBefore':'genérico 9 m, fachada/telhado aleatórios' if spec else game,'gameNow':spec['status'] if spec else game,'implementation': 'implemented-exterior' if spec else 'inventory-only','nextTask':'homologação visual e fotos atuais' if spec else 'pesquisar/vistoriar antes de modelar; fora da #51','confidence':{'geometry':'registro OSM, sem precisão cadastral','visual':spec['visualConfidence'] if spec else 'não verificada','currentState':'sem vistoria atual'}})

for key, label, ref, state in [
    ('benches','Bancos', 'bank-photo','tipo visível; posições individuais não levantadas'),
    ('lamps','Postes ornamentais','bank-photo','tipo visível; posições individuais não levantadas'),
    ('railings','Grades e muretes de canteiros','bank-photo','tipo visível; trechos individuais não levantados'),
    ('flowerbeds','Canteiros e jardins','bank-photo','vegetação visível; limites individuais dos canteiros não levantados'),
    ('mosaics','Mosaicos e pavimentos','bank-photo','visíveis; desenho exato e autoria não levantados'),
    ('bins','Lixeiras','osm','posição e presença específicas não confirmadas'),
    ('fountain','Chafariz na Praça XV','osm','não confirmado; não confundir com chafariz do entorno/Miramar'),
    ('bandstand','Coreto/pergolados','osm','estado atual e localização não confirmados'),
    ('stalls','Barracas e feira','fairs','temporárias; não presumir layout ou agenda atuais'),
    ('signs','Sinalização e acessibilidade','osm','levantamento de placas, rampas e degraus incompleto')]:
    elements.append({'id':'survey/'+key,'name':label,'type':'lacuna do levantamento','geometry':None,'coordinate':None,'geometrySource':None,'permanence':'temporário' if key=='stalls' else 'não determinado por item','dimensions':{'known':None,'estimate':None},'references':[ref],'visual':state,'gameBefore':'distribuição genérica/artística; não equivale a inventário real','gameNow':'inalterado','implementation':'pending-survey','nextTask':'confirmar presença, posições e fotografias; não implementar nesta issue','confidence':{'geometry':'desconhecida','visual':state,'currentState':'não certificado'}})

result={'schema':1,'scope':plaza['id'],'accessed':notes['accessed'],'sourceSha256':hashlib.sha256(source_path.read_bytes()).hexdigest(),'license':'Base derivada OSM/ODbL-1.0; observações originais MIT; fotografias só por links, direitos separados. Não é levantamento certificado/exaustivo.','references':notes['references'],'elements':elements}
out=Path('docs/graphics-lab/praca-xv');out.mkdir(parents=True,exist_ok=True)
check='--check' in sys.argv
def save(name,text):
    path=out/name
    data=text.encode('utf-8')
    if check:
        if path.read_bytes()!=data: raise ValueError('Inventário não reproduzível: '+name)
    else: path.write_bytes(data)
save('inventory.json',json.dumps(result,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
ps=[local(p) for p in ring];x0=min(p[0] for p in ps)-25;z0=min(p[1] for p in ps)-25
width=max(p[0] for p in ps)-x0+25;height=max(p[1] for p in ps)-z0+25
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.3f} {z0:.3f} {width:.3f} {height:.3f}" role="img" aria-label="Inventário georreferenciado da Praça XV; norte acima">',f'<rect x="{x0}" y="{z0}" width="{width}" height="{height}" fill="#edf2e6"/>']
for el in sorted(elements,key=lambda e: e['type']!='praça/piso'):
    g=el['geometry']
    if not g: continue
    color='#b05b2f' if el['implementation']=='implemented-exterior' else '#60836b' if el['type']=='árvore' else '#6d8092'
    if g['type']=='Point':
        x,z=local(g['coordinates']);svg.append(f'<circle cx="{x:.3f}" cy="{z:.3f}" r="1.1" fill="{color}"><title>{escape(el["name"])}</title></circle>')
    else:
        seq=g['coordinates'][0] if g['type']=='Polygon' else g['coordinates'];pts=' '.join(f'{local(p)[0]:.3f},{local(p)[1]:.3f}' for p in seq)
        svg.append(f'<polyline points="{pts}" fill="{color if g["type"]=="Polygon" else "none"}" fill-opacity="0.23" stroke="{color}" stroke-width="0.5"><title>{escape(el["name"])}</title></polyline>')
    if el['id'] in notes['equipment']:
        x,z=local(el['coordinate']);n=list(notes['equipment']).index(el['id'])+1;svg.append(f'<text x="{x:.3f}" y="{z:.3f}" font-size="4" fill="#512d19">{n}</text>')
svg += [f'<text x="{x0+3}" y="{z0+7}" font-size="4">N ↑ · OSM · 1 PM / 2 Banca / 3 Floricultura</text>',f'<path d="M {x0+3} {z0+height-8} h 20" stroke="#213c35" stroke-width="1"/><text x="{x0+3}" y="{z0+height-2}" font-size="3">20 m · dimensões aproximadas; sem pontos inventados</text>','</svg>']
save('map.svg','\n'.join(svg)+'\n')
print(json.dumps({'inventoryElements':len(elements),'implemented':3,'pending':sum(e['implementation']=='pending-survey' for e in elements),'sourceSha256':result['sourceSha256']}))
