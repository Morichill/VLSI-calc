"""Verify inert embedded resources, active loading, cancellation and replay."""
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/deferred-labs.json')


def verify(result):
    assert result['conditions'] == json.loads(FIXTURE.read_bytes())
    starts = [row for row in result['rows'] if row['phase'] == 'load']
    assert len(starts) == 2 and starts[0]['cachedAssets'] == 1
    html = Path('ICECREM.html').read_text(encoding='utf-8')
    assert 'const kernelFixtures=' not in html and 'const thermalHdfTemplate=' not in html
    kernel = re.search(r'<script id="deferred-kernelFixtures" type="application/json">(.*?)</script>', html, re.S)
    assert kernel and len(kernel[1].encode()) > 80000
    assert len(json.loads(kernel[1])['cumin']) == 245


def launch(page):
    page.select_option('#lang', 'en')
    page.click('#course')
    page.click('#deferredLabsLab')


def browser():
    from science import studio
    with studio() as page:
        launch(page)
        assert page.evaluate("deferredAssets.rows().map(r=>r.phase)") == ['startup']
        page.evaluate("()=>{$('sheetRun').click();$('deferredLabsCancel').click()}")
        assert 'cancelled' in page.inner_text('#deferredLabsStatus')
        assert page.is_disabled('#sheetJSON')
        page.click('#sheetRun')
        page.wait_for_selector('#deferredLabsTable')
        assert page.locator('[data-deferred-id=kernelFixtures][data-phase=load]').count() == 1
        assert page.locator('[data-deferred-id=kernelFixtures][data-phase=shared]').count() == 1
        assert page.locator('[data-deferred-id=kernelFixtures][data-phase=evict]').count() == 1
        with page.expect_download() as save:
            page.click('#sheetJSON')
        artifact = save.value.path().read_bytes()
        expected = json.loads(artifact)
        verify(expected)

    with studio() as page:
        launch(page)
        file = page.locator('#sheetFile')
        file.set_input_files({'name': 'deferred.json', 'mimeType': 'application/json', 'buffer': artifact})
        page.click('#sheetRun')
        page.wait_for_selector('#deferredLabsTable')
        with page.expect_download() as save:
            page.click('#sheetJSON')
        assert json.loads(save.value.path().read_bytes()) == expected

        updated = json.loads(FIXTURE.read_bytes())
        updated['keep'] = 2
        page.fill('#deferredLabs_spec', json.dumps(updated))
        page.click('#sheetRun')
        page.wait_for_selector('#deferredLabsTable')
        assert not page.locator('[data-phase=evict]').count()
        del updated['assets'][1]['requires']
        page.fill('#deferredLabs_spec', json.dumps(updated))
        page.click('#sheetRun')
        page.wait_for_function("document.querySelector('#sheetError').textContent.includes('assets[1].requires')")
        assert not page.locator('#deferredLabsTable').count()


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder) / 'deferred.json'
        subprocess.run(['node', 'tests/deferred_labs.cjs', str(target)], check=True)
        verify(json.loads(target.read_bytes()))
    if use_browser:
        browser()
    print('Independent startup asset and loading report checks passed')
