"""Verify the journal with independent arithmetic and reopen it offline."""
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/lab-grading.json')


def verify(result):
    source = json.loads(FIXTURE.read_bytes())
    assert result['conditions'] == source
    expected = 1e4 * math.sqrt(4 * 5e-13 * 100)
    points = source['submission']['curve']['points']
    normalized_errors = [(value / 1000 / expected - math.sqrt(time / 100))**2 for time, value in points]
    answer, shape, steps = result['criteria']
    assert math.isclose(answer['error'], abs(.142 - expected))
    assert math.isclose(shape['error'], math.sqrt(sum(normalized_errors) / len(points)))
    assert (answer['unit'], answer['limit'], shape['unit'], shape['limit']) == ('µm', .002, '1', .02)
    assert steps['firstMismatch'] is None and result['score'] == 100


def launch(page, language):
    page.select_option('#lang', language)
    page.click('#course')
    page.click('#labGradingLab')


def browser(expected):
    from science import studio
    with studio() as page:
        page.click('#course')
        page.click('#assignmentVariantsLab')
        with page.expect_download() as save:
            page.click('#assignmentVariantSubmission')
        template = json.loads(save.value.path().read_bytes())
        assert template['assignment'] == expected['assignment']
        assert template['answer']['value'] is None
        assert template['curve']['points'] == [[0, None], [50, None], [100, None]]
        with page.expect_download() as save:
            page.click('#assignmentVariantTeacher')
        teacher = save.value.path().read_bytes()
        page.click('#labGradingLab')
        summary = page.locator('#labGradingSummary')
        assert summary.get_attribute('data-score') == '100'
        assert page.locator('#labGradingCriteria [data-passed=true]').count() == 3
        with page.expect_download() as save:
            page.click('#sheetJSON')
        journal = save.value.path().read_bytes()
        assert json.loads(journal) == expected

    with studio() as page:
        launch(page, 'ru')
        picker = page.locator('#sheetFile')
        picker.set_input_files({'name': 'journal.json', 'mimeType': 'application/json', 'buffer': journal})
        page.wait_for_function("document.querySelector('#labGradingSummary')?.dataset.score==='100'")
        changed = json.loads(journal)
        sub = changed['conditions']['submission']
        sub['steps'][1] = 'PLOT'
        sub['answer']['value'] = 300
        page.fill('#labGrading_spec', json.dumps(changed))
        page.click('#sheetRun')
        assert page.locator('#labGradingSummary').get_attribute('data-score') == '35'
        steps = page.locator('#labGradingCriteria [data-criterion=steps]')
        assert steps.get_attribute('data-passed') == 'false'
        assert 'SUBSTR' in steps.inner_text() and 'PLOT' in steps.inner_text()
        page.locator('#labGradingOpenTeacher').set_input_files({
            'name': 'teacher.json', 'mimeType': 'application/json', 'buffer': teacher})
        page.locator('#labGradingOpenSubmission').set_input_files({
            'name': 'submission.json', 'mimeType': 'application/json',
            'buffer': json.dumps(expected['conditions']['submission']).encode()})
        page.wait_for_function("document.querySelector('#labGradingSummary')?.dataset.score==='100'")
        sub['assignment'] = 'wrong'
        page.fill('#labGrading_spec', json.dumps(changed))
        page.click('#sheetRun')
        assert 'submission.assignment' in page.inner_text('#sheetError')
        assert not page.locator('#labGradingSummary').count()
        assert page.is_disabled('#sheetJSON')


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder) / 'grading.json'
        subprocess.run(['node', 'tests/lab_grading.cjs', str(result)], check=True)
        expected = json.loads(result.read_bytes())
        verify(expected)
    if use_browser:
        browser(expected)
    print('Independent calculation and lab grading journal verified')
