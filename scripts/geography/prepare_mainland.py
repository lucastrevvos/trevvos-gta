"""Explicit, bounded acquisition/preflight for a mainland catalog candidate.

No network during ordinary checks. A fresh OSM capture is required; the prior
district extract ends before the continental bridge endpoint. Generated files
stay outside the tracked snapshots and never activate the runtime.
"""
import argparse
import hashlib
import json
import math
import sys
import xml.etree.ElementTree as ET
from datetime import datetime, UTC
from pathlib import Path
from urllib.request import Request, urlopen
from prepare_regions import ROOT, ORIGIN, geo
from prepare_district import TAGS, DEM_SOURCE, geodesic, projection_error, resampled_terrain

BBOX = [-48.577, -27.604, -48.543, -27.581]
URL = 'https://api.openstreetmap.org/api/0.6/map?bbox=' + ','.join(map(str, BBOX))
CACHE = ROOT/'scripts/geography/cache/mainland'
WEST = ['-3:-1','-3:-2','-4:-1','-4:-2','-5:-1','-5:-2','-3:0','-4:0']
MAINLAND = ['-6:-1','-6:-2','-7:-1','-7:-2','-8:-1','-8:-2','-9:-1','-9:-2']
FRAME = [-2560,-1536,512,512]
MAX_BYTES = 40*1024*1024
TAG_ALLOW = TAGS | {'motor_vehicle','vehicle','width','lanes','maxspeed','junction'}
BRIDGE = 'way/687688904'

def dump(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    raw = (json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',',':'))+'\n').encode()
    path.write_bytes(raw)
    return hashlib.sha256(raw).hexdigest()

def cells():
    base = json.loads((ROOT/'docs/graphics-lab/district-46/plan.json').read_bytes())['cells']['combined']
    result = base + WEST + MAINLAND
    if len(result) != 38 or len(set(result)) != 38:
        raise ValueError('Unexpected mainland cell set')
    return result

def box(id):
    x,z = map(int,id.split(':'))
    return [256*x-128,256*z-128,256*x+128,256*z+128]

def projection_audit(ids):
    # Validate all tile corners and centres, including the 128m DEM halos.
    samples = set()
    for id in ids:
        a,b,c,d = box(id)
        if max(map(abs,[a,b,c,d])) > 2500:
            raise ValueError('Candidate cell outside 2500m envelope')
        for x in [a-128,(a+c)/2,c+128]:
            for z in [b-128,(b+d)/2,d+128]:
                samples.add((x,z))
    samples = sorted(samples)
    points = [geo(*p) for p in samples]
    enu = max(projection_error(p) for p in points)
    distance = max(abs(math.dist(a,b)-geodesic(points[i],points[j]))
                   for i,a in enumerate(samples) for j,b in enumerate(samples[i+1:],i+1))
    if enu > 1 or distance > 1:
        raise ValueError('Horizontal approximation exceeds 1m tolerance')
    return {'samples':len(samples),'maxEnuErrorMeters':enu,'maxDistanceErrorMeters':distance,
            'toleranceMeters':1,'runtimeEnabled':False}

def capture(raw):
    if len(raw) > MAX_BYTES:
        raise ValueError('OSM response exceeds acquisition limit')
    root = ET.fromstring(raw)
    bounds = root.find('bounds')
    if root.tag != 'osm' or bounds is None or any(abs(float(bounds.get(k))-v)>1e-8
            for k,v in zip(['minlon','minlat','maxlon','maxlat'],BBOX)):
        raise ValueError('OSM acquisition bounds mismatch')
    nodes = {n.get('id'):[float(n.get('lon')),float(n.get('lat'))] for n in root.findall('node')}
    def tags(e): return {t.get('k'):t.get('v') for t in e.findall('tag') if t.get('k') in TAG_ALLOW}
    relations = [r for r in root.findall('relation') if tags(r).get('natural')=='water' or 'building' in tags(r)]
    members = {m.get('ref') for r in relations for m in r.findall('member') if m.get('type')=='way'}
    ways = []
    for w in root.findall('way'):
        t = tags(w)
        if w.get('id') not in members and not any(k in t for k in ['highway','natural','waterway','building','leisure','landuse']):
            continue
        ways.append({'id':'way/'+w.get('id'),'version':int(w.get('version')),'tags':t,
                     'nodes':[n.get('ref') for n in w.findall('nd')]})
    ids = {w['id'] for w in ways}
    if any('way/'+m not in ids for m in members):
        raise ValueError('Incomplete relation members; acquire a complete extract')
    used = {n for w in ways for n in w['nodes']}
    if not used <= nodes.keys() or not all(all(math.isfinite(v) for v in nodes[n]) for n in used):
        raise ValueError('Incomplete or invalid way geometry')
    if any(m.get('type')=='relation' for r in relations for m in r.findall('member')):
        raise ValueError('Nested relation requires explicit curation')
    return {'schema':1,'bbox':BBOX,'source':URL,'capturedDateUTC':datetime.now(UTC).date().isoformat(),
            'license':'ODbL-1.0','attribution':'© OpenStreetMap contributors',
            'responseSha256':hashlib.sha256(raw).hexdigest(),
            'nodes':{n:nodes[n] for n in sorted(used)},'ways':sorted(ways,key=lambda w:w['id']),
            'relations':sorted([{'id':'relation/'+r.get('id'),'version':int(r.get('version')),
                'tags':tags(r),'members':[dict(m.attrib) for m in r.findall('member')]}
                for r in relations],key=lambda r:r['id'])}

def bridge_audit(source):
    prior = json.loads((ROOT/'scripts/geography/district-source.json').read_bytes())
    old = next(w for w in prior['ways'] if w['id']==BRIDGE)
    current = next((w for w in source['ways'] if w['id']==BRIDGE),None)
    if current is None or current['tags'].get('bridge')!='yes':
        raise ValueError('Pinned bridge axis not present; inspect fresh OSM data')
    old_points = [prior['nodes'][n] for n in old['nodes']]
    new_points = [source['nodes'][n] for n in current['nodes']]
    if old_points != new_points and old_points != list(reversed(new_points)):
        raise ValueError('Bridge axis changed; reconcile geometry before generating')
    # Verify the new acquisition actually covers both bridge endpoints.
    for point in new_points:
        if not BBOX[0] <= point[0] <= BBOX[2] or not BBOX[1] <= point[1] <= BBOX[3]:
            raise ValueError('Bridge axis outside capture')
    west = min(new_points,key=lambda p:p[0])
    nearby = [w for w in source['ways'] if w['tags'].get('highway') in
              {'primary','secondary','tertiary','residential','unclassified','service','living_street'}
              and w['tags'].get('bridge')!='yes' and w['tags'].get('tunnel')!='yes'
              and any(source['nodes'][n][0]<west[0] and geodesic(west,source['nodes'][n])<450 for n in w['nodes'])]
    if not nearby:
        raise ValueError('No mainland street geometry near the western bridge endpoint')
    return {'bridge':BRIDGE,'version':current['version'],'westEndpoint':west,
            'nearbyMainlandWays':len(nearby),'axisUnchanged':True}

def prepare_dem(ids):
    sample = resampled_terrain()
    old = json.loads(DEM_SOURCE.read_bytes())['heights']
    core = json.loads((ROOT/'scripts/geography/centro-source.json').read_bytes())['dem']['heights']
    west = json.loads((ROOT/'public/data/graphics-lab/coastal-west/west-dem.json').read_bytes())['heights']
    heights = {}
    for id in ids:
        a,b,c,d = box(id)
        for z in range(b-128,d+129,4):
            for x in range(a-128,c+129,4):
                key = f'{x}:{z}'
                if key not in heights and key not in old and key not in core and key not in west:
                    heights[key] = sample(x,z)
    return {'schema':1,'step':4,'heights':heights}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    g = p.add_mutually_exclusive_group()
    g.add_argument('--osm',type=Path,help='Import an explicitly acquired XML response')
    g.add_argument('--download',action='store_true',help='One bounded OSM API request; no retries')
    p.add_argument('--projection-only',action='store_true')
    args = p.parse_args()
    ids = cells()
    report = projection_audit(ids)
    if args.projection_only:
        print(json.dumps(report,indent=2));return
    if args.download:
        request = Request(URL,headers={'User-Agent':'Trevvos-SummerFloripa/1.0 (https://trevvos.com.br)'})
        with urlopen(request,timeout=120) as response:
            raw = response.read(MAX_BYTES+1)
        source = capture(raw)
        bridge_audit(source)
        dump(CACHE/'source.json',source)
        print('Mainland source captured and bridge axis verified. Run npm run city:prepare:mainland next.');return
    elif args.osm:
        if args.osm.stat().st_size>MAX_BYTES:
            raise ValueError('OSM response exceeds acquisition limit')
        source = capture(args.osm.read_bytes())
        bridge_audit(source)
        dump(CACHE/'source.json',source)
        print('Mainland source imported and bridge axis verified. Run npm run city:prepare:mainland next.');return
    else:
        source = json.loads((CACHE/'source.json').read_bytes())
    if source.get('bbox')!=BBOX or source.get('license')!='ODbL-1.0':
        raise ValueError('Unexpected mainland source')
    report.update(bridge_audit(source))
    report.update({'cells':ids,'origin':ORIGIN,'frame':FRAME,
                   'sourceSha256':hashlib.sha256((CACHE/'source.json').read_bytes()).hexdigest()})
    report['demSha256'] = dump(CACHE/'dem.json',prepare_dem(ids))
    dump(CACHE/'preflight.json',report)
    print(json.dumps(report,indent=2))

if __name__ == '__main__':
    try: main()
    except (ValueError,OSError) as exc:
        sys.exit(str(exc))
