"""Verify the focus exercise, changes of conditions and saved original predictions."""
import csv
import json
from math import exp, isclose
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/preliminary-forecast.json')


def verify(report):
    p = report['conditions']
    fixture = json.loads(FIXTURE.read_bytes())
    assert p['format'] == fixture['format']
    assert p['source'] == fixture['source'] and p['experiment'] == fixture['experiment']
    assert report['model']['units'] == {'x': 'µm', 'y': '%'}
    assert p['prediction']['experiment'] == fixture['prediction']['experiment']
    assert p['prediction']['trend'] == 'decreasing'
    assert report['comparison'] == {'observedTrend': 'peak', 'matches': False, 'changed': []}
    for i, row in enumerate(report['rows']):
        x = -1 + i/8
        assert row['x'] == x
        assert isclose(row['y'], 90*exp(-(x/.55)**2), rel_tol=1e-13)
        assert (row['xUnit'], row['yUnit']) == ('µm', '%')


def launch(page, language='en'):
    page.select_option('#lang', language)
    page.click('#course')
    page.click('#preliminaryForecastLab')


def browser():
    from science import studio
    with studio() as page:
        launch(page)
        summary = page.locator('#preliminaryForecastSummary')
        hypothesis = page.locator('#preliminaryForecast_hypothesis')
        plot = page.locator('#preliminaryForecastPlot svg')
        assert not plot.count() and page.is_disabled('#sheetJSON')
        page.click('#sheetRun')
        assert 'prediction.hypothesis' in page.inner_text('#sheetError')
        hypothesis.fill('The response should decrease on the full interval.')
        page.select_option('#preliminaryForecast_trend','decreasing')
        page.click('#sheetRun')
        assert summary.get_attribute('data-trend') == 'peak'
        assert summary.get_attribute('data-matches') == 'false' and plot.count()==1
        assert hypothesis.get_attribute('readonly') is not None
        assert page.is_disabled('#preliminaryForecast_trend')
        with page.expect_download() as save:
            page.click('#sheetJSON')
        raw = save.value.path().read_bytes()
        report = json.loads(raw)
        verify(report)
        with page.expect_download() as save:
            page.click('#sheetCSV')
        with save.value.path().open(encoding='utf-8-sig', newline='') as exported:
            for entry,row in zip(csv.DictReader(exported),report['rows'],strict=True):
                assert (float(entry['x']),entry['xUnit'],entry['yUnit']) == (row['x'],'µm','%')
                assert isclose(float(entry['y']),row['y'])
        page.fill('#preliminaryForecast_start','0')
        assert not plot.count() and page.is_disabled('#sheetJSON')
        assert hypothesis.input_value() == report['conditions']['prediction']['hypothesis']
        page.click('#sheetRun')
        assert summary.get_attribute('data-trend') == 'decreasing'
        assert summary.get_attribute('data-matches') == 'true'
        assert summary.get_attribute('data-changed') == 'start'
        assert page.is_disabled('#preliminaryForecast_trend')
        page.select_option('#preliminaryForecast_mode','0')
        assert page.input_value('#preliminaryForecast_end') == '120'
        page.click('#sheetRun')
        assert summary.get_attribute('data-trend') == 'increasing'

    with studio() as page:
        launch(page)
        picker = page.locator('#preliminaryForecastOpen')
        summary = page.locator('#preliminaryForecastSummary')
        picker.set_input_files({'name':'forecast.json','mimeType':'application/json','buffer':raw})
        assert summary.get_attribute('data-trend') == 'peak'
        assert page.input_value('#preliminaryForecast_hypothesis') == report['conditions']['prediction']['hypothesis']
        with page.expect_download() as save:
            page.click('#sheetJSON')
        assert json.loads(save.value.path().read_bytes()) == report
        broken = report['conditions']
        del broken['prediction']['trend']
        picker.set_input_files({'name':'broken.json','mimeType':'application/json','buffer':json.dumps(broken).encode()})
        page.wait_for_function("document.querySelector('#sheetError').textContent.includes('prediction.trend')")
        assert not summary.count() and page.is_disabled('#sheetJSON')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder) / 'forecast.json'
        subprocess.run(['node','tests/preliminary_forecast.cjs',str(result)],check=True)
        report = json.loads(result.read_bytes())
        verify(report)
        assert report['conditions']['prediction'] == json.loads(FIXTURE.read_bytes())['prediction']
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        browser()
    print('Independent focus model, units and immutable forecast exchange passed')
