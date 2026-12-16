"""Generate missing canonical 4m samples for the west catalog from the pinned DEM.
No network. Existing samples always win; never extrapolate outside the source tile.
"""
import json
from prepare_district import resampled_terrain, DEM_SOURCE
from prepare_regions import ROOT

def main():
    sample = resampled_terrain()
    previous = json.loads(DEM_SOURCE.read_bytes())['heights']
    core = json.loads((ROOT/'scripts/geography/centro-source.json').read_bytes())['dem']['heights']
    heights = {}
    for z in range(-1536, 513, 4):
        for x in range(-1536, 513, 4):
            key = f'{x}:{z}'
            if key not in previous and key not in core:
                heights[key] = sample(x,z)
    output = ROOT/'public/data/graphics-lab/coastal-west/west-dem.json'
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({'schema':1,'step':4,'heights':heights}, separators=(',',':'), sort_keys=True)+'\n',encoding='utf-8')
    print(f'West DEM: {len(heights)} additional samples from pinned tile')

if __name__ == '__main__':
    main()
