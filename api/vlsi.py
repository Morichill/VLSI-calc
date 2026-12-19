"""Headless API. NumPy and h5py are imported only for array conversion/export."""
from pathlib import Path
import json
import subprocess
import sys

class SimulationError(ValueError):
    def __init__(self, error):
        self.error = error
        super().__init__(error['code'])

def simulate(project):
    raw = Path(project).read_bytes() if isinstance(project, (str, Path)) else json.dumps(project).encode()
    proc = subprocess.run(['node', str(Path(__file__).with_name('run.cjs')), '-'],
                          input=raw, capture_output=True, timeout=180)
    if proc.returncode:
        raise SimulationError(json.loads(proc.stderr))
    return json.loads(proc.stdout)

def arrays(run, stage=-1, channel='y'):
    import numpy as np
    if channel not in ('y','active'):
        raise ValueError(channel)
    r = run['result']['plots'][stage]
    return np.asarray(r['x']), np.asarray([v[channel] for v in r['curves']], dtype=np.float64)

def save_hdf(run, path):
    import h5py
    with h5py.File(path, 'w') as h:
        h.attrs['environment'] = json.dumps(run['environment'])
        for index, stage in enumerate(run['result']['plots']):
            group = h.create_group(str(index))
            x, chemical = arrays(run, index)
            group.create_dataset('x_um', data=x)
            group.create_dataset('chemical_cm3', data=chemical)
            group.create_dataset('active_cm3', data=arrays(run,index,'active')[1])
            group.attrs['elements'] = [r['symbol'] for r in stage['curves']]
            if stage.get('electric',{}):
                group.create_dataset('sigma_S_cm', data=stage['electric']['sigma'])
                group.attrs['first_si'] = stage['no']

if __name__ == '__main__':
    try:
        save_hdf(simulate(sys.argv[1]),sys.argv[2])
    except SimulationError as exc:
        print(json.dumps(exc.error),file=sys.stderr)
        sys.exit(3)
