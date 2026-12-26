import csv
import io
import json
import math
from pathlib import Path
from science import studio

fixture = Path('examples/devices/joint-calibration.json')
spec = json.loads(fixture.read_bytes())
with studio() as p:
    p.select_option('#lang', 'en')
    p.click('#research')
    p.click('#jointCalibrationLab')
    p.set_input_files('#sheetFile', fixture)
    p.wait_for_selector('#jointCalibrationSeries tbody tr')
    assert p.locator('#jointCalibrationSeries tbody tr').count() == 3
    assert p.locator('#jointCalibrationSelect').input_value() == 'validation'
    assert p.locator('#jointCalibrationPlots svg').count() == 2
    with p.expect_download() as save:
        p.click('#sheetJSON')
    result = json.loads(save.value.path().read_bytes())
    assert result['conditions'] == spec and result['units']['rateAtReferencePerS'] == 's^-1'
    assert result['suitable'] and math.isclose(result['activationEv'], .82)
    value = p.locator('#jointCalibrationSummary span', has_text='RMSE / σ').locator('b').inner_text()
    assert math.isclose(float(value), result['control']['rmseSigma'], rel_tol=1e-6)
    p.select_option('#jointCalibrationSelect', 'film_A')
    assert p.locator('#jointCalibrationPlots svg').count() == 2
    with p.expect_download() as save:
        p.click('#sheetCSV')
    rows = csv.DictReader(io.StringIO(save.value.path().read_text(encoding='utf-8-sig')))
    for row, expected in zip(rows, result['rows'], strict=True):
        assert row['seriesId'] == expected['seriesId'] and row['split'] == expected['split']
        assert math.isclose(float(row['predictedPerS']), expected['predictedPerS'], rel_tol=1e-12)
    shifted = {**spec, 'series': [s if s['split'] == 'fit' else
                {**s, 'points': [{**point, 'ratePerS': 1.5*point['ratePerS']} for point in s['points']]}
                for s in spec['series']]}
    p.fill('#jointCalibration_spec', json.dumps(shifted))
    assert p.locator('#jointCalibrationSummary').count() == 0 and p.is_disabled('#sheetJSON')
    p.click('#sheetRun')
    assert 'Outside tolerance' in p.inner_text('#jointCalibrationSummary')
    with p.expect_download() as save:
        p.click('#sheetJSON')
    changed = json.loads(save.value.path().read_bytes())
    assert changed['activationEv'] == result['activationEv'] and changed['fit'] == result['fit']
    broken = {key: value for key, value in spec.items() if key != 'series'}
    p.fill('#jointCalibration_spec', json.dumps(broken))
    p.click('#sheetRun')
    assert 'series' in p.inner_text('#sheetError')
    assert p.locator('#jointCalibrationSummary').count() == 0 and p.is_disabled('#sheetCSV')
print('Joint calibration plots, train/control split, changed suitability and exports passed')
