"""Verify ordinary and streamed CSV, TSV, and visible export cancellation."""
import csv
import io
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/tabular-export.json')


def verify(data, delimiter=','):
    rows = list(csv.reader(io.StringIO(data.decode()), delimiter=delimiter))
    assert rows[0] == ['depth_um', 'concentration_cm-3']
    assert len(rows) == 1025
    for i, (depth, concentration) in enumerate(rows[1:]):
        assert math.isclose(float(depth), i*.001, abs_tol=1e-14)
        assert math.isclose(float(concentration), 1e15*math.exp(-i*.001/.2), rel_tol=1e-12)
    assert not data.endswith(b'\n')


def launch(page):
    page.select_option('#lang', 'en')
    page.click('#course')
    page.click('#tabularExportLab')


def browser():
    from science import studio
    with studio() as page:
        launch(page)
        assert page.get_attribute('#tabularExportStatus', 'data-total') == '1024'
        with page.expect_download() as save:
            page.click('#tabularExportSave')
        verify(save.value.path().read_bytes())
        assert page.get_attribute('#tabularExportStatus', 'data-state') == 'saved'
        page.select_option('#tabularExportFormat', 'tsv')
        with page.expect_download() as save:
            page.click('#tabularExportSave')
        verify(save.value.path().read_bytes(), '\t')
        changed = json.loads(FIXTURE.read_bytes())
        changed['measurement']['points'] = 25000
        page.fill('#tabularExport_spec', json.dumps(changed))
        page.click('#sheetRun')
        downloaded = []
        page.on('download', downloaded.append)
        page.click('#tabularExportSave')
        page.wait_for_function("document.querySelector('#tabularExportStatus')?.dataset.state==='saving'")
        page.click('#tabularExportCancel')
        page.wait_for_function("document.querySelector('#tabularExportStatus')?.dataset.state==='cancelled'")
        assert downloaded == []
        del changed['writing']['chunkRows']
        page.fill('#tabularExport_spec', json.dumps(changed))
        page.click('#sheetRun')
        assert 'writing.chunkRows' in page.inner_text('#sheetError')
        assert not page.locator('#tabularExportSave').count()

    with studio() as page:
        page.select_option('#lang', 'en')
        page.click('#export')
        with page.expect_download() as save:
            page.locator('button.choice').first.click()
        ordinary = save.value.path().read_bytes()
        page.click('#export')
        page.get_by_role('button', name='Stream CSV / TSV').click()
        with page.expect_download() as save:
            page.click('#tabularExportSave')
        assert save.value.path().read_bytes() == ordinary


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        csv_file = Path(folder) / 'profile.csv'
        subprocess.run(['node', 'tests/tabular_export.cjs', str(csv_file)], check=True)
        expected = csv_file.read_bytes()
        verify(expected)
    if use_browser:
        browser()
    print('Independent streaming export and numeric equivalence verified')
