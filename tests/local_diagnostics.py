import json
from pathlib import Path
import subprocess
import sys
import tempfile


def browser(expected):
    from science import studio
    with studio() as page:
        page.select_option('#lang', 'en')
        page.click('#course')
        page.click('#localDiagnosticsLab')
        assert page.get_attribute('#localFaultSummary', 'data-code') == 'solver.memory'
        assert 'Reduce the mesh' in page.inner_text('#localFaultAction')
        original = json.loads(page.input_value('#localDiagnostics_spec'))
        original.update(draft='PRIVATE_RECIPE', password='SECRET_TOKEN', path='C:/Users/private/file')
        page.fill('#localDiagnostics_spec', json.dumps(original))
        page.click('#sheetRun')
        for button in ['#saveLocalFault', '#sheetJSON']:
            with page.expect_download() as save:
                page.click(button)
            raw = save.value.path().read_bytes()
            assert json.loads(raw) == expected
        page.locator('#sheetFile').set_input_files({
            'name': 'diagnostics.json', 'mimeType': 'application/json', 'buffer': raw})
        assert page.get_attribute('#localFaultSummary', 'data-operation') == 'solver'
        page.click('#snapshotLocalFault')
        assert 'browser · unknown' in page.inner_text('#localFaultSummary')
        original.update(code='export.permissions')
        page.fill('#localDiagnostics_spec', json.dumps(original))
        page.click('#sheetRun')
        assert 'writable folder' in page.inner_text('#localFaultAction')
        del original['platform']
        page.fill('#localDiagnostics_spec', json.dumps(original))
        page.click('#sheetRun')
        assert 'platform' in page.inner_text('#sheetError')
        assert not page.locator('#localFaultSummary').count()
        assert page.is_disabled('#sheetJSON')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder) / 'diagnostics.json'
        subprocess.run(['node', 'tests/local_diagnostics.cjs', str(result)], check=True)
        expected = json.loads(result.read_bytes())
        assert expected['conditions']['code'] == 'solver.memory'
        assert expected['conditions']['memoryMiB'] == 4096
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        browser(expected)
    print('Independent diagnostic archive verification passed')
