"""Bounded OSM + Terrarium import. Python 3 standard library; no runtime service.

python scripts/geography/import_praca_xv.py source.osm terrain.png
Inputs are obtained by the explicit commands documented in docs/graphics-lab/sources.md.
"""
import sys, json, math, struct, zlib, hashlib, datetime
import xml.etree.ElementTree as ET
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'public/data/graphics-lab'
BBOX = [-48.5517, -27.5993, -48.5474, -27.5957]
ORIGIN = [-48.54975, -27.59750]
TILE = [12, 1495, 2374]
TAGS = {'name', 'building', 'building:part', 'building:levels', 'building:colour', 'height',
        'min_height', 'roof:shape', 'roof:height', 'roof:material', 'highway', 'width', 'lanes',
        'leisure', 'landuse', 'natural', 'historic', 'memorial', 'tourism', 'amenity', 'shop',
        'surface', 'genus', 'species', 'circumference', 'building:architecture'}

def png_rgb(path):
    data = Path(path).read_bytes()
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    offset, compressed = 8, b''
    while offset < len(data):
        size = struct.unpack('>I', data[offset:offset+4])[0]
        kind, value = data[offset+4:offset+8], data[offset+8:offset+8+size]
        if kind == b'IHDR':
            w, h, depth, color, _, _, interlace = struct.unpack('>IIBBBBB', value)
            assert depth == 8 and color in (2, 6) and interlace == 0
        if kind == b'IDAT': compressed += value
        offset += size + 12
    channels = 3 if color == 2 else 4
    raw, stride, rows, previous = zlib.decompress(compressed), w * channels, [], bytearray(w * channels)
    for row in range(h):
        base = row * (stride+1)
        mode, current = raw[base], bytearray(raw[base+1:base+1+stride])
        for i in range(stride):
            a = current[i-channels] if i >= channels else 0
            b, c = previous[i], previous[i-channels] if i >= channels else 0
            if mode == 1: p = a
            elif mode == 2: p = b
            elif mode == 3: p = (a+b)//2
            elif mode == 4:
                p0 = a+b-c
                da, db, dc = abs(p0-a), abs(p0-b), abs(p0-c)
                p = a if da <= db and da <= dc else b if db <= dc else c
            else:
                assert mode == 0
                p = 0
            current[i] = (current[i] + p) & 255
        rows.append(current)
        previous = current
    return w, h, channels, rows

def main(osm_path, dem_path):
    root = ET.parse(osm_path).getroot()
    nodes = {e.get('id'): [float(e.get('lon')), float(e.get('lat'))] for e in root.findall('node')}
    ways = {e.get('id'): e for e in root.findall('way')}
    features, member_ways = [], set()
    def tags(e): return {t.get('k'): t.get('v') for t in e.findall('tag') if t.get('k') in TAGS}
    def coords(e): return [nodes[n.get('ref')] for n in e.findall('nd') if n.get('ref') in nodes]
    def relevant(t): return any(k in t for k in ['building','building:part','highway','leisure','landuse','natural','historic','tourism','amenity','shop'])
    def add(e, geometry, t):
        features.append({'id': e.tag+'/'+e.get('id'), 'version': int(e.get('version','1')), 'tags': t, 'geometry': geometry})
    # Stitch OSM multipolygon rings; inner rings remain holes, never filled as buildings.
    def rings(parts):
        result = []
        while parts:
            ring = parts.pop(0)
            while ring and ring[0] != ring[-1]:
                for i, p in enumerate(parts):
                    if p[0] == ring[-1]: ring += parts.pop(i)[1:]; break
                    if p[-1] == ring[-1]: ring += list(reversed(parts.pop(i)))[1:]; break
                else: raise ValueError('Incomplete multipolygon in extract')
            if len(ring) >= 4: result.append(ring)
        return result
    for e in root.findall('relation'):
        t = tags(e)
        if not relevant(t): continue
        outer, inner = [], []
        members = [m for m in e.findall('member') if m.get('type') == 'way' and m.get('ref') in ways]
        for m in members:
            (inner if m.get('role') == 'inner' else outer).append(coords(ways[m.get('ref')]))
        if not outer: continue
        try:
            outers, inners = rings(outer), rings(inner)
            if len(outers) == 1:
                add(e, {'type': 'Polygon', 'coordinates': outers + inners}, t)
                member_ways.update(m.get('ref') for m in members)
        except ValueError:
            pass # Standalone mapped ways remain available; report missing relation rather than invent.
    for e in root.findall('way'):
        t, points = tags(e), coords(e)
        if not relevant(t) or e.get('id') in member_ways or len(points) < 2: continue
        polygon = len(points) >= 4 and points[0] == points[-1] and ('highway' not in t or t.get('highway') == 'pedestrian')
        add(e, {'type':'Polygon' if polygon else 'LineString', 'coordinates':[points] if polygon else points}, t)
    for e in root.findall('node'):
        t = tags(e)
        if relevant(t): add(e, {'type':'Point','coordinates':nodes[e.get('id')]}, t)
    features.sort(key=lambda f: f['id'])
    captured = datetime.datetime.now(datetime.timezone.utc).isoformat()
    osm = {'schema':1, 'origin':ORIGIN, 'bbox':BBOX, 'capturedAt':captured,
           'source':'https://api.openstreetmap.org/api/0.6/map?bbox='+','.join(map(str,BBOX)),
           'license':'ODbL-1.0', 'attribution':'© OpenStreetMap contributors',
           'inputSha256':hashlib.sha256(Path(osm_path).read_bytes()).hexdigest(), 'features':features}
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/'praca-xv.json').write_text(json.dumps(osm,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    w,h,channels,rows = png_rgb(dem_path)
    def pixel(x,y):
        data=rows[max(0,min(h-1,y))]; i=max(0,min(w-1,x))*channels
        return data[i]*256+data[i+1]+data[i+2]/256-32768
    def elevation(lon,lat):
        z,tx,ty=TILE
        px=((lon+180)/360*2**z-tx)*w-.5
        py=((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*2**z-ty)*h-.5
        assert 0 <= px < w-1 and 0 <= py < h-1
        x,y=math.floor(px),math.floor(py); fx,fy=px-x,py-y
        return (pixel(x,y)*(1-fx)+pixel(x+1,y)*fx)*(1-fy)+(pixel(x,y+1)*(1-fx)+pixel(x+1,y+1)*fx)*fy
    size=17
    values=[round(elevation(BBOX[0]+(BBOX[2]-BBOX[0])*x/(size-1),BBOX[1]+(BBOX[3]-BBOX[1])*y/(size-1)),3) for y in range(size) for x in range(size)]
    dem={'schema':1,'source':f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{TILE[0]}/{TILE[1]}/{TILE[2]}.png',
         'capturedAt':captured,'inputSha256':hashlib.sha256(Path(dem_path).read_bytes()).hexdigest(),
         'bbox':BBOX,'size':size,'values':values,'originAltitude':round(elevation(*ORIGIN),3),
         'note':'Resampled public Mapzen/Tilezen DEM, coarse compiled elevations; not a cadastral survey. Attribution and regional sources: LICENSE.txt.'}
    (OUT/'terrain.json').write_text(json.dumps(dem,separators=(',',':'))+'\n',encoding='utf-8')
    print(json.dumps({'features':len(features),'buildings':sum('building' in f['tags'] for f in features),
                      'terrainRange':[min(values),max(values)],'originAltitude':dem['originAltitude']}))

if __name__ == '__main__': main(*sys.argv[1:])
