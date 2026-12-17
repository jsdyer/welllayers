"""Check the actual Python-to-JavaScript normalization and saved sample identities."""
from pathlib import Path
import json
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from ontario import collect, verify


class OntarioTests(unittest.TestCase):
    def sample(self, rows):
        config = dict(ontario_townships=['EXAMPLE'], ontario_candidate_limit=5, ontario_logs_per_township=2)
        with TemporaryDirectory() as raw:
            path = Path(raw) / 'on-wells-EXAMPLE.json'
            path.write_text(json.dumps(dict(features=[dict(attributes=dict(
                WELL_ID=key, GEOGRAPHIC_TOWNSHIP_NAME=town, GEO=';;;;0 m;' + end + '|'
            )) for key,town,end in rows])))
            return collect(config, Path(raw))

    def test_leading_decimal_keeps_its_position_in_bounded_sample(self):
        logs, status = self.sample([('11111', 'EXAMPLE', '.6 m'), ('22222', 'EXAMPLE', '0 m'),
                                    ('33333', 'EXAMPLE', '2 m'), ('44444', 'EXAMPLE', '4 m')])
        self.assertEqual([r['id'] for r in logs], ['11111', '33333'])
        self.assertEqual(status['coverage'][0]['selected_ids'], ['11111', '33333'])
        self.assertEqual([r['rejected'] for r in status['rejected']], ['22222'])
        verify(logs[::-1], status)
        for wrong in [dict(logs[0], id='44444'), dict(logs[0], place='ANOTHER')]:
            with self.assertRaises(ValueError):
                verify([wrong, logs[1]], status)

    def test_different_township_duplicate_or_reversed_results_stop_collection(self):
        first = ('11111', 'EXAMPLE', '1 m')
        second = ('22222', 'EXAMPLE', '2 m')
        for rows in ([first, first], [second, first], [first, ('22222', 'OTHER', '2 m')]):
            with self.assertRaisesRegex(ValueError, 'township'):
                self.sample(rows)
