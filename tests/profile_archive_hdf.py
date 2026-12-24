"""Check HDF5 schema, atomic replacement and the objects accessed by a hyperslab."""
import json
from pathlib import Path
import tempfile
from unittest.mock import patch
import sys

import h5py
import numpy as np

sys.path.insert(0, str(Path('api').resolve()))
from profile_archive import archive_from_run, profile_index, read_profile, write_hdf
from vlsi import simulate

run = simulate('examples/archive/two-stages.vlsi')
archive = archive_from_run(run)
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp) / 'result.h5'
    write_hdf(archive, path)
    assert [row['stage'] for row in profile_index(path)] == [0, 1]
    source = run['result']['plots'][1]
    accesses = []
    slices = []
    original_group = h5py.Group.__getitem__
    original_dataset = h5py.Dataset.__getitem__

    def group_get(group, name):
        if name != '/':
            accesses.append(group.name.rstrip('/') + '/' + name)
        return original_group(group, name)

    def dataset_get(dataset, args):
        slices.append((dataset.name, args))
        return original_dataset(dataset, args)

    with patch.object(h5py.Group, '__getitem__', group_get), patch.object(h5py.Dataset, '__getitem__', dataset_get):
        x, y = read_profile(path, 1, nodes=slice(8, 24), species=1)
    assert accesses == ['/1', '/1/chemical_cm3', '/1/x_um'], accesses
    assert slices == [('/1/x_um', slice(8, 24)), ('/1/chemical_cm3', (1, slice(8, 24)))]
    with h5py.File(path) as h:
        ds = h['1/chemical_cm3']
        assert ds.chunks == (1, 128)
        assert ds.attrs['unit'] == 'cm^-3' and ds.dims[1].label == 'depth'
        assert ds.dims[1][0].name == '/1/x_um'
        assert np.array_equal(x, h['1/x_um'][8:24])
        assert np.array_equal(y, ds[:][1, 8:24])
        assert np.array_equal(ds[:][1], source['curves'][1]['y'])
    x_si, sigma = read_profile(path, 1, 'sigma_S_cm', nodes=slice(0, 3))
    assert x_si.tolist() == source['x'][source['no']:source['no']+3]
    assert sigma.tolist() == source['electric']['sigma'][:3]
    broken = json.loads(json.dumps(archive))
    del broken['stages'][1]['chemical_cm3']
    original = path.read_bytes()
    try:
        write_hdf(broken, path)
    except ValueError as exc:
        assert str(exc) == 'stages[1].chemical_cm3'
    else:
        raise AssertionError('missing profile accepted')
    assert path.read_bytes() == original
    assert list(Path(tmp).iterdir()) == [path]

print('Profile archive schema, exact layers, silicon axis, read isolation and atomic update passed')
