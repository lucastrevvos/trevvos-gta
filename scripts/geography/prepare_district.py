"""L4.0 offline preflight, NOT a runtime expansion or land/water mask generator.

Capture once from an explicitly downloaded bounded OSM response:
  python scripts/geography/prepare_district.py --capture source.osm
This also curates new canonical DEM samples. Recurate only the pinned DEM with
--capture-terrain; normal checks never resample floating-point input grids.
Reproduce plan and map from sanitized versioned inputs (no network):
  python scripts/geography/prepare_district.py [--check]
"""
import hashlib
import heapq
import json
import math
import sys
import xml.etree.ElementTree as ET
from difflib import unified_diff
from itertools import islice
from datetime import datetime, UTC
from pathlib import Path
from xml.sax.saxutils import escape
from prepare_regions import ROOT, ORIGIN, local, geo, box, owner, intersects
from import_praca_xv import png_rgb

SOURCE = ROOT / 'scripts/geography/district-source.json'
OUT = ROOT / 'docs/graphics-lab/district-46'
BBOX = [-48.569, -27.6015, -48.5474, -27.581]
URL = 'https://api.openstreetmap.org/api/0.6/map?bbox=' + ','.join(map(str, BBOX))
TAGS = {'name', 'highway', 'foot', 'bicycle', 'access', 'area', 'sidewalk',
        'sidewalk:left', 'sidewalk:right', 'surface', 'oneway', 'natural',
        'water', 'waterway', 'building', 'building:levels', 'height', 'type',
        'leisure', 'landuse', 'bridge', 'tunnel', 'layer'}
TERRAIN = ROOT / 'scripts/geography/district-terrain.png'
DEM_SOURCE = ROOT / 'scripts/geography/district-dem.json'


def resampled_terrain():
    """Explicit acquisition/preparation step only, never run during --check.

    Like the existing Centro packer, curate a canonical source once so platform
    libm differences cannot change a hash on a subsequent offline build.
    """
    old = json.loads((ROOT/'scripts/geography/centro-source.json').read_bytes())['dem']
    if old['step'] != 4:
        raise ValueError('Canonical DEM spacing changed; revalidate district')
    if hashlib.sha256(TERRAIN.read_bytes()).hexdigest() != old['inputSha256']:
        raise ValueError('Pinned DEM hash mismatch')
    width, height, channels, rows = png_rgb(TERRAIN)
    def sample(x, z):
        if not math.isfinite(x) or not math.isfinite(z) or x % 4 or z % 4:
            raise ValueError('Expected finite canonical 4m lattice point')
        key = f'{int(x)}:{int(z)}'
        if key in old['heights']:
            return old['heights'][key]
        lon, lat = geo(x, z)
        px = ((lon+180)/360*2**12-1495)*width-.5
        py = ((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*2**12-2374)*height-.5
        if not (0 <= px < width-1 and 0 <= py < height-1):
            raise ValueError('DEM coverage missing; no clamping/extrapolation')
        ix, iy = math.floor(px), math.floor(py)
        fx, fy = px-ix, py-iy
        def pixel(a, b):
            row, k = rows[b], a*channels
            return row[k]*256+row[k+1]+row[k+2]/256-32768
        return round((pixel(ix, iy)*(1-fx)+pixel(ix+1, iy)*fx)*(1-fy)
                     +(pixel(ix, iy+1)*(1-fx)+pixel(ix+1, iy+1)*fx)*fy, 6)
    return sample


def terrain_sampler():
    base = (ROOT/'scripts/geography/centro-source.json').read_bytes()
    old = json.loads(base)['dem']
    pinned = json.loads(DEM_SOURCE.read_bytes())
    if (pinned['schema'] != 1 or pinned['step'] != 4 or old['step'] != 4
            or pinned['tileSha256'] != hashlib.sha256(TERRAIN.read_bytes()).hexdigest()
            or pinned['baseSha256'] != hashlib.sha256(base).hexdigest()):
        raise ValueError('Canonical DEM source changed; recapture explicitly')
    def sample(x, z):
        if not math.isfinite(x) or not math.isfinite(z) or x % 4 or z % 4:
            raise ValueError('Expected finite canonical 4m lattice point')
        key = f'{int(x)}:{int(z)}'
        value = old['heights'].get(key, pinned['heights'].get(key))
        if value is None or not math.isfinite(value):
            raise ValueError('Canonical DEM coverage missing; no silent resampling')
        return value
    return sample


def capture_terrain():
    sample = resampled_terrain()
    probe, _ = prepare(sample)
    base = (ROOT/'scripts/geography/centro-source.json').read_bytes()
    old = json.loads(base)['dem']['heights']
    heights = {}
    for cell in probe['cells']['combined']:
        for (x, z), value in terrain_grid(cell, sample).items():
            key = f'{x}:{z}'
            if key not in old:
                heights[key] = value
    DEM_SOURCE.write_bytes(encoded({'schema': 1, 'step': 4, 'heights': heights,
        'tileSha256': hashlib.sha256(TERRAIN.read_bytes()).hexdigest(),
        'baseSha256': hashlib.sha256(base).hexdigest(),
        'cells': probe['cells']['combined'],
        'note': 'Canonical bilinear Terrarium samples captured explicitly; old heights remain authoritative. Same datum/source attribution as the pinned PNG. Not runtime payloads or survey data.'}))


def terrain_grid(cell, sample):
    x, z = map(int, cell.split(':'))
    return {(a, b): sample(a, b) for a in range(x*256-256, x*256+257, 4)
            for b in range(z*256-256, z*256+257, 4)}


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))+'\n').encode()


def capture(path):
    raw = Path(path).read_bytes()
    root = ET.fromstring(raw)
    bounds = root.find('bounds')
    if bounds is None or any(abs(float(bounds.get(key))-expected) > 1e-8
                             for key, expected in zip(['minlon', 'minlat', 'maxlon', 'maxlat'], BBOX)):
        raise ValueError('OSM acquisition bounds mismatch')
    nodes = {n.get('id'): [float(n.get('lon')), float(n.get('lat'))] for n in root.findall('node')}
    def tags(e):
        return {t.get('k'): t.get('v') for t in e.findall('tag') if t.get('k') in TAGS}
    selected_relations = [r for r in root.findall('relation') if tags(r).get('natural') == 'water' or 'building' in tags(r)]
    relation_members = {m.get('ref') for r in selected_relations for m in r.findall('member') if m.get('type') == 'way'}
    ways = []
    for w in root.findall('way'):
        t = tags(w)
        if w.get('id') not in relation_members and not any(k in t for k in ['highway', 'natural', 'waterway', 'building', 'leisure', 'landuse']):
            continue
        ways.append({'id': 'way/'+w.get('id'), 'version': int(w.get('version')),
                     'tags': t, 'nodes': [n.get('ref') for n in w.findall('nd')]})
    used = {n for w in ways for n in w['nodes']}
    relations = [{'id': 'relation/'+r.get('id'), 'version': int(r.get('version')), 'tags': tags(r),
                  'members': [dict(m.attrib) for m in r.findall('member')]}
                 for r in selected_relations]
    value = {'schema': 1, 'bbox': BBOX, 'source': URL, 'capturedDateUTC': datetime.now(UTC).date().isoformat(),
             'captureNote': 'Date only; original response SHA pins exact acquisition. No contributor metadata.',
             'license': 'ODbL-1.0', 'attribution': '© OpenStreetMap contributors',
             'responseSha256': hashlib.sha256(raw).hexdigest(),
             'nodes': {n: nodes[n] for n in sorted(used)}, 'ways': sorted(ways, key=lambda w: w['id']),
             'relations': sorted(relations, key=lambda r: r['id'])}
    SOURCE.write_bytes(encoded(value))


def geodesic(a, b):
    """Vincenty inverse on WGS84, independent of the affine runtime projection."""
    if a == b:
        return 0.0
    major, flattening = 6378137.0, 1/298.257223563
    minor = major*(1-flattening)
    u1, u2 = [math.atan((1-flattening)*math.tan(math.radians(p[1]))) for p in [a, b]]
    su1, cu1, su2, cu2 = math.sin(u1), math.cos(u1), math.sin(u2), math.cos(u2)
    delta = math.radians(b[0]-a[0])
    lam = delta
    for _ in range(100):
        sl, cl = math.sin(lam), math.cos(lam)
        ss = math.hypot(cu2*sl, cu1*su2-su1*cu2*cl)
        if ss == 0:
            return 0.0
        cs = su1*su2+cu1*cu2*cl
        sigma = math.atan2(ss, cs)
        sa = cu1*cu2*sl/ss
        c2a = 1-sa*sa
        c2sm = cs-2*su1*su2/c2a if c2a > 1e-16 else 0
        c = flattening/16*c2a*(4+flattening*(4-3*c2a))
        new = delta+(1-c)*flattening*sa*(sigma+c*ss*(c2sm+c*cs*(-1+2*c2sm*c2sm)))
        if abs(new-lam) < 1e-13:
            break
        lam = new
    else:
        raise ValueError('Geodesic did not converge; no silent fallback')
    u2sq = c2a*(major*major-minor*minor)/(minor*minor)
    aa = 1+u2sq/16384*(4096+u2sq*(-768+u2sq*(320-175*u2sq)))
    bb = u2sq/1024*(256+u2sq*(-128+u2sq*(74-47*u2sq)))
    ds = bb*ss*(c2sm+bb/4*(cs*(-1+2*c2sm*c2sm)-bb/6*c2sm*(-3+4*ss*ss)*(-3+4*c2sm*c2sm)))
    return minor*aa*(sigma-ds)


def projection_error(point):
    def ecef(p):
        lon, lat = map(math.radians, p)
        n = 6378137/math.sqrt(1-0.00669437999014*math.sin(lat)**2)
        return [n*math.cos(lat)*math.cos(lon), n*math.cos(lat)*math.sin(lon), n*(1-0.00669437999014)*math.sin(lat)]
    q = [a-b for a, b in zip(ecef(point), ecef(ORIGIN))]
    lon, lat = map(math.radians, ORIGIN)
    east = -math.sin(lon)*q[0]+math.cos(lon)*q[1]
    north = -math.sin(lat)*math.cos(lon)*q[0]-math.sin(lat)*math.sin(lon)*q[1]+math.cos(lat)*q[2]
    x, z = local(point)
    return math.hypot(x-east, z+north)


def route(source, start, end):
    """Pedestrian planning on OSM connectivity, never snap/join nearby nodes.

    Ordinary street centrelines imply an ESTIMATED sidewalk route, not surveyed
    pedestrian clearance. Motor trunks, cycle-only ways and private access excluded.
    """
    graph = {}
    allowed = {'footway', 'pedestrian', 'path', 'residential', 'living_street', 'tertiary', 'secondary', 'service'}
    for way in source['ways']:
        t = way['tags']
        if (t.get('highway') not in allowed or t.get('access') in {'no', 'private'}
                or t.get('foot') in {'no', 'use_sidepath'} or t.get('area') == 'yes'):
            continue
        for a, b in zip(way['nodes'], way['nodes'][1:]):
            p, q = source['nodes'][a], source['nodes'][b]
            if 'bbox' in source and not all(source['bbox'][0] <= n[0] <= source['bbox'][2]
                                          and source['bbox'][1] <= n[1] <= source['bbox'][3] for n in [p, q]):
                continue
            distance = geodesic(p, q)
            graph.setdefault(a, []).append((b, distance, way['id']))
            graph.setdefault(b, []).append((a, distance, way['id']))
    costs, previous, queue = {start: 0}, {}, [(0, start)]
    while queue:
        cost, node = heapq.heappop(queue)
        if cost != costs[node]:
            continue
        if node == end:
            ns, ws = [end], []
            while node != start:
                node, way = previous[node]
                ns.append(node); ws.append(way)
            return {'nodes': ns[::-1], 'ways': ws[::-1], 'meters': round(cost, 6)}
        for other, length, way in graph.get(node, []):
            if cost+length < costs.get(other, math.inf):
                costs[other] = cost+length
                previous[other] = node, way
                heapq.heappush(queue, (cost+length, other))
    return None


def hydrography(source):
    coast, water = [], []
    for w in source['ways']:
        closed = len(w['nodes']) >= 4 and w['nodes'][0] == w['nodes'][-1]
        if w['tags'].get('natural') == 'coastline':
            coast.append({'id': w['id'], 'nodes': w['nodes'], 'closed': closed,
                          'landSide': 'left', 'waterSide': 'right'})
        elif w['tags'].get('natural') == 'water':
            water.append({'id': w['id'], 'nodes': w['nodes'], 'closed': closed})
    ids = {w['id'] for w in source['ways']}
    relations = [{**r, 'missingMembers': [m['ref'] for m in r['members'] if m['type'] == 'way' and 'way/'+m['ref'] not in ids]}
                 for r in source.get('relations', []) if r['tags'].get('natural') == 'water']
    return {'coastlines': coast, 'waterAreas': water, 'waterRelations': relations,
            'landMaskReady': False,
            'note': 'Directed OSM source topology, NOT a land mask. Open chains must not be closed by straight lines. Relations require complete rings/holes and source validation.'}


def segment_box(a, b, bounds):
    # Liang-Barsky inclusive supercover: cell seams belong to both candidates.
    low, high = 0.0, 1.0
    for start, delta, minimum, maximum in [(a[0], b[0]-a[0], bounds[0], bounds[2]),
                                          (a[1], b[1]-a[1], bounds[1], bounds[3])]:
        if delta == 0:
            if not minimum <= start <= maximum:
                return False
        else:
            t1, t2 = sorted([(minimum-start)/delta, (maximum-start)/delta])
            low, high = max(low, t1), min(high, t2)
            if low > high:
                return False
    return True


def corridor_cells(points, padding):
    if padding < 0 or not points:
        raise ValueError('Invalid corridor')
    minx, minz = [min(p[i] for p in points)-padding for i in [0, 1]]
    maxx, maxz = [max(p[i] for p in points)+padding for i in [0, 1]]
    result = []
    for x in range(math.ceil((minx-128)/256), math.floor((maxx+128)/256)+1):
        for z in range(math.ceil((minz-128)/256), math.floor((maxz+128)/256)+1):
            bounds = [x*256-128-padding, z*256-128-padding, x*256+128+padding, z*256+128+padding]
            if any(segment_box(a, b, bounds) for a, b in zip(points, points[1:])):
                result.append(f'{x}:{z}')
    return result


def activation_gates(projection, land_mask, access, spatial_support=False):
    checks = {'projection': projection, 'validatedLandMask': land_mask,
              'continuousPublicAccess': access, 'explicitSpatialSupport': spatial_support}
    return {'enabled': all(checks.values()), 'checks': checks}


def prepare(prepared_sampler=None):
    source_bytes = SOURCE.read_bytes()
    source = json.loads(source_bytes)
    start, access_end, shore = '6310949237', '2534401254', '8461367292'
    access = route(source, start, access_end)
    full = route(source, start, shore)
    if not access:
        raise ValueError('Pinned inland access route disconnected')
    # Prefer the connected shore route if mapped. Do not replace a missing final
    # crossing with the shorter straight line from the inland alternative.
    chosen = full or access
    path = [source['nodes'][n] for n in chosen['nodes']]
    points = [local(p) for p in path]
    cells = corridor_cells(points, 80)
    shore_cells = corridor_cells([local(source['nodes'][shore])]*2, 80)
    cells = sorted(set(cells+shore_cells))
    catalog_path = ROOT/'public/data/graphics-lab/regions/catalog.json'
    catalog = json.loads(catalog_path.read_bytes())
    current = {r['id'] for r in catalog['regions']}
    combined = sorted(current | set(cells))
    indices = [tuple(map(int, cell.split(':'))) for cell in combined]
    missing_cells = [f'{x}:{z}' for x in range(min(p[0] for p in indices), max(p[0] for p in indices)+1)
                     for z in range(min(p[1] for p in indices), max(p[1] for p in indices)+1)
                     if f'{x}:{z}' not in combined]
    axis_guard = all(max(abs(x*256-128), abs(x*256+128), abs(z*256-128), abs(z*256+128)) <= 1500 for x, z in indices)
    controls = []
    ways_by_id = {w['id']: w for w in source['ways']}
    north_node = ways_by_id['way/1580187256']['nodes'][0]
    bridge_node = ways_by_id['way/687688904']['nodes'][0]
    for name, node in [('Praça XV', start), ('Acesso Praça Esteves Júnior', access_end),
                       ('Passeio da orla norte', shore), ('Beira-Mar Norte — controle futuro', north_node),
                       ('Ponte Hercílio Luz — controle futuro', bridge_node)]:
        p = source['nodes'][node]
        x, z = local(p)
        controls.append({'name': name, 'sourceNode': node, 'coordinate': p, 'local': [round(x, 6), round(z, 6)],
                         'enuErrorMeters': round(projection_error(p), 6), 'geodesicFromOriginMeters': round(geodesic(ORIGIN, p), 6),
                         'distanceErrorMeters': round(abs(math.hypot(x, z)-geodesic(ORIGIN, p)), 6),
                         'withinRuntimeAxisGuard': max(abs(x), abs(z)) <= 1500})
    audit = [geo(x*256+dx, z*256+dz) for cell in combined for x, z in [map(int, cell.split(':'))]
             for dx in [-256, 0, 256] for dz in [-256, 0, 256]] # includes canonical DEM's 128m halo
    max_error = max(map(projection_error, audit))
    max_distance = max(abs(math.hypot(*local(p))-geodesic(ORIGIN, p)) for p in audit)
    max_pair_error = max(abs(math.dist(local(a), local(b))-geodesic(a, b)) for a in audit for b in audit)
    hydro = hydrography(source)
    sample = prepared_sampler or terrain_sampler()
    terrain_manifests = []
    for cell in combined:
        grid = terrain_grid(cell, sample)
        terrain_manifests.append({'id': cell, 'samples': len(grid),
                                  'sha256': hashlib.sha256(encoded([[x, z, h] for (x, z), h in sorted(grid.items())])).hexdigest(),
                                  'minAltitude': min(grid.values()), 'maxAltitude': max(grid.values())})
    cells_with_coast = []
    for cell in combined:
        x, z = map(int, cell.split(':'))
        bounds = [x*256-128, z*256-128, x*256+128, z*256+128]
        for coastline in hydro['coastlines']:
            coords = [local(source['nodes'][n]) for n in coastline['nodes']]
            if any(segment_box(a, b, bounds) for a, b in zip(coords, coords[1:])):
                cells_with_coast.append(cell); break
    # Core identities remain authoritative; new capture cannot silently edit them.
    core = json.loads((ROOT/'scripts/geography/centro-source.json').read_bytes())['geography']
    core_features = {f['id']: f for f in core['features']}
    new_buildings = []
    for w in source['ways']:
        if 'building' not in w['tags'] or len(w['nodes']) < 4 or w['nodes'][0] != w['nodes'][-1]:
            continue
        f = core_features.get(w['id'], {'id': w['id'], 'version': w['version'], 'tags': w['tags'],
             'geometry': {'type': 'Polygon', 'coordinates': [[source['nodes'][n] for n in w['nodes']]]}})
        overlaps = []
        for cell in combined:
            x, z = map(int, cell.split(':'))
            if intersects(box(f), [x*256-128, z*256-128, x*256+128, z*256+128], 12):
                overlaps.append(cell)
        if overlaps:
            assigned = owner(f)
            new_buildings.append({'id': f['id'], 'canonicalOwner': assigned, 'intersectsWithHalo': overlaps,
                                  'ownerOutsidePlan': assigned not in combined, 'corePreserved': f['id'] in core_features})
    gates = activation_gates(axis_guard and max(max_error, max_distance, max_pair_error) <= 1,
                             hydro['landMaskReady'], full is not None, not missing_cells)
    value = {'schema': 1, 'issue': 46, 'status': 'preparation-only', 'runtimeEnabled': False,
             'source': {'file': str(SOURCE.relative_to(ROOT)).replace('\\', '/'), 'sha256': hashlib.sha256(source_bytes).hexdigest(),
                        'url': source['source'], 'responseSha256': source['responseSha256'], 'license': source['license']},
             'origin': ORIGIN, 'axisGuardMeters': 1500, 'horizontalToleranceMeters': 1,
             'acquisitionBbox': source['bbox'],
             'corridorBbox': [min(p[0] for p in path), min(p[1] for p in path), max(p[0] for p in path), max(p[1] for p in path)],
             'projection': {'method': 'Existing WGS84 affine frame; independent ECEF/ENU + Vincenty inverse',
                            'maxEnuErrorMeters': round(max_error, 6), 'maxOriginDistanceErrorMeters': round(max_distance, 6),
                            'maxPairDistanceErrorMeters': round(max_pair_error, 6), 'controls': controls},
             'access': {**chosen, 'coordinates': path, 'classification': 'Real OSM network; street-centreline sidewalk clearance is estimated, not surveyed'},
             'inlandAlternative': access,
             'shore': {'node': shore, 'coordinate': source['nodes'][shore], 'continuousMappedRoute': full,
                       'inlandToShoreStraightLineMeters': round(geodesic(source['nodes'][access_end], source['nodes'][shore]), 6),
                       'note': 'No straight-line crossing added. Adjacent cycleway/769728468 forbids foot; pedestrian way/911251304 forbids bicycles.'},
             'cells': {'sizeMeters': 256, 'routePaddingMeters': 80, 'candidate': cells, 'new': sorted(set(cells)-current),
                       'combined': combined, 'coastIntersecting': cells_with_coast, 'buildings': new_buildings,
                       'missingWithinEnvelope': missing_cells, 'axisGuardPass': axis_guard,
                       'note': 'Current physics guards cover unavailable catalog entries, not missing cells inside a sparse catalog envelope; nearest-active surface fallback is not support. Do not fill these gaps with fictional land.'},
             'activation': gates,
             'resources': {'residentLimit': 6, 'byteLimit': 64*1024*1024, 'concurrentFetches': 2, 'concurrentBuilds': 1,
                           'runtimeCatalogLimit': 64, 'candidatePayloadBytes': None,
                           'note': 'Metadata preflight only. No new runtime payloads, heights or resource estimates presented as measurements.'},
             'hydrography': hydro,
             'buildingRelations': [r for r in source['relations'] if 'building' in r['tags']],
             'dem': {'existingCanonicalSource': 'scripts/geography/centro-source.json', 'spacingMeters': 4, 'haloMeters': 128,
                     'source': 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/1495/2374.png',
                     'file': str(TERRAIN.relative_to(ROOT)).replace('\\', '/'),
                     'sha256': hashlib.sha256(TERRAIN.read_bytes()).hexdigest(), 'bytes': TERRAIN.stat().st_size,
                     'canonicalFile': str(DEM_SOURCE.relative_to(ROOT)).replace('\\', '/'),
                     'canonicalSha256': hashlib.sha256(DEM_SOURCE.read_bytes()).hexdigest() if DEM_SOURCE.exists() else None,
                     'newCoverageReady': True, 'grids': terrain_manifests,
                     'note': 'Preflight only, no runtime payload. Global canonical lattice; old heights preserved exactly, explicitly captured bilinear Terrarium samples outside. Check reads pinned heights, never re-resamples using platform libm. Shared halo samples identical. Coarse DEM is not a sidewalk survey or a land/water classifier.'},
             'runtimeCatalogSha256': hashlib.sha256(catalog_path.read_bytes()).hexdigest()}
    return value, map_svg(value, source)


def map_svg(plan, source):
    def point(p):
        x, z = local(p)
        return f'{680+x*.32:.2f},{650+z*.32:.2f}'
    lines = []
    for w in source['ways']:
        if 'highway' not in w['tags'] and w['tags'].get('natural') != 'coastline':
            continue
        color = '#5fc3d5' if w['tags'].get('natural') == 'coastline' else '#65717b'
        ps = ' '.join(point(source['nodes'][n]) for n in w['nodes'])
        lines.append(f'<polyline points="{ps}" fill="none" stroke="{color}" stroke-width="1"/>')
    for cell in plan['cells']['combined']:
        x, z = map(int, cell.split(':'))
        a, b = 680+(x*256-128)*.32, 650+(z*256-128)*.32
        color = '#c7b46e' if cell in plan['cells']['new'] else '#7bca99'
        lines.append(f'<rect x="{a:.2f}" y="{b:.2f}" width="81.92" height="81.92" fill="none" stroke="{color}" stroke-dasharray="4 3"/><text x="{a+3:.2f}" y="{b+12:.2f}" fill="{color}" font-size="10">{cell}</text>')
    lines.append('<polyline points="'+' '.join(point(p) for p in plan['access']['coordinates'])+'" fill="none" stroke="#ffaf59" stroke-width="4"/>')
    for c in plan['projection']['controls'][:3]:
        x, y = map(float, point(c['coordinate']).split(','))
        lines.append(f'<circle cx="{x}" cy="{y}" r="4" fill="#ffffff"/><text x="{x+8}" y="{y-8}" fill="white" font-size="12">{escape(c["name"])}</text>')
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="850" viewBox="0 0 1000 850">'
            '<defs><clipPath id="area"><rect x="25" y="100" width="950" height="640"/></clipPath></defs>'
            '<rect width="1000" height="850" fill="#18212a"/><g font-family="sans-serif">'
            '<text x="28" y="35" fill="white" font-size="21">Distrito central — preparação L4.0 (piloto desativado)</text>'
            '<text x="28" y="62" fill="#d0d7df" font-size="13">N ↑ · +X leste · escala: barra = 250 m · rota contínua somente por conexões OSM.</text>'
            '<g clip-path="url(#area)">'+''.join(lines)+'</g>'
            '<path d="M30 770h80" stroke="white" stroke-width="3"/><text x="30" y="793" fill="white">250 m</text>'
            '<text x="145" y="770" fill="#7bca99">Verde: catálogo atual</text><text x="410" y="770" fill="#c7b46e">Amarelo: células propostas</text>'
            '<text x="145" y="795" fill="#ffaf59">Laranja: acesso OSM</text><text x="410" y="795" fill="#5fc3d5">Azul: costa OSM, sem máscara de terra</text>'
            '<text x="28" y="830" fill="#d0d7df" font-size="12">© OpenStreetMap contributors · ODbL-1.0 · openstreetmap.org/copyright · geometrias reais; ruas comuns representadas por eixos.</text></g></svg>\n').encode()


def main():
    if len(sys.argv) > 1 and sys.argv[1] == '--capture':
        capture(sys.argv[2])
        capture_terrain()
    elif '--capture-terrain' in sys.argv:
        capture_terrain()
    value, svg = prepare()
    files = {'plan.json': encoded(value), 'map.svg': svg}
    for name, data in files.items():
        path = OUT/name
        if '--check' in sys.argv:
            if not path.exists() or path.read_bytes() != data:
                print(sys.version)
                if path.exists() and name.endswith('.json'):
                    expected = json.dumps(json.loads(path.read_bytes()), sort_keys=True, indent=2).splitlines()
                    actual = json.dumps(json.loads(data), sort_keys=True, indent=2).splitlines()
                    print('\n'.join(islice(unified_diff(expected, actual, fromfile='versioned', tofile='generated', n=2), 80)))
                raise SystemExit('District preflight differs: '+name)
        else:
            OUT.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    print(json.dumps({'routeMeters': value['access']['meters'], 'newCells': value['cells']['new'],
                      'projection': {k:v for k,v in value['projection'].items() if k != 'controls'},
                      'activation': value['activation']}))


if __name__ == '__main__':
    main()
