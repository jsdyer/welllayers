"""Index public well tags and rounded BC coordinates without personal fields."""
from datetime import datetime, timezone
import gzip
import json
from pathlib import Path
import sys
import time
from urllib.request import urlopen

BASE = 'https://apps.nrs.gov.bc.ca/gwells/api/v2/wells/locations'
OUT = Path(__file__).resolve().parents[1] / 'web/data/bc-index.json.gz'


def point(record):
    tag = int(record['well_tag_number'])
    if record.get('latitude') is None or record.get('longitude') is None:
        return None
    lat, lng = float(record['latitude']), float(record['longitude'])
    if not (48 <= lat <= 60.1 and -140 < lng < -113):
        return None
    return [tag, round(lat*1000), round(lng*1000)]


def main():
    rows = {}
    offset, count = 0, None
    while count is None or offset < count:
        url = f'{BASE}?limit=5000&offset={offset}'
        for attempt in range(4):
            try:
                block = json.load(urlopen(url, timeout=70))
                break
            except (OSError, ValueError):
                if attempt == 3:
                    raise
                time.sleep(2**attempt)
        if count is None:
            count = block['count']
        if count != block['count'] or not block['results'] or block['offset'] != offset:
            raise ValueError('Check provincial index page')
        for record in block['results']:
            row = point(record)
            if row:
                if row[0] in rows:
                    raise ValueError('Duplicated well tag')
                rows[row[0]] = row
        offset += len(block['results'])
        print(offset, count, len(rows), flush=True)
        time.sleep(.3)
    if offset != count or len(rows)<100000:
        raise ValueError('Incomplete index')
    output = dict(retrieved=datetime.now(timezone.utc).date().isoformat(),
                  points=sorted(rows.values()))
    OUT.write_bytes(gzip.compress(json.dumps(output,separators=(',',':')).encode(),mtime=0))


if __name__=='__main__':
    main()
