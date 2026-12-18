"""Make a reviewed, dated Alberta edition from AWWID. No live lookups or owner joins."""
from collections import Counter
import csv
from datetime import date, datetime
import gzip
from hashlib import sha256
import json
import math
from pathlib import Path
import shutil
import subprocess
import tempfile
import urllib.request
import zipfile
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://groundwater.alberta.ca/WaterWells/Download/DownloadDatabase/?isAwwid=True'
MATERIALS = ['Material unrecorded', *Path(__file__).with_name('ab-materials.txt').read_text().splitlines()]
CHUNK = 10000
FIELDS = {
    'Wells': ('Well_ID', 'GIC_Well_ID', 'Latitude', 'Longitude'),
    'Well_Reports': ('Well_Report_ID', 'Well_ID', 'Total_Depth_Drilled', 'Drilling_End_Date'),
    'Lithologies': ('GIC_Well_ID', 'Well_Report_ID', 'Depth', 'Material')
}


def selected(db, table):
    """Read a pipe, retaining only typed fields. Check against the Access table count."""
    expected = int(subprocess.check_output(['mdb-count', db, table]))
    command = ['mdb-export', '-T', '%Y-%m-%d', '-D', '%Y-%m-%d', db, table]
    with subprocess.Popen(command, stdout=subprocess.PIPE, encoding='utf-8') as process:
        try:
            stream = csv.reader(process.stdout, strict=True)
            header = next(stream)
            indices = [header.index(k) for k in FIELDS[table]]
            count = 0
            for count, row in enumerate(stream, 1):
                if len(row) != len(header):
                    raise ValueError(f'Malformed row in {table}')
                yield tuple(row[i] for i in indices)
        finally:
            process.stdout.close()
        if process.wait() or count != expected:
            raise ValueError(f'Incomplete {table} export')


def positive(value):
    z = float(value or 0)
    if not math.isfinite(z):
        raise ValueError('Invalid source depth')
    if z > 0:
        return int(z) if z.is_integer() else z
    return None


def assemble(wells, reports, lithologies, retrieved):
    # Wells is keyed internally by Well_ID. Only GIC_Well_ID goes on the map.
    keys, points, index = {}, {}, {}
    counts = Counter()
    for internal, gic, lat, lon in wells:
        key, number = int(internal), int(gic)
        a, b = float(lat), float(lon)
        if number <= 0 or key in keys or number in points:
            raise ValueError('Duplicate or invalid well ID')
        if not (48.9 <= a <= 60.1 and -120.1 <= b <= -109.9):
            raise ValueError('Check Alberta coordinates')
        keys[key] = number
        points[number] = [round(a*1000), round(b*1000), []]
    counts['wells'] = len(points)
    for report, internal, depth, completed in reports:
        rid, gic = int(report), keys.get(int(internal))
        if not gic or rid <= 0 or rid in index:
            raise ValueError('Unlinked or duplicate drilling report')
        if completed:
            try:
                completed = date.fromisoformat(completed).isoformat()
            except ValueError:
                completed = ''
            if not '1800-01-01' <= completed <= retrieved:
                completed = ''
                counts['invalid_dates'] += 1
        record = [rid, completed or None, positive(depth), []]
        points[gic][2].append(record)
        index[rid] = (gic, record[-1])
    counts['reports'] = len(index)
    del keys
    dictionary = {label: code for code, label in enumerate(MATERIALS)}
    dictionary[''] = 0
    for gic, report, depth, label in lithologies:
        counts['material_rows'] += 1
        if label not in dictionary:
            raise ValueError('Review the new material code before publication')
        number, layers = index[int(report)]
        if int(gic) != number:
            raise ValueError('Mismatched lithology and report IDs')
        bottom = positive(depth)
        if bottom is None:
            counts['invalid_bottoms'] += 1
        else:
            layers.append((bottom, dictionary[label]))
            counts['published_rows'] += 1
    return points, counts


def put(path, payload):
    raw = json.dumps(payload, separators=(',', ':'), allow_nan=False).encode()
    path.write_bytes(gzip.compress(raw, compresslevel=6, mtime=0))
    return sha256(path.read_bytes()).hexdigest()


def publish(directory, points, counts, retrieved):
    # Sharing a range of IDs per request keeps an exact well number out of the URL.
    hashes, flat, chunk = {}, [], []
    for i, number in enumerate(sorted(points), 1):
        lat, lon, reports = points[number]
        reports.sort(key=lambda report: (report[1] or '', report[0]), reverse=True)
        for report in reports:
            report[3].sort()
        deepest = max((r[2] for r in reports if r[2] is not None), default=None)
        counts['with_depth'] += deepest is not None
        counts['with_layers'] += any(r[3] for r in reports)
        flat.extend([number, lat, lon, deepest])
        chunk.append([number, reports])
        if i % CHUNK == 0 or i == len(points):
            name = f'{(i-1)//CHUNK}.json.gz'
            hashes[name] = put(directory / name, chunk)
            chunk = []
    hashes['index.json.gz'] = put(directory / 'index.json.gz', flat)
    meta = dict(retrieved=retrieved, counts=dict(sorted(counts.items())), materials=MATERIALS, chunk=CHUNK, sha256=hashes)
    (directory / 'edition.json').write_text(json.dumps(meta, indent=2)+'\n')


def verify(directory):
    meta = json.loads((directory / 'edition.json').read_text())
    date.fromisoformat(meta['retrieved'])
    n = meta['counts']
    if (n['wells'] < 450000 or n['reports'] < 450000 or n['material_rows'] < 2600000
            or n['with_layers'] < 200000 or n['with_depth'] < 200000
            or n['material_rows'] != n['published_rows'] + n.get('invalid_bottoms', 0)
            or meta['materials'] != MATERIALS or meta['chunk'] != CHUNK):
        raise ValueError('Check Alberta edition coverage and fields')
    expected = {f'{i}.json.gz' for i in range(math.ceil(n['wells']/CHUNK))} | {'index.json.gz'}
    if set(meta['sha256']) != expected or {p.name for p in directory.iterdir()} != expected | {'edition.json'}:
        raise ValueError('Incomplete Alberta edition')
    for name, digest in meta['sha256'].items():
        if sha256((directory/name).read_bytes()).hexdigest() != digest:
            raise ValueError('Alberta data does not match the edition')
    return meta


def refresh():
    target = ROOT / 'web/data/ab'
    with tempfile.TemporaryDirectory(dir=ROOT) as temp:
        stage = Path(temp)
        archive = stage / 'Well_Reports.zip'
        with urllib.request.urlopen(URL, timeout=240) as response, archive.open('wb') as output:
            shutil.copyfileobj(response, output)
        retrieved = datetime.now(ZoneInfo('America/Edmonton')).date().isoformat()
        with zipfile.ZipFile(archive) as source:
            if source.namelist() != ['Well_Reports.mdb']:
                raise ValueError('Unexpected AWWID archive')
            db = source.extract('Well_Reports.mdb', stage)
        points, counts = assemble(*(selected(db, table) for table in FIELDS), retrieved)
        edition = stage / 'ab'
        edition.mkdir()
        publish(edition, points, counts, retrieved)
        verify(edition)
        if target.exists():
            previous = verify(target)
            if retrieved < previous['retrieved'] or any(
                    counts[k] < previous['counts'][k] for k in ['wells', 'reports', 'material_rows']):
                raise ValueError('Review reduced or older Alberta coverage before replacing the edition')
            target.rename(stage/'previous')
        try:
            edition.rename(target)
        except OSError:
            if (stage/'previous').exists():
                (stage/'previous').rename(target)
            raise
        print(retrieved, counts)


if __name__ == '__main__':
    refresh()
