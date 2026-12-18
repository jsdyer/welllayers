import gzip
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from alberta import assemble, publish, MATERIALS, FIELDS


class AlbertaTests(unittest.TestCase):
    stamp = '2026-12-17'
    wells = [('21', '40000', '52.200764', '-112.363697'),
             ('32', '40001', '52.210000', '-112.300000')]
    reports = [('51', '21', '195', '2001-09-13'),
               ('52', '21', '204', '2001-02-29')]
    layers = [('40000', '51', '2', 'Clay'), ('40000', '51', '1', 'Shale'),
              ('40000', '51', '2', 'Sand'), ('40000', '51', '0', 'Unknown')]

    def test_preserves_reports_and_tied_bottoms_in_any_order(self):
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder)
            editions = []
            for reverse in [False, True]:
                tables = [self.wells, self.reports, self.layers]
                if reverse:
                    tables = [reversed(t) for t in tables]
                points, counts = assemble(*tables, self.stamp)
                publish(folder, points, counts, self.stamp)
                editions.append({p.name: p.read_bytes() for p in folder.iterdir()})
            self.assertEqual(editions[0], editions[1])
            self.assertEqual(counts['invalid_dates'], 1)
            self.assertEqual(counts['invalid_bottoms'], 1)
            self.assertEqual(counts['published_rows'], 3)
            self.assertEqual(counts['with_depth'], 1)
            self.assertEqual(counts['with_layers'], 1)
            index = json.loads(gzip.decompress(editions[0]['index.json.gz']))
            self.assertEqual(index, [40000, 52201, -112364, 204, 40001, 52210, -112300, None])
            first, second = json.loads(gzip.decompress(editions[0]['0.json.gz']))
            self.assertEqual(second, [40001, []])
            self.assertEqual(first[1][0][:3], [51, '2001-09-13', 195])
            self.assertEqual([MATERIALS[c] for _, c in first[1][0][3]], ['Shale', 'Clay', 'Sand'])
            self.assertEqual(first[1][1], [52, None, 204, []])

    def test_rejects_incomplete_or_mismatched_joins(self):
        for wells, reports, rows in [
            (self.wells * 2, self.reports, self.layers),
            (self.wells, self.reports * 2, self.layers),
            (self.wells[1:], self.reports, self.layers),
            (self.wells, self.reports, [('40001', '51', '2', 'Clay')]),
            (self.wells, self.reports[1:], self.layers),
            (self.wells, self.reports, [('40000', '51', 'NaN', 'Clay')])
        ]:
            with self.assertRaises((KeyError, ValueError)):
                assemble(wells, reports, rows, self.stamp)

    def test_free_text_is_never_retained(self):
        self.assertEqual(set(FIELDS), {'Wells', 'Well_Reports', 'Lithologies'})
        for field in sum(FIELDS.values(), ()):
            self.assertNotRegex(field.lower(), 'owner|address|driller|name|description|comment')
        with self.assertRaisesRegex(ValueError, 'material code'):
            assemble(self.wells, self.reports, [('40000','51','2','private note')], self.stamp)
