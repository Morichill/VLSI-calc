"""Verify exported spectra against a separate characteristic-matrix calculation."""
import cmath
import json
import math
import subprocess
import sys
from itertools import pairwise
from pathlib import Path
from tempfile import TemporaryDirectory


def films_at(layers, wave):
    films = []
    for layer in layers:
        if 'spectrum' in layer:
            low, high = next((a, b) for a, b in pairwise(layer['spectrum']) if a[0] <= wave <= b[0])
            fraction = (wave-low[0])/(high[0]-low[0])
            index = complex(*low[1:]) + fraction*(complex(*high[1:])-complex(*low[1:]))
        else:
            index = complex(layer['n'], layer['k'])
        films.append((layer['thicknessNm'], index))
    return films


def reference(films, wave, angle, substrate, pol):
    sine = math.sin(math.radians(angle))

    def admittance(index):
        axial = cmath.sqrt(index*index-sine*sine)
        return axial if pol == 's' else index*index/axial

    a, b, c, d = 1, 0, 0, 1
    for thickness, index in films:
        phase = 2*math.pi*thickness/wave*cmath.sqrt(index*index-sine*sine)
        diagonal = cmath.cos(phase)
        off = -1j*cmath.sin(phase)
        y = admittance(index)
        a, b, c, d = (a*diagonal+b*off*y, a*off/y+b*diagonal,
                      c*diagonal+d*off*y, c*off/y+d*diagonal)
    front, back = admittance(1).real, admittance(substrate).real
    e, h = a+b*back, c+d*back
    den = front*e+h
    r = abs((front*e-h)/den)**2
    t = abs(2*front/den)**2*back/front
    return r, t, 1-r-t


def verify(result):
    assert result['format'] == 'VLSI.spectral-coating-result/1'
    assert result['units'] == {'wavelengthNm': 'nm', 'angleDeg': 'deg', 'R': '1', 'T': '1', 'A': '1'}
    spec = result['conditions']
    assert len(result['rows']) == spec['wavelengthNm']['count']*spec['angleDeg']['count']
    assert result['maximumBalanceError'] < 1e-11
    for row in result['rows']:
        wave, angle = row['wavelengthNm'], row['angleDeg']
        films = films_at(spec['layers'], wave)
        pols = ['s', 'p'] if spec['polarization'] == 'unpolarized' else [spec['polarization']]
        if spec['coherence'] == 'phase-averaged':
            idx = spec['averagedLayer']
            n = films[idx][1].real
            half_wave = wave/(2*math.sqrt(n*n-math.sin(math.radians(angle))**2))
            samples = []
            for step in range(128):
                films[idx] = (half_wave*(step+.5)/128, n)
                samples.extend(reference(films, wave, angle, spec['substrateN'], pol) for pol in pols)
        else:
            samples = [reference(films, wave, angle, spec['substrateN'], pol) for pol in pols]
        for key, values in zip('RTA', zip(*samples)):
            expected = sum(values)/len(values)
            assert math.isclose(row[key], expected, rel_tol=0, abs_tol=2e-12), (row, key, expected)


def check_ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#research')
        p.click('#spectralCoatingLab')
        assert p.locator('#spectralCoatingMaps svg').count() == 3
        cells = p.locator('[data-map="R"] rect[data-value]')
        assert cells.count() == 25
        assert abs(float(cells.nth(2).get_attribute('data-value'))) < 1e-12
        p.click('#spectralCoatingMode')
        assert 'Phase averaged' in p.inner_text('#spectralCoatingSummary')
        assert math.isclose(float(cells.nth(2).get_attribute('data-value')), 2/26)
        with p.expect_download() as save:
            p.click('#sheetJSON')
        exported = save.value.path().read_bytes()
        data = json.loads(exported)
        verify(data)
        p.locator('#sheetFile').set_input_files({'name': 'coating.json', 'mimeType': 'application/json', 'buffer': exported})
        p.wait_for_function("(saved) => document.querySelector('#spectralCoating_spec').value === saved", arg=exported.decode())
        assert 'Phase averaged' in p.inner_text('#spectralCoatingSummary')
        spec = data['conditions']
        spec['layers'][0]['k'] = .02
        p.fill('#spectralCoating_spec', json.dumps(spec))
        p.click('#sheetRun')
        assert 'lossless' in p.inner_text('#sheetError')
        assert not p.locator('#spectralCoatingMaps').count() and p.is_disabled('#sheetJSON')


if __name__ == '__main__':
    with TemporaryDirectory() as out:
        path = Path(out) / 'spectra.json'
        subprocess.run(['node', 'tests/spectral_coating.cjs', str(path)], check=True)
        for report in json.loads(path.read_bytes()):
            verify(report)
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        check_ui()
    print('Independent characteristic-matrix and phase integration checks passed')
