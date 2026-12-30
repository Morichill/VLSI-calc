"""Verify the visualization window report and resource charts in a clean browser."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/visualization-soak.json')


def verify(report):
    p = json.loads(FIXTURE.read_bytes())
    assert report['conditions'] == p
    for row in report['summary']:
        points = [s for s in p['samples'] if s['window'] == row['window']]
        opened = points[1::3]
        closed = points[2::3]
        assert row['growthMiB'] == closed[-1]['privateMiB'] - closed[0]['privateMiB']
        assert row['growthNodes'] == closed[-1]['domNodes'] - closed[0]['domNodes']
        assert row['peakOpenMiB'] == max(sample['privateMiB'] for sample in opened)
        assert row['unreleased'] == sum(c['workers'] > b['workers'] for b, c in zip(points[0::3], closed, strict=True))


def launch(page):
    page.select_option('#lang', 'en')
    page.click('#course')
    page.click('#visualSoakLab')


def browser(expected):
    from science import studio
    with studio() as page:
        launch(page)
        assert page.get_attribute('#visualSoakSummary', 'data-kind') == 'example'
        assert page.locator('#visualSoakTable [data-passed=true]').count() == 3
        assert page.locator('#visualSoakTrend svg polyline').count() == 1
        assert page.locator('#visualSoakPeaks svg circle:not([cy="15"])').count() == 3
        page.select_option('#visualSoakWindow', 'section')
        assert page.locator('#visualSoakTrend svg').count() == 1
        with page.expect_download() as save:
            page.click('#sheetJSON')
        saved = save.value.path().read_bytes()
        assert json.loads(saved) == expected

    with studio() as page:
        launch(page)
        changed = json.loads(saved)
        changed['conditions']['limits']['growthMiB'] = 1
        page.locator('#sheetFile').set_input_files({
            'name': 'soak.json', 'mimeType': 'application/json', 'buffer': json.dumps(changed).encode()})
        page.wait_for_function("document.querySelectorAll('#visualSoakTable [data-passed=false]').length===3")
        del changed['conditions']['samples'][0]['workers']
        page.fill('#visualSoak_spec', json.dumps(changed))
        page.click('#sheetRun')
        assert 'samples[0].workers' in page.inner_text('#sheetError')
        assert not page.locator('#visualSoakTrend').count()
        assert page.is_disabled('#sheetJSON')


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder) / 'soak.json'
        subprocess.run(['node', 'tests/visual_soak.cjs', str(target)], check=True)
        expected = json.loads(target.read_bytes())
        verify(expected)
    if use_browser:
        browser(expected)
    print('Independent visualization trend and raw journal verified')
