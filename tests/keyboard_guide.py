"""Use the keyboard to open a calculation, verify focus, run, export, and close."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/keyboard-guide.json')


def verify(result):
    source = json.loads(FIXTURE.read_bytes())
    assert result['conditions'] == source
    expected = [(group['scope'], command) for group in source['groups'] for command in group['commands']]
    assert [(row['scope'], row['command']) for row in result['rows']] == expected


def browser(expected):
    from science import studio
    with studio() as page:
        page.select_option('#lang', 'en')
        # Set the workspace starting position and use keys for navigation from here.
        page.focus('#palette')
        page.keyboard.press('Control+k')
        page.keyboard.type('Course')
        page.keyboard.press('Enter')
        assert page.get_attribute('#dialog', 'aria-labelledby') == 'dialogTitle'
        assert page.evaluate("document.activeElement.id") == 'close'
        page.keyboard.press('Shift+Tab')
        assert page.evaluate("document.activeElement.id") == 'goBack'
        page.keyboard.press('Tab')
        assert page.evaluate("document.activeElement.id") == 'close'
        page.keyboard.press('Tab')
        assert page.evaluate("document.activeElement.matches('.labMenu input')")
        assert page.evaluate("getComputedStyle(document.activeElement).outlineStyle") == 'solid'
        page.keyboard.type('Keyboard operation')
        page.keyboard.press('Enter')
        assert page.locator('#keyboardGuideTable tbody tr').count() == len(expected['rows'])
        assert page.get_attribute('#sheetRun', 'aria-keyshortcuts') == 'Control+Enter'
        spec = page.locator('#keyboardGuide_spec')
        changed = json.loads(FIXTURE.read_bytes())
        changed['groups'][0]['commands'].remove('newTab')
        spec.fill(json.dumps(changed))
        assert not page.locator('#keyboardGuideTable').count()
        page.keyboard.press('Control+Enter')
        assert page.locator('#keyboardGuideTable tbody tr').count() == 9
        spec.fill(FIXTURE.read_text(encoding='utf8'))
        page.keyboard.press('Control+Enter')
        assert page.locator('#keyboardGuideTable tbody tr').count() == 10
        with page.expect_download() as save:
            page.click('#sheetJSON')
        exported = save.value.path().read_bytes()
        assert json.loads(exported) == expected
        spec.fill('{}')
        page.keyboard.press('Control+Enter')
        assert 'format' in page.inner_text('#sheetError')
        assert not page.locator('#keyboardGuideTable').count()
        page.keyboard.press('Escape')
        assert not page.locator('#dialog').evaluate('(d)=>d.open')
        assert page.evaluate("document.activeElement.id") == 'palette'

    with studio() as page:
        page.click('#course')
        page.click('#keyboardGuideLab')
        page.locator('#sheetFile').set_input_files({
            'name': 'keyboard-table.json', 'mimeType': 'application/json', 'buffer': exported})
        page.wait_for_function("document.querySelectorAll('#keyboardGuideTable tbody tr').length===10")
        assert page.locator('[data-command="calculate"] kbd').inner_text() == 'Ctrl+Enter'


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'keyboard.json'
        subprocess.run(['node', 'tests/keyboard_guide.cjs', str(path)], check=True)
        expected = json.loads(path.read_bytes())
        verify(expected)
    if use_browser:
        browser(expected)
    print('Independent keyboard guide and focus workflow verified')
