"""Verify the learning exercise, its control arithmetic and portable assignment."""
import csv
import json
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/teaching-chain.json')


def verify(report):
    source = json.loads(FIXTURE.read_bytes())
    assert report['format'] == 'VLSI.teaching-chain-result/1'
    assert report['conditions']['units'] == source['units'] == {'thickness': 'nm'}
    assert report['conditions']['initial'] == source['initial']
    assert report['conditions']['source'] == source['source']
    variant = source['variants'][0]
    dose, etch = [variant['parameters'][step] for step in variant['sequence']]
    oxide = dose - etch
    assert report['assessment']['status'] == 'complete'
    assert report['assessment']['measuredNm'] == oxide == 60
    assert report['assessment']['within'] and not report['assessment']['pending']
    assert report['completed'] == variant['required']
    assert [row['afterNm'] for row in report['rows']] == [dose, oxide]
    assert report['layers'] == [{'id':'oxide', 'material':'SiO2', 'thicknessNm':oxide}]


def launch(page, language='en'):
    page.select_option('#lang', language)
    page.click('#course')
    page.click('#teachingChainLab')


def browser():
    from science import studio
    with studio() as page:
        launch(page)
        status = page.locator('#teachingChainStatus')
        assert status.get_attribute('data-state') == 'complete'
        assert status.get_attribute('data-thickness') == '60'
        with page.expect_download() as save:
            page.click('#sheetJSON')
        raw = save.value.path().read_bytes()
        report = json.loads(raw)
        verify(report)
        with page.expect_download() as save:
            page.click('#sheetCSV')
        with save.value.path().open(encoding='utf-8-sig', newline='') as exported:
            for entry, row in zip(csv.DictReader(exported), report['rows'], strict=True):
                assert entry == {k: '' if v is None else str(v).lower() if isinstance(v,bool) else str(v)
                                 for k,v in row.items()}
        page.select_option('#teachingChainVariant', 'capped-110')
        assert status.get_attribute('data-thickness') == '110'
        with page.expect_download() as save:
            page.click('#teachingChainAssignment')
        assignment = save.value.path().read_bytes()
        compact = json.loads(assignment)
        assert compact['activeVariant'] == 'capped-110' and len(compact['variants']) == 1
        assert compact['variants'][0] == json.loads(FIXTURE.read_bytes())['variants'][1]
        assert compact['source'] == report['conditions']['source']

    with studio() as page:
        launch(page)
        status = page.locator('#teachingChainStatus')
        field = '#teachingChain_spec'
        for data,thickness in [(raw,'60'),(assignment,'110')]:
            page.set_input_files('#sheetFile', {'name':'chain.json','mimeType':'application/json','buffer':data})
            page.wait_for_function("(data)=>document.querySelector('#teachingChain_spec').value===data",arg=data.decode())
            assert status.get_attribute('data-thickness') == thickness
        page.click('#teachingChainRestart')
        etch = page.locator('[data-teaching-step="etch-oxide"]')
        assert etch.is_disabled()
        assert 'Missing layer · oxide' in page.inner_text('[data-step="etch-oxide"]')
        page.click('[data-teaching-step="deposit-oxide"]')
        assert status.get_attribute('data-thickness') == '140' and etch.is_enabled()
        page.click('#teachingChainUndo')
        assert status.get_attribute('data-thickness') == '' and etch.is_disabled()
        page.click('[data-teaching-step="deposit-oxide"]')
        etch.click()
        page.click('[data-teaching-step="deposit-cap"]')
        assert status.get_attribute('data-state') == 'complete'

        scenario = json.loads(assignment)
        scenario['variants'][0]['sequence'] = ['etch-oxide', 'deposit-oxide']
        page.fill(field, json.dumps(scenario))
        assert not status.count() and page.is_disabled('#sheetJSON')
        page.click('#sheetRun')
        assert status.get_attribute('data-state') == 'blocked'
        assert status.get_attribute('data-thickness') == ''
        assert 'Missing layer · oxide' in status.inner_text()
        scenario['variants'][0]['sequence'] = ['deposit-oxide', 'etch-oxide', 'deposit-cap']
        scenario['variants'][0]['parameters']['etch-oxide'] = 35
        page.fill(field, json.dumps(scenario))
        page.click('#sheetRun')
        assert status.get_attribute('data-state') == 'outside-tolerance'
        assert status.get_attribute('data-thickness') == '105'
        del scenario['variants'][0]['criterion']['toleranceNm']
        page.fill(field, json.dumps(scenario))
        page.click('#sheetRun')
        assert 'variants[0].criterion.toleranceNm' in page.inner_text('#sheetError')
        assert not status.count() and page.is_disabled('#sheetJSON')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'chain.json'
        subprocess.run(['node', 'tests/teaching_chain.cjs', str(path)], check=True)
        verify(json.loads(path.read_bytes()))
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        browser()
    print('Independent teaching-chain arithmetic, specimen states and assignment exchange passed')
