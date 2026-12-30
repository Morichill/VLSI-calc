"""Verify resource arithmetic and clean-profile report exchange."""
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/low-resource-pc.json')


def verify(result):
    p = json.loads(FIXTURE.read_bytes())
    assert result['conditions'] == p
    for row, run in zip(result['rows'], p['measurements']['runs'], strict=True):
        assert row['peakWorkingSetMiB'] == run['peakWorkingSetMiB']
        assert math.isclose(row['idlePercentOfCore'], sum(x['percentOfCore'] for x in run['idleProcesses']))
        assert row['maxActionMs'] == run['maxActionMs']
        assert row['peakWorkingSetProcess'] == run['peakWorkingSetProcess']


def launch(page):
    page.select_option('#lang', 'en')
    page.click('#course')
    page.click('#lowResourceLab')


def browser(expected):
    from science import studio
    with studio() as page:
        launch(page)
        assert page.get_attribute('#lowResourceSummary', 'data-kind') == 'example'
        assert page.get_attribute('[data-resource-compare=mesh]', 'data-match') == 'true'
        assert '720 · renderer' in page.inner_text('[data-resource-id=mesh][data-mode=full]')
        assert 'Browser' in page.inner_text('[data-resource-id=mesh][data-mode=full]')
        with page.expect_download() as save:
            page.click('#sheetJSON')
        saved = save.value.path().read_bytes()
        assert json.loads(saved) == expected

    with studio() as page:
        launch(page)
        changed = json.loads(saved)
        changed['conditions']['budget']['idlePercentOfCore'] = 1
        page.locator('#sheetFile').set_input_files({
            'name': 'resource.json', 'mimeType': 'application/json', 'buffer': json.dumps(changed).encode()})
        page.wait_for_function("document.querySelector('[data-mode=full]')?.dataset.passed==='false'")
        assert page.get_attribute('[data-mode=compact]', 'data-passed') == 'true'
        assert 'Idle CPU' in page.inner_text('[data-mode=full]')
        del changed['conditions']['measurements']
        page.fill('#lowResource_spec', json.dumps(changed))
        page.click('#sheetRun')
        assert 'No measurements' in page.inner_text('#lowResourceSummary')
        assert not page.locator('#lowResourceRuns').count()
        del changed['conditions']['budget']['jobMiB']
        page.fill('#lowResource_spec', json.dumps(changed))
        page.click('#sheetRun')
        assert 'budget.jobMiB' in page.inner_text('#sheetError')
        assert not page.locator('#lowResourceSummary').count()
        assert page.is_disabled('#sheetJSON')


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        state = Path(folder) / 'resource.json'
        subprocess.run(['node', 'tests/low_resource.cjs', str(state)], check=True)
        expected = json.loads(state.read_bytes())
        verify(expected)
    if use_browser:
        browser(expected)
    print('Independent resource protocol verification passed')
