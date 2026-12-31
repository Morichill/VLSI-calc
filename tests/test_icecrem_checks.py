"""Exercise runner failures without distributing the original executable."""
import contextlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import icecrem_checks as checks


class CheckRunner(unittest.TestCase):
    def test_timeout_and_failure_do_not_skip_following_probes(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for name in ['Icecrem/icecrem.exe', 'src/kernel.js', 'ICECREM.html']:
                path = root / name
                path.parent.mkdir(exist_ok=True)
                path.write_bytes(b'local stub')
            report = root / 'results.json'
            args = ['checks', '--group', 'watcom', '--group', 'watcom', '--report', str(report)]
            outcomes = [subprocess.TimeoutExpired('first', 1), subprocess.CompletedProcess([], 3),
                        subprocess.CompletedProcess([], 0)]
            with patch.object(checks, 'ROOT', root), patch.object(sys, 'argv', args), \
                    patch.object(subprocess, 'run', side_effect=outcomes) as run, \
                    contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                with self.assertRaisesRegex(SystemExit, 'fortran, status_records'):
                    checks.main()
                saved = report.read_bytes()
                rows = json.loads(saved)['results']
                self.assertEqual([r['status'] for r in rows], ['timeout', 'failed', 'passed'])
                self.assertNotIn(str(root), saved.decode())
                for call in run.call_args_list:
                    self.assertEqual(call.kwargs['env']['PYTHONOPTIMIZE'], '0')
                    self.assertNotIn('--write', call.args[0])
                with self.assertRaises(SystemExit):
                    checks.main()
                self.assertEqual(run.call_count, 3)
                self.assertEqual(report.read_bytes(), saved)


if __name__ == '__main__':
    unittest.main()
