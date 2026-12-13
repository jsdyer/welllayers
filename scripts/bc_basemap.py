"""Build a local BC locator. See README for credited source versions."""
import json
from pathlib import Path
import sys

WEB=Path(__file__).resolve().parents[1]/'web'/'data'


def build(geojson, geonames):
    features=json.loads(Path(geojson).read_text())['features']
    bc=next(s for s in features if s['properties']['iso_3166_2']=='CA-BC')
    rings=[[[round(x,4),round(y,4)] for x,y in poly[0]] for poly in bc['geometry']['coordinates']]
    towns=[]
    for line in Path(geonames).read_text().splitlines():
        if line.startswith('[') and ',"BC",' in line:
            name,prov,lat,lng,zone=json.loads(line.rstrip(','))
            towns.append([name,lat,lng])
    if not rings or len(towns)<100:
        raise ValueError('Check source files')
    (WEB/'bc-map.json').write_text(json.dumps(dict(rings=rings,towns=towns),separators=(',',':'),ensure_ascii=False)+'\n')


if __name__=='__main__':
    build(*sys.argv[1:])
