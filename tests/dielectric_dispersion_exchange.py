"""Reconstruct the exported complex permittivity using Python complex arithmetic."""
import csv
import io
import json
import math
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory


def verify(rows, data):
    conditions = data['conditions']
    assert len(rows) == 2
    for row in rows:
        assert row['material'] == conditions['material']
        assert row['model'] == 'Debye' and row['convention'] == 'exp(+iwt)'
        assert float(row['temperatureK']) == 303.15
        assert float(row['minHz']) == 1e5 and float(row['maxHz']) == 5e7
        assert math.isclose(float(row['epsilonInfinity']), 3.25)
    for point in conditions['samples']:
        frequency = point['frequencyHz']
        value = float(rows[0]['epsilonInfinity']) + sum(
            float(row['deltaEpsilon']) / (1 + 2j * math.pi * frequency * float(row['tauS']))
            for row in rows)
        assert math.isclose(value.real, point['epsilonReal'], abs_tol=1e-12)
        assert math.isclose(value.imag, point['epsilonImag'], abs_tol=1e-12)
        assert value.imag <= 0


def check_ui():
    from science import studio
    with studio() as p:
        p.select_option('#lang', 'en')
        p.click('#research')
        p.click('#dielectricDispersionLab')
        assert '3.25' in p.inner_text('#dielectricDispersionSummary')
        assert 'Passed' in p.inner_text('#dielectricDispersionSummary')
        assert p.locator('#dielectricDispersionPlots svg').count() == 3
        assert p.locator('#dielectricDispersionPlots svg').first.locator('circle').count() == 10
        with p.expect_download() as save:
            p.click('#sheetJSON')
        original = json.loads(save.value.path().read_bytes())
        spec = original['conditions']
        spec['material'] = 'Film, grade "A"'
        p.fill('#dielectricDispersion_spec', json.dumps(spec))
        assert p.is_disabled('#sheetJSON')
        p.click('#sheetRun')
        with p.expect_download() as save:
            p.click('#dielectricDispersionMaterial')
        table = list(csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig'))))
        verify(table, original)
        spec['samples'][0]['epsilonReal'] += .5
        p.fill('#dielectricDispersion_spec', json.dumps(spec))
        assert not p.locator('#dielectricDispersionPlots').count()
        p.click('#sheetRun')
        with p.expect_download() as save:
            p.click('#sheetJSON')
        changed = json.loads(save.value.path().read_bytes())
        assert changed['rmse'] > .01
        del spec['temperatureK']
        p.fill('#dielectricDispersion_spec', json.dumps(spec))
        p.click('#sheetRun')
        assert 'temperatureK' in p.inner_text('#sheetError')
        assert not p.locator('#dielectricDispersionMaterial').count()
        assert not p.locator('#dielectricDispersionPlots').count()


if __name__ == '__main__':
    with TemporaryDirectory() as out:
        path = Path(out) / 'dispersion.json'
        subprocess.run(['node', 'tests/dielectric_dispersion.cjs', str(path)], check=True)
        data = json.loads(path.read_bytes())
        verify(data['parameters'], data)
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        check_ui()
    print('Independent material reader verified coefficients, units, frequency band and temperature')
