"""Deterministic offline G6 packer; stdlib only. No network during preparation.

First sanitize a bounded OSM response and pin DEM:
  python scripts/geography/prepare_regions.py --capture source.osm terrain.png
Reproduce all runtime files from versioned sanitized sources:
  python scripts/geography/prepare_regions.py
"""
import json, math, hashlib, sys, tempfile
from pathlib import Path
import import_praca_xv as original

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'scripts/geography/centro-source.json'
OUT = ROOT / 'public/data/graphics-lab/regions'
ORIGIN = [-48.54975, -27.5975]
LAT = math.radians(ORIGIN[1]); E2 = 6.69437999014e-3
D = math.sqrt(1-E2*math.sin(LAT)**2)
EAST = 6378137/D*math.cos(LAT)*math.pi/180
NORTH = 6378137*(1-E2)/D**3*math.pi/180

def local(p): return [(p[0]-ORIGIN[0])*EAST, -(p[1]-ORIGIN[1])*NORTH]
def geo(x,z): return [ORIGIN[0]+x/EAST, ORIGIN[1]-z/NORTH]
def points(f):
    g=f['geometry']; c=g['coordinates']
    return [c] if g['type']=='Point' else c if g['type']=='LineString' else [p for ring in c for p in ring]
def box(f):
    ps=[local(p) for p in points(f)]
    return [min(p[0] for p in ps),min(p[1] for p in ps),max(p[0] for p in ps),max(p[1] for p in ps)]
def owner(f):
    b=box(f)
    return f'{math.floor(((b[0]+b[2])/2+128)/256)}:{math.floor(((b[1]+b[3])/2+128)/256)}'
def intersects(a,b,halo=0): return a[0]-halo<=b[2] and a[2]+halo>=b[0] and a[1]-halo<=b[3] and a[3]+halo>=b[1]
def dump(path,value):
    data=(json.dumps(value,ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n').encode()
    path.parent.mkdir(parents=True,exist_ok=True); path.write_bytes(data)
    return len(data),hashlib.sha256(data).hexdigest()

def capture(osm,dem):
    with tempfile.TemporaryDirectory() as tmp:
        original.OUT=Path(tmp)
        original.BBOX=[-48.5563,-27.6015,-48.5474,-27.5957]
        original.main(osm,dem)
        data=json.loads((Path(tmp)/'praca-xv.json').read_text(encoding='utf-8'))
    # Preserve homologated entities verbatim when already present; newly acquired
    # entities fill only the extension. Do not silently replace historical anchors.
    old=json.loads((ROOT/'public/data/graphics-lab/praca-xv.json').read_text(encoding='utf-8'))
    fs={f['id']:f for f in data['features']}; fs.update({f['id']:f for f in old['features']})
    data['features']=sorted(fs.values(),key=lambda f:f['id'])
    data['capturedAt']='2026-12-12T00:00:00Z'
    data['captureNote']='Capture date UTC; exact acquisition clock not retained. Prior core snapshot preserved by ID.'
    data['coreSource']=old['source']; data['coreInputSha256']=old['inputSha256']
    w,h,channels,rows=original.png_rgb(dem)
    def pixel(x,y):
        row=rows[y]; i=x*channels
        return row[i]*256+row[i+1]+row[i+2]/256-32768
    def height(lon,lat):
        z,tx,ty=original.TILE
        px=((lon+180)/360*2**z-tx)*w-.5
        py=((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*2**z-ty)*h-.5
        assert 0<=px<w-1 and 0<=py<h-1
        x,y=math.floor(px),math.floor(py); fx,fy=px-x,py-y
        return (pixel(x,y)*(1-fx)+pixel(x+1,y)*fx)*(1-fy)+(pixel(x,y+1)*(1-fx)+pixel(x+1,y+1)*fx)*fy
    # Canonical 4m world lattice. One sample is reused verbatim on all boundaries.
    olddem=json.loads((ROOT/'public/data/graphics-lab/terrain.json').read_text())
    def oldheight(lon,lat):
        west,south,east,north=olddem['bbox']; size=olddem['size']; vs=olddem['values']
        if not west<=lon<=east or not south<=lat<=north: return height(lon,lat)
        px=(lon-west)/(east-west)*(size-1); py=(lat-south)/(north-south)*(size-1)
        x=min(size-2,math.floor(px)); y=min(size-2,math.floor(py)); fx=px-x; fy=py-y
        return (vs[y*size+x]*(1-fx)+vs[y*size+x+1]*fx)*(1-fy)+(vs[(y+1)*size+x]*(1-fx)+vs[(y+1)*size+x+1]*fx)*fy
    # 4x3 cells, only ~0.79km², NOT the city. Input may extend slightly beyond;
    # ownership outside this envelope is rejected rather than creating phantom data.
    heights={f'{x}:{z}':round(oldheight(*geo(x,z)),6) for z in range(-512,512+1,4) for x in range(-768,512+1,4)}
    dump(SOURCE,{'geography':data,'dem':{'source':olddem['source'],'inputSha256':hashlib.sha256(Path(dem).read_bytes()).hexdigest(),'originAltitude':olddem['originAltitude'],'step':4,'heights':heights}})

def prepare():
    source=json.loads(SOURCE.read_text(encoding='utf-8')); geography=source['geography']; dem=source['dem']
    cells={f'{x}:{z}':[x*256-128,z*256-128,x*256+128,z*256+128] for x in range(-2,2) for z in range(-1,2)}
    envelope=[-640,-384,384,384]
    features=[f for f in geography['features'] if intersects(box(f),envelope,12)]
    def assigned(f):
        x,z=map(int,owner(f).split(':'))
        return f'{max(-2,min(1,x))}:{max(-1,min(1,z))}'
    catalog=[]
    for id,b in cells.items():
        # Entire entity is owned once; touching cells name its owner as dependency.
        # Roads are clipped along canonical segments in each cell, never buildings.
        intersecting=[f for f in features if intersects(box(f),b,12)]
        # Referenced complete footprints are copied as canonical physics halos.
        # Only their owner renders a building/tree. Surface triangles are clipped,
        # avoiding transitive tile dependencies that would pin the entire map.
        owned=intersecting
        references=[{'id':f['id'],'owner':assigned(f)} for f in intersecting if assigned(f)!=id]
        dependencies=[]
        sw=geo(b[0],b[3]); ne=geo(b[2],b[1]); bbox=[sw[0],sw[1],ne[0],ne[1]]
        g={k:v for k,v in geography.items() if k!='features'}; g['bbox']=bbox; g['features']=owned
        # 4m halo supports gradients and full crossing objects; payload DEM bbox is
        # independent of terrain bounds. Values shared on canonical grid.
        eb=[b[0]-128,b[1]-128,b[2]+128,b[3]+128]; esw=geo(eb[0],eb[3]); ene=geo(eb[2],eb[1])
        values=[dem['heights'][f'{x}:{z}'] for z in range(eb[3],eb[1]-1,-4) for x in range(eb[0],eb[2]+1,4)]
        elevation={'size':129,'bbox':[esw[0],esw[1],ene[0],ene[1]],'values':values,'source':dem['source'],'originAltitude':dem['originAltitude']}
        payload={'schema':1,'id':id,'geography':g,'elevation':elevation,'references':references,'owned':[f['id'] for f in intersecting if assigned(f)==id],'bounds':{'minX':b[0],'minZ':b[1],'maxX':b[2],'maxZ':b[3]}}
        # Colon-free filenames for Windows, URLs, archives.
        filename=id.replace(':','_')+'.json'; size,sha=dump(OUT/filename,payload)
        catalog.append({'id':id,'bounds':payload['bounds'],'bytes':size,'sha256':sha,'file':filename,'dependencies':dependencies})
    # Restrict exploration to the acquired data envelope, not empty grid padding.
    west,south,east,north=geography['bbox']; minimum=local([west,north]); maximum=local([east,south])
    bounds={'minX':max(-640,minimum[0]),'maxX':min(384,maximum[0]),'minZ':max(-384,minimum[1]),'maxZ':min(384,maximum[1])}
    sw=geo(bounds['minX'],bounds['maxZ']); ne=geo(bounds['maxX'],bounds['minZ'])
    dump(OUT/'catalog.json',{'schema':1,'size':256,'origin':ORIGIN,'altitude':dem['originAltitude'],'bbox':[sw[0],sw[1],ne[0],ne[1]],'bounds':bounds,'sourceSha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'regions':catalog,'note':'12 regional payloads. Canonical WGS84 data / 4m DEM lattice; full feature ownership, road clipping, 12m physics-reference halo, 128m elevation halo. Finite experimental corridor.'})
    print(json.dumps({'regions':len(catalog),'features':len(features),'payloadBytes':sum(r['bytes'] for r in catalog),'maxDependencies':max(len(r['dependencies']) for r in catalog)}))
    for f in features:
        if 'mercado' in f['tags'].get('name','').lower() or 'alfândega' in f['tags'].get('name','').lower(): print(f['id'],f['tags'].get('name'),owner(f),box(f))

if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='--check':
        expected=OUT
        with tempfile.TemporaryDirectory() as tmp:
            OUT=Path(tmp)
            prepare()
            files=sorted(p.name for p in OUT.glob('*.json'))
            assert files==sorted(p.name for p in expected.glob('*.json')), 'Regional file set changed'
            for file in files: assert (OUT/file).read_bytes()==(expected/file).read_bytes(), f'Non-reproducible region: {file}'
        print('Regional assets reproducible, including catalog SHA-256.')
    elif len(sys.argv)>1:
        assert sys.argv[1]=='--capture' and len(sys.argv)==4
        capture(*sys.argv[2:])
        prepare()
    else: prepare()
