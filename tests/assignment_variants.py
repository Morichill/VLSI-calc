"""Verify the bundled exercise and both downloads in clean browser profiles."""
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/assignment-variants.json')


def verify(result):
    a = result['assignment']
    assert result['conditions'] == json.loads(FIXTURE.read_bytes())
    assert result['counts'] == {'tested': 9, 'accepted': 6}
    assert a['inputs'] == {'D': {'value': 5e-13, 'unit': 'cm²/s'}, 't': {'value': 100, 'unit': 's'}}
    for i, row in enumerate(result['rows']):
        seconds = i * 25
        assert row['timeS'] == seconds
        assert (row['timeUnit'], row['lengthUnit']) == ('s', 'µm')
        # 2√(Dt) in cm, then convert centimetres to micrometres.
        assert math.isclose(row['lengthUm'], 1e4 * math.sqrt(4 * 5e-13 * seconds))
    assert result['reference'] == {'lengthUm': result['rows'][-1]['lengthUm'], 'toleranceUm': .002}


def open_sheet(page, language):
    page.select_option('#lang', language)
    page.click('#course')
    page.click('#assignmentVariantsLab')


def browser(expected):
    from science import studio
    with studio() as page:
        open_sheet(page, 'en')
        summary = page.locator('#assignmentVariantSummary')
        assert summary.get_attribute('data-number') == '2'
        assert summary.get_attribute('data-accepted') == '6'
        assert summary.get_attribute('data-tested') == '9'
        assert float(summary.get_attribute('data-reference')) == expected['reference']['lengthUm']
        with page.expect_download() as save:
            page.click('#assignmentVariantStudent')
        assignment = json.loads(save.value.path().read_bytes())
        assert assignment == expected['assignment']
        assert {'conditions', 'reference', 'rows'}.isdisjoint(assignment)
        with page.expect_download() as save:
            page.click('#assignmentVariantTeacher')
        teacher = save.value.path().read_bytes()
        assert json.loads(teacher) == expected

    with studio() as page:
        open_sheet(page, 'zh')
        picker = page.locator('#sheetFile')
        changed = json.loads(teacher)
        changed['conditions']['variant']['number'] = 1
        picker.set_input_files({'name': 'teacher.json', 'mimeType': 'application/json',
                                'buffer': json.dumps(changed).encode()})
        page.wait_for_function("document.querySelector('#assignmentVariantSummary')?.dataset.number==='1'")
        assert page.locator('#assignmentVariantSummary').get_attribute('data-reference') != str(expected['reference']['lengthUm'])
        picker.set_input_files({'name': 'teacher.json', 'mimeType': 'application/json', 'buffer': teacher})
        page.wait_for_function("document.querySelector('#assignmentVariantSummary')?.dataset.number==='2'")
        changed['conditions']['rules'] = {'minLengthUm': 2, 'maxLengthUm': 3}
        page.fill('#assignmentVariants_spec', json.dumps(changed))
        page.click('#sheetRun')
        assert 'rules.noPhysicalVariant' in page.inner_text('#sheetError')
        assert not page.locator('#assignmentVariantSummary').count()
        assert not page.locator('#assignmentVariantTeacher').count()
        assert page.is_disabled('#sheetJSON')


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder) / 'assignment.json'
        subprocess.run(['node', 'tests/assignment_variants.cjs', str(result)], check=True)
        expected = json.loads(result.read_bytes())
        verify(expected)
    if use_browser:
        browser(expected)
    print('Independent calculation and assignment exchange verified')
