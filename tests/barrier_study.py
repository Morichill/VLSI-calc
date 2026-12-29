"""Compare cell-centred well eigenvalues to continuum interface matching."""
import cmath
import json
import math
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory


def mismatch(energy, p):
    psi, flux = 0., 1.
    for layer in p['layers']:
        mass = layer['mass']
        k = cmath.sqrt((energy-layer['edgeMeV'])*mass/38.09982116)
        length = layer['ml']*p['monolayerNm']
        c, s = cmath.cos(k*length), cmath.sin(k*length)
        psi, flux = c*psi+mass*(s/k if k else length)*flux, c*flux-k*s*psi/mass
    return psi.real


def verify(reports):
    iv, anneal, well, screen, patches = reports
    assert len(iv['rows']) == 5
    for row in iv['rows']:
        expected = .82-.086**2/(2*8.617333262e-5*row['temperatureK'])
        assert math.isclose(row['barrierEv'], expected, abs_tol=1e-8)
    for row in anneal['rows']:
        expected = 112*.001*300**2*math.exp(-row['barrierEv']/(8.617333262e-5*300))
        assert math.isclose(expected, row['saturationA'])
    spec = well['conditions']
    assert spec['fieldKVcm'] == 0
    roots = []
    for i in range(1542):
        a, b = i/10, (i+1)/10
        if mismatch(a, spec)*mismatch(b, spec) >= 0:
            continue
        for _ in range(40):
            mid = (a+b)/2
            if mismatch(mid, spec)*mismatch(a, spec) <= 0:
                b = mid
            else:
                a = mid
        roots.append((a+b)/2)
    assert len(roots) == len(well['levelsMeV']) == 3
    for e, target, delta in zip(well['levelsMeV'], roots, well['shiftMeV']):
        assert abs(e-target) < min(.01, abs(e-delta-target)), (e, target)
    print('Independent continuum roots (meV)', roots)
    for row in screen['rows']:
        eps = 8.8541878128e-14*11.7
        recovered = 2*abs(row['potentialV'])*(row['capacitanceNfCm2']*1e-9)**2/(1.602176634e-19*eps)
        assert math.isclose(recovered, row['spaceChargeCm3'])
    for row in patches['rows']:
        fraction = row['fraction']
        expected = 1-fraction+fraction*math.exp(.17/(8.617333262e-5*300))
        assert math.isclose(expected, 10**row['log10CurrentRatio'])


def check_ui(reports):
    from science import studio
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#research')
        p.click('#barrierStudyLab')
        assert 'Synthetic data' in p.inner_text('#barrierStudySummary')
        assert '0.82' in p.inner_text('#barrierMetrics')
        for report in reports:
            method = report['conditions']['method']
            p.select_option('#barrierPreset', method)
            with p.expect_download() as save:
                p.click('#sheetJSON')
            result = json.loads(save.value.path().read_bytes())
            assert result['conditions'] == report['conditions']
            assert len(result['rows']) == len(report['rows'])
            if method == 'well':
                assert '30.335' in p.inner_text('#barrierStudyLevels')
            else:
                assert p.locator('#barrierTable tbody tr').count() == len(result['rows'])
        p.select_option('#barrierPreset', 'cheung')
        spec = reports[0]['conditions']
        spec['series'][0]['iv'][0][0] = 0
        p.fill('#barrierStudy_spec', json.dumps(spec))
        p.click('#sheetRun')
        assert 'iv[0].I' in p.inner_text('#sheetError')
        assert p.is_disabled('#sheetJSON') and not p.locator('#barrierTable').count()


if __name__ == '__main__':
    with TemporaryDirectory() as folder:
        path = Path(folder)/'reports.json'
        subprocess.run(['node', 'tests/barrier_study.cjs', str(path)], check=True)
        data = json.loads(path.read_bytes())
        verify(data)
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        check_ui(data)
