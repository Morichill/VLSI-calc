"""Use h5py to read the offline writer output and the UI download."""
import io
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import h5py
import numpy as np


def verify(data, expected_x, expected_power):
    with h5py.File(io.BytesIO(data), 'r') as h:
        assert h.attrs['format'] == b'VLSI.thermal-exchange-hdf5/1'
        assert h.attrs['axis_order'] == b'y,x'
        assert h['target/temperature_K'].attrs['unit'] == b'K'
        assert h['target/power_W'].attrs['unit'] == b'W'
        assert h['target/x_edges_m'].attrs['unit'] == b'm'
        np.testing.assert_allclose(h['translation_m'][:], [0.01, 0.02])
        np.testing.assert_allclose(h['source/x_edges_m'][:], [.01, .011, .013])
        np.testing.assert_allclose(h['source/y_edges_m'][:], [.02, .021, .022])
        np.testing.assert_allclose(h['source/temperature_K'][:], [[293.15, 303.15], [313.15, 323.15]])
        np.testing.assert_allclose(h['target/x_edges_m'][:], expected_x)
        np.testing.assert_allclose(h['target/y_edges_m'][:], [.02, .0205, .022])
        np.testing.assert_allclose(h['target/power_W'][:], expected_power, rtol=0, atol=1e-12)
        assert h['target/temperature_K'].shape == np.shape(expected_power)
        assert h['target/center_delta_K'].shape == np.shape(expected_power)
        assert h['source/power_W'][:].sum() == h['target/power_W'][:].sum() == 16
        np.testing.assert_allclose(h['target/temperature_K'][0, -1], 303.15, rtol=0, atol=1e-12)


def check_ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#research')
        p.click('#thermalExchangeLab')
        assert '16' in p.inner_text('#thermalExchangeSummary')
        assert p.locator('#thermalExchangeSlice polyline').count() == 2
        assert p.locator('#thermalExchangeError rect').count() == 4
        with p.expect_download() as save:
            p.click('#thermalExchangeHdf')
        verify(save.value.path().read_bytes(), [.01, .012, .013], [[1.5, 1], [8.5, 5]])
        with p.expect_download() as save:
            p.click('#sheetJSON')
        report = json.loads(save.value.path().read_bytes())
        assert report['rows'][0]['deltaK'] == -5
        assert report['rows'][0]['temperatureK'] == 298.15
        spec = report['conditions']
        spec['target']['xEdges'] = [10, 10.5, 12, 13]
        p.fill('#thermalExchange_spec', json.dumps(spec))
        assert not p.locator('#thermalExchangeHdf').count()
        p.click('#sheetRun')
        assert p.locator('#thermalExchangeError rect').count() == 6
        spec['target']['xEdges'][-1] = 14
        p.fill('#thermalExchange_spec', json.dumps(spec))
        p.click('#sheetRun')
        assert 'target.xEdges' in p.inner_text('#sheetError')
        assert not p.locator('#thermalExchangeSummary').count()
        assert not p.locator('#thermalExchangeHdf').count() and p.is_disabled('#sheetJSON')


if __name__ == '__main__':
    with TemporaryDirectory() as out:
        sample = Path(out) / 'thermal.h5'
        subprocess.run(['node', 'tests/thermal_exchange.cjs', str(sample)], check=True)
        verify(sample.read_bytes(), [.01, .0105, .012, .013], [[.25, 1.25, 1], [1.75, 6.75, 5]])
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        check_ui()
    print('Independent HDF5 reader verified axes, units, array order, translation and power')
