"""Verify the comparison against the closed form and open its exported report."""
import csv
from html.parser import HTMLParser
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/lesson-model-comparison.json')


def verify(result):
    source = json.loads(FIXTURE.read_bytes())
    assert result['conditions'] == source
    assert result['models']['a']['xUnit'] == 'min' and result['models']['b']['xUnit'] == 's'
    assert result['range'] == {'start':0,'end':300,'clipped':True}
    for i, row in enumerate(result['rows']):
        t = 10*i
        a = math.sqrt(100**2 + 160*t/60) - 100
        b = math.sqrt(4 + 3*t)
        assert math.isclose(row['x'],t,abs_tol=1e-12) and (row['xUnit'],row['yUnit']) == ('s','nm')
        assert math.isclose(row['a'],a,abs_tol=1e-12)
        assert math.isclose(row['b'],b,abs_tol=1e-12)
        assert math.isclose(row['delta'],b-a,abs_tol=1e-12)
        assert row['within'] == (abs(b-a) <= 8)
    assert result['summary']['matching'] == 3 and result['summary']['differing'] == 28


class ReportReader(HTMLParser):
    def __init__(self):
        super().__init__()
        self.reading = False
        self.raw = []

    def handle_starttag(self, tag, attrs):
        if tag == 'script' and dict(attrs).get('id') == 'lessonComparisonData':
            assert dict(attrs)['type'] == 'application/json'
            self.reading = True

    def handle_data(self, data):
        if self.reading:
            self.raw.append(data)

    def handle_endtag(self, tag):
        if tag == 'script':
            self.reading = False


def launch(page, language='en'):
    page.select_option('#lang',language)
    page.click('#course')
    page.click('#lessonComparisonLab')


def browser():
    from science import studio
    with studio() as page:
        launch(page)
        summary = page.locator('#lessonComparisonSummary')
        assert summary.get_attribute('data-end') == '300'
        assert summary.get_attribute('data-matching') == '3'
        assert page.locator('#lessonComparisonBands [data-within]').count() == 2
        assert page.locator('#lessonComparisonPlot svg').count() == 1
        with page.expect_download() as save:
            page.click('#sheetJSON')
        data = save.value.path().read_bytes()
        report = json.loads(data)
        verify(report)
        with page.expect_download() as save:
            page.click('#sheetCSV')
        with save.value.path().open(encoding='utf-8-sig', newline='') as exported:
            for entry,row in zip(csv.DictReader(exported),report['rows'],strict=True):
                assert (float(entry['x']),entry['xUnit'],entry['yUnit']) == (row['x'],'s','nm')
                assert math.isclose(float(entry['delta']),row['delta'],abs_tol=1e-12)
        with page.expect_download() as save:
            page.click('#lessonComparisonHTML')
        html = save.value.path().read_text(encoding='utf8')
        reader = ReportReader()
        reader.feed(html)
        assert json.loads(''.join(reader.raw)) == report
        assert '<svg' in html and 'O₂ · 1000 °C' in html and 'Si(111) · 1250 °C' in html

    with studio() as page:
        launch(page)
        summary = page.locator('#lessonComparisonSummary')
        picker = page.locator('#lessonComparisonOpen')
        changed = json.loads(data)
        changed['conditions']['axis']['end'] = 20
        picker.set_input_files({'name':'changed.json','mimeType':'application/json','buffer':json.dumps(changed).encode()})
        page.wait_for_function("document.querySelector('#lessonComparisonSummary')?.dataset.end==='20'")
        assert summary.get_attribute('data-differing') == '0'
        picker.set_input_files({'name':'model-comparison.json','mimeType':'application/json','buffer':data})
        page.wait_for_function("document.querySelector('#lessonComparisonSummary')?.dataset.end==='300'")
        page.select_option('#lessonComparison_xUnit','min')
        assert page.input_value('#lessonComparison_end') == '6'
        assert not summary.count()
        page.click('#sheetRun')
        assert summary.get_attribute('data-end') == '5'
        page.select_option('#lessonComparison_b','0')
        page.click('#sheetRun')
        assert summary.get_attribute('data-max-delta') == '0'
        assert summary.get_attribute('data-matching') == '31'
        page.select_option('#lessonComparison_b','12')
        page.fill('#lessonComparison_start','9')
        page.fill('#lessonComparison_end','12')
        page.click('#sheetRun')
        assert 'axis.overlap' in page.inner_text('#sheetError')
        assert not summary.count() and page.is_disabled('#sheetJSON')
        assert not page.locator('#lessonComparisonHTML').count()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder) / 'comparison.json'
        subprocess.run(['node','tests/lesson_comparison.cjs',str(result)],check=True)
        verify(json.loads(result.read_bytes()))
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        browser()
    print('Independent comparison, selected units and HTML report verified')
