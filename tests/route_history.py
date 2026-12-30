"""Recalculate before and after bounded undo and reopen the saved history package."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/route-history.json')


def open_editor_history(page):
    if page.locator('#editor').is_hidden():
        page.click('#code')
    page.click('#revision')


def calculate(page):
    page.wait_for_function("!worker")
    page.click('#run')
    page.wait_for_function("result?.plots.length>0 && !worker")
    return page.evaluate("result.plots.at(-1).ox")


def browser():
    from science import studio
    with studio() as page:
        open_editor_history(page)
        page.click('#routeHistoryDemo')
        page.wait_for_function("document.querySelector('#editor').value.includes('TIME=30')")
        assert page.is_enabled('#undo')
        ox_long = calculate(page)
        page.click('#undo')
        assert 'TIME=20' in page.input_value('#editor')
        ox_mid = calculate(page)
        assert 0 < ox_mid < ox_long
        open_editor_history(page)
        page.fill('#routeHistoryStates', '2')
        page.click('#routeHistoryApply')
        assert page.get_attribute('#routeHistorySummary', 'data-folded') == '4'
        assert page.get_attribute('#routeHistorySummary', 'data-states') == '2'
        assert page.get_attribute('#routeHistorySummary', 'data-pointer') == '0'
        assert page.locator('#revFrom option').count() == 2
        page.click('#close')
        assert page.is_disabled('#undo') and page.is_enabled('#redo')
        page.click('#redo')
        assert calculate(page) == ox_long
        page.click('#undo')
        assert calculate(page) == ox_mid
        open_editor_history(page)
        with page.expect_download() as save:
            page.click('#routeHistoryExport')
        package = save.value.path().read_bytes()
        data = json.loads(package)
        assert data['states'] == json.loads(FIXTURE.read_bytes())['states'][1:]
        assert (data['pointer'], data['folded']) == (0, 4)

    with studio() as page:
        open_editor_history(page)
        picker = page.locator('#routeHistoryOpen')
        picker.set_input_files({'name': 'journal.json', 'mimeType': 'application/json', 'buffer': package})
        page.wait_for_function("document.querySelector('#editor').value.includes('TIME=20')")
        assert page.is_disabled('#undo') and page.is_enabled('#redo')
        assert calculate(page) == ox_mid
        open_editor_history(page)
        data['budget']['states'] = 1
        picker.set_input_files({'name': 'invalid.json', 'mimeType': 'application/json',
                                'buffer': json.dumps(data).encode()})
        page.wait_for_function("document.querySelector('#routeHistoryError').textContent==='budget.states'")
        assert page.get_attribute('#routeHistorySummary', 'data-states') == '2'


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder) / 'history.json'
        subprocess.run(['node', 'tests/route_history.cjs', str(target)], check=True)
        assert json.loads(target.read_bytes()) == json.loads(FIXTURE.read_bytes())
    if use_browser:
        browser()
    print('Independent history package and oxide recalculation verified')
