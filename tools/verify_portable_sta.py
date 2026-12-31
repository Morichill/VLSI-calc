"""Exercise the packaged CLI against STA records without loading the checkout's solver."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile
import zipfile


ROOT = Path(__file__).resolve().parents[1]


def verify(archive):
    cases = json.loads(subprocess.check_output(
        ['node', 'tests/legacy_status.cjs', '--lists'], cwd=ROOT))
    with tempfile.TemporaryDirectory() as dest, zipfile.ZipFile(archive) as bundle:
        assert len(set(bundle.namelist())) == len(bundle.namelist())
        assert bundle.testzip() is None
        # Extract only the expected runtime. Check it before invoking Node.
        for name in ('api/run.cjs', 'src/engine.js', 'src/kernel.js', 'src/paths.js',
                     'src/macros.js', 'src/studioReader.js', 'examples/passport/oxidation.vlsi'):
            data = bundle.read(name)
            assert data.replace(b'\r\n', b'\n') == (ROOT/name).read_bytes().replace(b'\r\n', b'\n'), name
            bundle.extract(name, dest)
        cli = ['node', 'api/run.cjs']
        for family, records in cases.items():
            for record in records:
                route = dict(name='test.ice', source='STAT-R FILE=checkpoint.sta\nPLOT',
                             files={'checkpoint.sta': record})
                project = dict(format='VLSI-Studio', version=1, name='STA', active=0, routes=[route])
                run = subprocess.run([*cli, '-'], cwd=dest, input=json.dumps(project).encode(),
                                     capture_output=True, timeout=60)
                if family == 'valid':
                    assert run.returncode == 0, run.stderr
                    result = json.loads(run.stdout)
                    assert result['format'] == 'VLSI.result/1'
                    assert len(result['result']['plots'][0]['x']) == 50
                else:
                    assert run.returncode == 3, run.stderr
                    assert json.loads(run.stderr)['code'] == 'PROFILE'
            print('Portable STA', family, len(records))
        demo = subprocess.check_output([*cli, 'examples/passport/oxidation.vlsi'], cwd=dest, timeout=60)
        assert json.loads(demo)['result']['plots']
        print('Portable oxidation demo passed')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path, nargs='?', default=ROOT/'ICECREM-portable.zip')
    verify(parser.parse_args().archive)
