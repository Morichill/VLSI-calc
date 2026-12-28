"""Verify unequal port impedances and orientation against an independent Z transform."""
import json
import re
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np


def verify(text, sample, rfestudio):
    keys = ('[Version] 2.0', '# Hz S RI R ', '[Number of Ports] 2',
            '[Two-Port Data Order] 21_12', '[Matrix Format] Full', '[End]')
    assert all(key in text for key in keys)
    ports = sample['ports']
    reference = np.array([port['targetOhm'] for port in ports])
    assert f'[Reference] {reference[0]} {reference[1]}' in text
    phase_delays = [port['orientation'] * (sample['commonPlane'] - port['plane']) * 1e-3 /
                    port['velocityMps'] for port in ports]
    match = re.search(r'^! Signed one-way delay per port \(s\): (.+)$', text, re.M)
    np.testing.assert_allclose([float(v) for v in match[1].split()], phase_delays, atol=1e-22, rtol=0)
    raw = np.loadtxt(text.split('[Network Data]\n', 1)[1].splitlines()[:-1])
    frequency = np.array([row['frequency'] * 1e9 for row in sample['samples']])
    np.testing.assert_array_equal(raw[:, 0], frequency)
    exported = (raw[:, 1::2] + 1j * raw[:, 2::2]).reshape(-1, 2, 2).transpose(0, 2, 1)
    expected = []
    old = np.diag(np.sqrt([port['referenceOhm'] for port in ports]))
    new = np.diag(1 / np.sqrt(reference))
    eye = np.eye(2)
    for hz, row in zip(frequency, sample['samples']):
        values = np.asarray(row['s'])
        s = (values[:, 0] + 1j * values[:, 1]).reshape(2, 2).T
        phase = np.diag(np.exp(-2j * np.pi * hz * np.array(phase_delays)))
        shifted = phase @ s @ phase
        # Convert to physical impedance, normalize and convert back to S.
        z = old @ (eye + shifted) @ np.linalg.inv(eye - shifted) @ old
        normalized = new @ z @ new
        expected.append((normalized - eye) @ np.linalg.inv(normalized + eye))
    np.testing.assert_allclose(exported, expected, atol=2e-13, rtol=0)
    if rfestudio:
        sys.path.insert(0, str(rfestudio / 'app'))
        from rf_network import parse_touchstone
        f, matrix, z0 = parse_touchstone(text, 'circuit-port.ts')
        np.testing.assert_array_equal(f, frequency)
        np.testing.assert_array_equal(z0, reference)
        np.testing.assert_array_equal(matrix, exported)


def check_ui(sample, rfestudio):
    from science import studio
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#research')
        p.click('#circuitPortLab')
        assert 'Reciprocal two-port' in p.inner_text('#circuitPortFlags')
        assert '50 Ω / 75 Ω' in p.inner_text('#circuitPortSummary')
        assert p.locator('#circuitPortSmith polyline').count() == 2
        with p.expect_download() as save:
            p.click('#circuitPortTouchstone')
        verify(save.value.path().read_text(), sample, rfestudio)
        sample['ports'][1]['targetOhm'] = 60
        p.fill('#circuitPort_spec', json.dumps(sample))
        assert not p.locator('#circuitPortSmith').count()
        p.click('#sheetRun')
        assert '50 Ω / 60 Ω' in p.inner_text('#circuitPortSummary')
        with p.expect_download() as save:
            p.click('#circuitPortTouchstone')
        verify(save.value.path().read_text(), sample, rfestudio)
        sample['ports'][1]['orientation'] = 0
        p.fill('#circuitPort_spec', json.dumps(sample))
        p.click('#sheetRun')
        assert 'ports[1].orientation' in p.inner_text('#sheetError')
        assert not p.locator('#circuitPortSummary').count()
        assert not p.locator('#circuitPortTouchstone').count() and p.is_disabled('#sheetCSV')


if __name__ == '__main__':
    rfe = Path('../RFEStudio').resolve() if '--rfe' in sys.argv else None
    if rfe:
        sys.argv.remove('--rfe')
    sample = json.loads(Path('examples/exchange/circuit-port.json').read_bytes())
    with TemporaryDirectory() as out:
        path = Path(out) / 'circuit-port.ts'
        subprocess.run(['node', 'tests/circuit_port.cjs', str(path)], check=True)
        asymmetric = json.loads(json.dumps(sample))
        asymmetric['commonPlane'] = 3
        asymmetric['ports'][0]['targetOhm'] = 65
        asymmetric['ports'][1]['referenceOhm'] = 55
        asymmetric['samples'][0]['s'] = [[.21, -.08], [.31, .10], [.12, -.17], [.04, .21]]
        verify(path.read_text(), asymmetric, rfe)
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        check_ui(sample, rfe)
    print('Touchstone impedances, frequency, orientation, plane shift and matrix order verified')
