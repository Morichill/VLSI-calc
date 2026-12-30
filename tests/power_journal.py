"""Reconcile the historical and synthetic power reports with their source samples."""
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/power-journal.json')
JOURNAL = Path('docs/power-0743.jsonl')


def verify(example, recorded):
    p = json.loads(FIXTURE.read_bytes())
    assert example['conditions'] == p
    with JOURNAL.open(encoding='utf-8') as stream:
        samples = [json.loads(line) for line in stream][1:-1]
    categories = {'native': [], 'injected': [], 'noTransition': []}
    for row in samples:
        sources = {'injected' if e['injected'] else 'native' for e in row['powerEvents']
                   if e['event'] != 'speed-limit-change'} or {'noTransition'}
        for origin in sources:
            categories[origin].append(row)
    for key, rows in categories.items():
        group = recorded['groups'][key]
        assert group['windows'] == len(rows)
        assert group['aboveThresholdMs'] == sum(row['idleMs'] for row in rows if row['cpuPercentOfCore'] > 5)
        if rows:
            assert math.isclose(group['peakPercent'], max(r['cpuPercentOfCore'] for r in rows))
        else:
            assert group['peakPercent'] is None


def launch(page):
    page.select_option('#lang', 'en')
    page.click('#course')
    page.click('#powerJournalLab')


def browser(expected):
    from science import studio
    with studio() as page:
        launch(page)
        assert page.get_attribute('#powerJournalSummary', 'data-native') == '1'
        assert page.get_attribute('#powerJournalSummary', 'data-injected') == '1'
        assert page.get_attribute('[data-power-group=injected]', 'data-above-ms') == '25000'
        battery = page.locator('[data-power-event=on-battery]')
        assert battery.get_attribute('data-power-origin') == 'injected'
        assert 'GPU' in battery.inner_text()
        with page.expect_download() as save:
            page.click('#sheetJSON')
        archive = save.value.path().read_bytes()
        assert json.loads(archive) == expected

    with studio() as page:
        launch(page)
        picker = page.locator('#sheetFile')
        picker.set_input_files(str(JOURNAL.resolve()))
        page.wait_for_function("document.querySelector('#powerJournalSummary')?.dataset.cpuSource==='windows'")
        assert page.get_attribute('#powerJournalSummary', 'data-native') == '0'
        assert page.get_attribute('[data-power-group=injected]', 'data-windows') == '44'
        changed = json.loads(archive)
        changed['conditions']['thresholdPercentOfCore'] = 7
        picker.set_input_files({
            'name': 'journal.json', 'mimeType': 'application/json', 'buffer': json.dumps(changed).encode()})
        page.wait_for_function("document.querySelector('#powerJournalSummary')?.dataset.cpuSource==='example'")
        assert page.get_attribute('[data-power-group=injected]', 'data-above-ms') == '0'
        del changed['conditions']['cycles'][0]['powerEvents'][0]['injected']
        page.fill('#powerJournal_spec', json.dumps(changed))
        page.click('#sheetRun')
        assert 'cycles[0].powerEvents[0].injected' in page.inner_text('#sheetError')
        assert not page.locator('#powerJournalSummary').count()
        assert page.is_disabled('#sheetJSON')


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        example = Path(folder) / 'example.json'
        recorded = Path(folder) / 'recorded.json'
        subprocess.run(['node', 'tests/power_journal.cjs', str(example), str(recorded)], check=True)
        expected = json.loads(example.read_bytes())
        verify(expected, json.loads(recorded.read_bytes()))
    if use_browser:
        browser(expected)
    print('Independent power journal validation and classification passed')
