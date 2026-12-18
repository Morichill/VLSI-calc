"""Build the committed project in isolation, without the legacy EXE or developer caches."""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import sys

root = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as folder:
    dest = Path(folder)
    archive = dest / 'source.zip'
    run(['git', 'archive', '--format=zip', '--output', str(archive), 'HEAD'], cwd=root, check=True)
    with ZipFile(archive) as z:
        assert not any(name.lower().endswith(('.exe', '.lnk')) for name in z.namelist())
        z.extractall(dest)
    names = ['ICECREM.html', 'roadmap/plan.json', 'roadmap/BSU-1500.html', 'roadmap/1500.md']
    before = {name: (dest / name).read_bytes().replace(b'\r\n', b'\n') for name in names}
    run([sys.executable, 'tools/package.py'], cwd=dest, check=True)
    for name in names:
        generated = (dest / name).read_bytes()
        assert (generated if name == 'ICECREM.html' else generated.replace(b'\r\n', b'\n')) == before[name], name
    run(['node','tools/si_tables.js','--check'],cwd=dest,check=True)
    for name in ['tests/engine.js', 'tests/advanced.js']:
        run(['node', name], cwd=dest, check=True)
print('Clean build from HEAD passed')

