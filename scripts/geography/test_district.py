"""Essential preparation contracts, written before the L4.0 implementation."""
import unittest
import prepare_district as d


class DistrictContracts(unittest.TestCase):
    def test_no_invented_connection_or_private_road(self):
        source = {'nodes': {'1': [0, 0], '2': [.001, 0], '3': [.001001, 0]},
                  'ways': [{'id': 'way/1', 'nodes': ['1', '2'], 'tags': {'highway': 'footway'}},
                           {'id': 'way/2', 'nodes': ['2', '3'], 'tags': {'highway': 'service', 'access': 'private'}}]}
        self.assertIsNone(d.route(source, '1', '3'))
        source['ways'][1]['tags'].pop('access')
        self.assertEqual(d.route(source, '1', '3')['nodes'], ['1', '2', '3'])
        source['ways'][1]['tags']['foot'] = 'use_sidepath'
        self.assertIsNone(d.route(source, '1', '3'))

    def test_water_is_not_closed_by_inventing_a_shore(self):
        ways = [{'id': 'way/1', 'nodes': ['1', '2'], 'tags': {'natural': 'coastline'}}]
        coast = d.hydrography({'ways': ways, 'relations': []})
        self.assertEqual(coast['coastlines'][0]['nodes'], ['1', '2'])
        self.assertFalse(coast['landMaskReady'])
        self.assertFalse(coast['coastlines'][0]['closed'])

    def test_capture_sanitizes_metadata_and_retains_water_members(self):
        import tempfile
        from pathlib import Path
        xml = '''<osm><bounds minlon="-48.569" minlat="-27.6015" maxlon="-48.5474" maxlat="-27.581"/>
          <node id="1" lon="-48.55" lat="-27.59" user="private-name" uid="123"/>
          <node id="2" lon="-48.551" lat="-27.591"/>
          <way id="1" version="3" user="private-name"><nd ref="1"/><nd ref="2"/>
          <tag k="natural" v="coastline"/><tag k="phone" v="do-not-publish"/></way>
          <way id="2" version="1"><nd ref="2"/><nd ref="1"/></way>
          <relation id="3" version="2"><member type="way" ref="2" role="inner"/>
          <member type="way" ref="999" role="outer"/><tag k="natural" v="water"/></relation></osm>'''
        previous = d.SOURCE
        try:
            with tempfile.TemporaryDirectory() as folder:
                raw = Path(folder)/'source.osm'; raw.write_text(xml, encoding='utf-8')
                d.SOURCE = Path(folder)/'sanitized.json'
                d.capture(raw)
                content = d.SOURCE.read_text(encoding='utf-8')
                self.assertNotIn('private-name', content)
                self.assertNotIn('do-not-publish', content)
                source = d.json.loads(content)
                self.assertEqual(source['license'], 'ODbL-1.0')
                self.assertEqual(len(source['ways']), 2)
                self.assertEqual(source['ways'][0]['version'], 3)
                self.assertEqual(d.hydrography(source)['waterRelations'][0]['missingMembers'], ['999'])
                raw.write_text(xml.replace('minlon="-48.569"', 'minlon="-48.6"'), encoding='utf-8')
                with self.assertRaises(ValueError):
                    d.capture(raw)
        finally:
            d.SOURCE = previous

    def test_supercover_cells_follow_segments_not_just_waypoints(self):
        self.assertEqual(d.corridor_cells([[0, 0], [768, 0]], 0), ['0:0', '1:0', '2:0', '3:0'])
        self.assertEqual(d.corridor_cells([[128, -128], [128, 128]], 0), ['0:-1', '0:0', '0:1', '1:-1', '1:0', '1:1'])

    def test_independent_projection_and_geodesic_control(self):
        origin = d.ORIGIN
        self.assertAlmostEqual(d.geodesic(origin, origin), 0)
        # Equatorial WGS84 degree, independent known ellipsoid control.
        self.assertAlmostEqual(d.geodesic([0, 0], [1, 0]), 111319.490793, places=4)
        for point in [[-48.5535985, -27.5865938], [-48.5699129, -27.5945985]]:
            x, z = d.local(point)
            back = d.geo(x, z)
            self.assertLess(max(abs(a-b) for a, b in zip(point, back)), 1e-10)
            self.assertLess(d.projection_error(point), 1)
        self.assertGreater(d.projection_error(d.geo(10000, 10000)), 5)

    def test_fail_closed_activation_gates(self):
        self.assertFalse(d.activation_gates(False, False, False)['enabled'])
        self.assertFalse(d.activation_gates(True, False, True)['enabled'])
        self.assertFalse(d.activation_gates(True, True, True, False)['enabled'])
        self.assertFalse(d.activation_gates(True, True, True)['enabled'])
        self.assertTrue(d.activation_gates(True, True, True, True)['enabled'])

    def test_prepared_plan_is_real_bounded_and_cannot_expand_runtime(self):
        import json
        plan, svg = d.prepare()
        source = json.loads(d.SOURCE.read_bytes())
        self.assertEqual(plan['status'], 'preparation-only')
        self.assertFalse(plan['runtimeEnabled'])
        self.assertFalse(plan['activation']['enabled'])
        self.assertLess(plan['projection']['maxPairDistanceErrorMeters'], 1)
        self.assertEqual(plan['access']['nodes'][-1], plan['shore']['node'])
        self.assertGreater(plan['access']['meters'], 1500)
        self.assertLess(plan['access']['meters'], 1700)
        ways = {w['id']: w for w in source['ways']}
        for a, b, way in zip(plan['access']['nodes'], plan['access']['nodes'][1:], plan['access']['ways']):
            edges = set(zip(ways[way]['nodes'], ways[way]['nodes'][1:]))
            self.assertTrue((a, b) in edges or (b, a) in edges)
        self.assertLessEqual(len(plan['cells']['combined']), 64)
        self.assertEqual(plan['resources']['residentLimit'], 6)
        self.assertEqual(plan['resources']['byteLimit'], 64*1024*1024)
        self.assertGreater(len(plan['cells']['coastIntersecting']), 0)
        self.assertGreater(len(plan['cells']['missingWithinEnvelope']), 0)
        self.assertFalse(plan['activation']['checks']['explicitSpatialSupport'])
        self.assertIn(b'OpenStreetMap', svg)
        # Determinism includes coastline topology, route, ownership and hashes.
        self.assertEqual(d.encoded(plan), d.encoded(d.prepare()[0]))
        self.assertEqual(len(plan['cells']['buildings']), len({b['id'] for b in plan['cells']['buildings']}))

    def test_pilot_dem_canonical_seams_and_no_extrapolation(self):
        sample = d.terrain_sampler()
        a = d.terrain_grid('-1:-4', sample)
        b = d.terrain_grid('-1:-5', sample)
        overlap = a.keys() & b.keys()
        self.assertGreater(len(overlap), 8000)
        for key in overlap:
            self.assertEqual(a[key], b[key])
        old = d.json.loads((d.ROOT/'scripts/geography/centro-source.json').read_bytes())['dem']
        # Existing heights retain exact source values, not a fresh resample.
        self.assertEqual(sample(-128, -128), old['heights']['-128:-128'])
        self.assertEqual(sample(-128., -128.), old['heights']['-128:-128'])
        with self.assertRaises(ValueError):
            sample(100000, 100000)
        with self.assertRaises(ValueError):
            sample(.5, 0)

    def test_pinned_dem_never_silently_resamples_missing_or_stale_data(self):
        import tempfile
        from pathlib import Path
        from unittest.mock import patch
        pinned = d.json.loads(d.DEM_SOURCE.read_bytes())
        key = next(iter(pinned['heights']))
        del pinned['heights'][key]
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'dem.json'
            path.write_bytes(d.encoded(pinned))
            with patch.object(d, 'DEM_SOURCE', path):
                sample = d.terrain_sampler()
                with self.assertRaises(ValueError):
                    sample(*map(int, key.split(':')))
                pinned['tileSha256'] = '0'*64
                path.write_bytes(d.encoded(pinned))
                with self.assertRaises(ValueError):
                    d.terrain_sampler()


if __name__ == '__main__':
    unittest.main()
