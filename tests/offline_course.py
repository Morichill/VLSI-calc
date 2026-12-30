"""Verify exact exercise bytes and open every exercise with the network disabled."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/offline-course.json')


def verify(archive):
    source = json.loads(FIXTURE.read_bytes())
    assert archive['source'] == source['source'] and archive['links'] == source['links']
    for member, origin, name in zip(archive['works'], source['works'],
            ('teaching-chain.json', 'assignment-variants.json', 'lab-grading.json'), strict=True):
        assert {k: v for k, v in member.items() if k != 'sha256'} == origin
        assert member['sha256'] == hashlib.sha256(origin['text'].encode()).hexdigest()
        assert json.loads(member['text']) == json.loads((FIXTURE.parent / name).read_bytes())


def open_sheet(page):
    if not page.locator('#offlineCourseLab').is_visible():
        page.click('#course')
    page.click('#offlineCourseLab')
    page.wait_for_function("document.querySelector('#offlineCourseSummary')?.dataset.ready==='3'")


def browser(expected):
    from science import studio
    with studio() as page:
        requests = []
        page.on('request', lambda request: requests.append(request.url) if request.url.startswith(('http:', 'https:')) else None)
        open_sheet(page)
        for id, selector, field, value in (
            ('route', '#teachingChainStatus', 'data-thickness', '60'),
            ('variants', '#assignmentVariantSummary', 'data-number', '2'),
            ('grading', '#labGradingSummary', 'data-score', '100'),
        ):
            page.click(f'[data-course-id="{id}"] button')
            assert page.locator(selector).get_attribute(field) == value
            open_sheet(page)
        assert requests == []
        with page.expect_download() as save:
            page.click('#offlineCourseArchive')
        archive = save.value.path().read_bytes()
        assert json.loads(archive) == expected

    with studio() as page:
        open_sheet(page)
        page.locator('#sheetFile').set_input_files({
            'name': 'course.json', 'mimeType': 'application/json', 'buffer': archive})
        page.click('#sheetRun')
        page.wait_for_selector('#offlineCourseArchive')
        changed = json.loads(archive)
        changed['works'][1]['text'] += ' '
        page.fill('#offlineCourse_spec', json.dumps(changed))
        page.click('#sheetRun')
        page.wait_for_function("document.querySelector('#offlineCourseSummary')?.dataset.ready==='2'")
        assert page.locator('[data-course-id="variants"]').get_attribute('data-state') == 'blocked'
        assert 'checksum' in page.inner_text('[data-course-id="variants"]')
        assert not page.locator('#offlineCourseArchive').count()
        del changed['works'][1]['text']
        page.fill('#offlineCourse_spec', json.dumps(changed))
        page.click('#sheetRun')
        page.wait_for_function("document.querySelector('#sheetError').textContent.includes('works[1].text')")
        assert not page.locator('#offlineCourseSummary').count()


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder) / 'archive.json'
        subprocess.run(['node', 'tests/offline_course.cjs', str(target)], check=True)
        expected = json.loads(target.read_bytes())
        verify(expected)
    if use_browser:
        browser(expected)
    print('Independent offline archive check passed')
