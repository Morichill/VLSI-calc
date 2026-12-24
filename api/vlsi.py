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
    if __package__:
        from .profile_archive import archive_from_run, write_hdf
    else:
        from profile_archive import archive_from_run, write_hdf
    write_hdf(archive_from_run(run), path)

if __name__ == '__main__':
    try:
        save_hdf(simulate(sys.argv[1]),sys.argv[2])
    except SimulationError as exc:
        print(json.dumps(exc.error),file=sys.stderr)
        sys.exit(3)
