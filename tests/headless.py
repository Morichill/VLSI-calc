from science import studio
from pathlib import Path
import os, json, tempfile, sys, subprocess, shutil
sys.path.insert(0, str(Path('api').resolve()))
from vlsi import simulate, arrays, SimulationError
import jsonschema, h5py
example=Path('api/pn.json')
p=json.loads(example.read_text())
jsonschema.validate(p,json.loads(Path('api/project-v1.schema.json').read_text()))
run=simulate(example)
with studio() as page:
    page.evaluate('raw=>hydrate(raw)',example.read_text())
    page.wait_for_function('current?.curves?.length===2 && current.curves[1].symbol==="P" && !worker')
    x,chemical=arrays(run)
    assert page.evaluate('current.x')==x.tolist()
    assert json.loads(page.evaluate('JSON.stringify(current.curves.map(v=>v.y))'),parse_int=float)==chemical.tolist()
    assert json.loads(page.evaluate('JSON.stringify(current.curves.map(v=>v.active))'),parse_int=float)==arrays(run,channel='active')[1].tolist()
assert len(run['environment']['project'])==64
for bad,code in [({**p,'version':2},'PROJECT_V1'),({**p,'active':9},'PROJECT_V1')]:
    try:simulate(bad)
    except SimulationError as e:assert e.error['code']==code
    else:raise AssertionError
with tempfile.TemporaryDirectory() as folder:
    shutil.copy(example,folder)
    src=''.join(json.loads(Path('api/example.ipynb').read_text())['cells'][0]['source'])
    subprocess.run([sys.executable,'-c','import sys;sys.path.insert(0,'+repr(str(Path('api').resolve()))+')\n'+src],cwd=folder,check=True,env={**os.environ,'PYTHONPATH':os.pathsep.join(str(Path(d).resolve()) for d in os.environ.get('PYTHONPATH','').split(os.pathsep))})
    with h5py.File(Path(folder)/'pn.h5') as f:
        assert f['0/chemical_cm3'][:].tolist()==chemical.tolist()
print('CLI, JSON Schema, Python, HDF5 and notebook match UI')
