import unittest
from prepare_mainland import BBOX, cells, projection_audit, capture, bridge_audit
from prepare_regions import ROOT
import json

def xml(body,bounds=BBOX):
    w,s,e,n=bounds
    return (f'<osm version="0.6"><bounds minlon="{w}" minlat="{s}" maxlon="{e}" maxlat="{n}"/>'+body+'</osm>').encode()

class MainlandPreflight(unittest.TestCase):
    def test_projection_and_cells(self):
        ids=cells()
        self.assertEqual(len(ids),38)
        self.assertEqual(len(set(ids)),38)
        audit=projection_audit(ids)
        self.assertLessEqual(audit['maxEnuErrorMeters'],1)
        self.assertLessEqual(audit['maxDistanceErrorMeters'],1)
        self.assertFalse(audit['runtimeEnabled'])

    def test_capture_filters_contributor_metadata(self):
        value=capture(xml('<node id="1" lat="-27.59" lon="-48.57" user="Example"/><node id="2" lat="-27.59" lon="-48.571"/><way id="5" version="1" user="Example"><nd ref="1"/><nd ref="2"/><tag k="highway" v="residential"/><tag k="name" v="Example road"/><tag k="note" v="not retained"/></way>'))
        self.assertEqual(value['ways'][0]['id'],'way/5')
        self.assertEqual(value['ways'][0]['tags'],{'highway':'residential','name':'Example road'})
        self.assertNotIn('user',value['ways'][0])
        self.assertEqual(value['license'],'ODbL-1.0')

    def test_incomplete_source_rejected(self):
        with self.assertRaises(ValueError):
            capture(xml('<way id="5" version="1"><nd ref="1"/><tag k="highway" v="residential"/></way>'))
        with self.assertRaises(ValueError):
            capture(xml('',[-48.569,-27.6015,-48.5474,-27.581]))
        with self.assertRaises(ValueError):
            bridge_audit({'ways':[],'nodes':{}})

    def test_old_snapshot_does_not_cover_mainland(self):
        old=json.loads((ROOT/'scripts/geography/district-source.json').read_bytes())
        self.assertGreater(old['bbox'][0],BBOX[0])
        self.assertNotEqual(old['bbox'],BBOX)

if __name__=='__main__':
    unittest.main()
