"""Verify that installation receipts survive JSON exchange and show recovery state."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/installation-policy.json')


def launch(page):
    page.select_option('#lang', 'en')
    page.click('#course')
    page.click('#installationPolicyLab')


def browser(expected):
    from science import studio
    with studio() as page:
        launch(page)
        assert page.get_attribute('#installationSummary', 'data-outcome') == 'rolled-back'
        assert page.get_attribute('#installationSummary', 'data-installed') == '0.74.78'
        assert 'rerun the same installer' in page.inner_text('#installationRecovery')
        with page.expect_download() as save:
            page.click('#sheetJSON')
        receipt = save.value.path().read_bytes()
        assert json.loads(receipt) == expected

    with studio() as page:
        launch(page)
        updated = json.loads(receipt)
        updated['conditions'].update(installed='0.74.79', outcome='installed')
        page.locator('#sheetFile').set_input_files({
            'name': 'setup.json', 'mimeType': 'application/json', 'buffer': json.dumps(updated).encode()})
        page.wait_for_function("document.querySelector('#installationSummary')?.dataset.installed==='0.74.79'")
        assert 'Version matches' in page.inner_text('#installationRecovery')
        del updated['conditions']['architecture']
        page.fill('#installationPolicy_spec', json.dumps(updated))
        page.click('#sheetRun')
        assert 'architecture' in page.inner_text('#sheetError')
        assert not page.locator('#installationSummary').count()
        assert page.is_disabled('#sheetJSON')


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder) / 'receipt.json'
        subprocess.run(['node', 'tests/installation_policy.cjs', str(result)], check=True)
        expected = json.loads(result.read_bytes())
        assert expected['conditions'] == json.loads(FIXTURE.read_bytes())
    if use_browser:
        browser(expected)
    print('Independent installation receipt and recovery verification passed')
