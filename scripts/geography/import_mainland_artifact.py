"""Restore the exact audited mainland candidate ZIP; no network or activation."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT/'docs/praca-v2/mainland-capture-129.json'
CACHE = 'scripts/geography/cache/mainland/'
CANDIDATE = 'public/data/graphics-lab/coastal-mainland/'

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    args = parser.parse_args()
    m = json.loads(MANIFEST.read_text())
    raw = args.archive.read_bytes()
    if sha(raw) != m['archiveSha256']:
        raise SystemExit('Archive SHA-256 mismatch')
    with zipfile.ZipFile(args.archive) as z:
        catalog = json.loads(z.read(CANDIDATE+'catalog.json'))
        expected = {CACHE+n for n in ['source.json','dem.json','preflight.json','audit.json']}
        expected.update({CANDIDATE+'catalog.json', CANDIDATE+'mask.json'})
        if catalog.get('runtimeEnabled') is not False or catalog.get('variant') != 'mainland':
            raise SystemExit('Candidate activation state is invalid')
        if len(catalog['regions']) != m['regions']:
            raise SystemExit('Region count mismatch')
        for region in catalog['regions']:
            name = region['file']
            if Path(name).name != name or not name.endswith('.json'):
                raise SystemExit('Invalid region file name')
            expected.add(CANDIDATE+name)
        if set(z.namelist()) != expected or len(z.namelist()) != len(expected):
            raise SystemExit('Unexpected archive member')
        if sha(z.read(CACHE+'source.json')) != m['sourceSha256'] or sha(z.read(CACHE+'dem.json')) != m['demSha256']:
            raise SystemExit('Source or DEM mismatch')
        for name in sorted(expected):
            dest = ROOT/name
            if not dest.resolve().is_relative_to(ROOT):
                raise SystemExit('Unsafe destination')
            if dest.exists() and dest.read_bytes() != z.read(name):
                raise SystemExit('Different existing file: '+name+'; move it before importing')
        for name in sorted(expected):
            dest = ROOT/name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(z.read(name))
    print('Exact mainland candidate restored; runtime remains disabled.')

if __name__ == '__main__':
    main()
