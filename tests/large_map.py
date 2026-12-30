"""Verify large-map level of detail and whole-map and window data exports."""
import csv
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/large-map.json')


def verify_map(data):
    p = json.loads(FIXTURE.read_bytes())
    assert data['conditions']['data'] == p['data']
    assert data['conditions']['units'] == {'position': 'mm', 'value': 'nm'}
    assert data['summary']['minimumAt'] == {'x': 90.5, 'y': 70.5}
    assert sorted(row['value'] for row in data['rows']) == [18] + [100]*8


def launch(page):
    page.select_option('#lang', 'en')
    page.click('#course')
    page.click('#largeMapLab')


def csv_export(page, button):
    page.click(button)
    with page.expect_download() as save:
        page.click('#tabularExportSave')
    raw = save.value.path().read_bytes()
    return list(csv.reader(io.StringIO(raw.decode())))


def browser(expected):
    from science import studio
    with studio() as page:
        launch(page)
        status = page.locator('#largeMapStatus')
        assert status.get_attribute('data-mode') == 'aggregate'
        assert int(status.get_attribute('data-drawn')) <= 192
        assert status.get_attribute('data-visible') == '27648'
        for field, value in (('left', 89), ('right', 92), ('bottom', 69), ('top', 72)):
            page.fill('#largeMap_' + field, str(value))
        page.click('#largeMapZoom')
        assert status.get_attribute('data-mode') == 'points'
        assert 'min 18 nm (90.5, 70.5)' in status.inner_text()
        with page.expect_download() as save:
            page.click('#sheetJSON')
        artifact = save.value.path().read_bytes()
        assert json.loads(artifact) == expected
        selection = csv_export(page, '#largeMapSelection')
        assert selection[0] == ['x_mm', 'y_mm', 'value_nm']
        assert len(selection) == 10 and ['90.5', '70.5', '18'] in selection

    with studio() as page:
        launch(page)
        page.locator('#sheetFile').set_input_files({
            'name': 'area.json', 'mimeType': 'application/json', 'buffer': artifact})
        page.wait_for_function("document.querySelector('#largeMapStatus')?.dataset.mode==='points'")
        page.fill('#largeMap_left', '500')
        page.fill('#largeMap_right', '600')
        page.click('#largeMapZoom')
        assert 'viewport.empty' in page.inner_text('#largeMapStatus')
        assert page.is_disabled('#largeMapSelection') and page.is_disabled('#sheetJSON')
        whole = csv_export(page, '#largeMapFull')
        assert len(whole) == 27649
        assert whole[0] == ['x_mm', 'y_mm', 'value_nm']
        assert whole[1+70*192+90] == ['90.5', '70.5', '18']


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder) / 'area.json'
        subprocess.run(['node', 'tests/large_map.cjs', str(target)], check=True)
        expected = json.loads(target.read_bytes())
        verify_map(expected)
    if use_browser:
        browser(expected)
    print('Independent map defect, rendering budget and original data exports verified')
