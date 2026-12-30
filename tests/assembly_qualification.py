"""Verify the synthetic qualification protocol through the report and installed UI entry point."""
import csv
import json
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/exchange/assembly-qualification.json')
STATUSES = [
    ('LOT-A', 'completed', None),
    ('LOT-B', 'stopped', 'storage'),
    ('LOT-C', 'in-progress', 'baseline'),
]


def verify(report):
    source = json.loads(FIXTURE.read_bytes())
    assert report['format'] == 'VLSI.assembly-qualification-result/1'
    assert report['conditions'] == source
    assert [(s['id'], s['status'], s['gate']) for s in report['summaries']] == STATUSES
    expected = []
    for lot in source['lots']:
        for order, stage in enumerate(source['stages'], 1):
            for rule in stage['criteria']:
                expected.append((lot, order, stage, rule))
    for row, (lot, order, stage, rule) in zip(report['rows'], expected, strict=True):
        assert (row['lotId'], row['order'], row['stage'], row['group']) == (
            lot['id'], order, stage['id'], rule['group'])
        outcomes = [o['outcome'] for o in lot['observations']
                    if o['stage'] == stage['id'] and o['group'] == rule['group']]
        blocked = ((lot['id'], stage['id']) == ('LOT-B', 'final-read')
                   or lot['id'] == 'LOT-C' and order > 1)
        assert row['observed'] == (0 if blocked else len(outcomes))
        assert row['excluded'] == (len(outcomes) if blocked else 0)
        assert row['failed'] == (0 if blocked else outcomes.count('fail'))
        assert row['passed'] == row['observed'] - row['failed']
        condition = rule['condition']
        assert row['condition'] == condition['id']
        assert (row['temperature'], row['temperatureUnit']) == tuple(condition['temperature'].values())
        assert (row['exposure'], row['exposureUnit']) == tuple(condition['exposure'].values())
        assert (row['minObservations'], row['maxFailures']) == (rule['minObservations'], rule['maxFailures'])


def launch(page, language='en'):
    page.select_option('#lang', language)
    page.click('#qualLab')
    page.click('#assemblyQualificationLab')


def browser():
    from science import studio
    with studio() as page:
        launch(page)
        status = page.locator('#assemblyQualStatus')
        assert status.get_attribute('data-state') == 'completed'
        page.select_option('#assemblyQualLot', 'LOT-B')
        assert status.get_attribute('data-state') == 'stopped'
        matrix = page.locator('#assemblyQualMatrix')
        assert matrix.locator('tbody tr').count() == 6
        assert 'Failure limit exceeded' in matrix.inner_text()
        assert 'Previous stage stopped · storage' in matrix.inner_text()
        assert '125 °C' in matrix.inner_text() and '24 h' in matrix.inner_text()
        assert matrix.locator('tbody tr').nth(4).locator('td').nth(7).inner_text() == '1'
        with page.expect_download() as save:
            page.click('#sheetJSON')
        report_bytes = save.value.path().read_bytes()
        report = json.loads(report_bytes)
        verify(report)
        with page.expect_download() as save:
            page.click('#sheetCSV')
        with save.value.path().open(encoding='utf-8-sig', newline='') as exported:
            for actual, expected in zip(csv.DictReader(exported), report['rows'], strict=True):
                assert actual == {k: '' if v is None else str(v) for k, v in expected.items()}
        with page.expect_download() as save:
            page.click('#assemblyQualProtocol')
        assert json.loads(save.value.path().read_bytes()) == report['conditions']

    with studio() as page:
        launch(page)
        status = page.locator('#assemblyQualStatus')
        spec = '#assemblyQualification_spec'
        file = {'name': 'qualification.json', 'mimeType': 'application/json', 'buffer': report_bytes}
        for _ in range(2):
            page.set_input_files('#sheetFile', file)
            page.wait_for_function("(data)=>document.querySelector('#assemblyQualification_spec').value===data",
                                   arg=report_bytes.decode())
            with page.expect_download() as save:
                page.click('#sheetJSON')
            assert json.loads(save.value.path().read_bytes()) == report
        changed = report['conditions']
        changed['lots'][1]['observations'][3]['outcome'] = 'pass'
        page.fill(spec, json.dumps(changed))
        assert not status.count() and page.is_disabled('#sheetJSON')
        page.click('#sheetRun')
        page.select_option('#assemblyQualLot', 'LOT-B')
        assert status.get_attribute('data-state') == 'in-progress'
        assert 'Insufficient observations' in page.inner_text('#assemblyQualMatrix')
        del changed['stages'][0]['criteria'][0]['maxFailures']
        page.fill(spec, json.dumps(changed))
        page.click('#sheetRun')
        assert 'stages[0].criteria[0].maxFailures' in page.inner_text('#sheetError')
        assert not status.count() and page.is_disabled('#sheetJSON') and page.is_disabled('#sheetCSV')

    for language, phrase in [('ru', 'Матрица условий испытаний'), ('zh', '试验条件覆盖矩阵')]:
        with studio() as page:
            launch(page, language)
            assert page.locator('#sheetResult h3').inner_text() == phrase


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        output = Path(folder) / 'qualification.json'
        subprocess.run(['node', 'tests/assembly_qualification.cjs', str(output)], check=True)
        verify(json.loads(output.read_bytes()))
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        browser()
    print('Independent qualification matrix, source conditions and report round trip passed')
