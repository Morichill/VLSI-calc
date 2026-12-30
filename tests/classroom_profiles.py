"""Verify profile settings exchange and switch between two private draft histories."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile


FIXTURE = Path('examples/training/classroom-profile.json')


def open_profiles(page):
    page.click('#project')
    page.click('#classroomProfiles')


def switch(page, profile_id, language):
    with page.expect_navigation(wait_until='load'):
        page.click(f'[data-classroom-id="{profile_id}"]')
    page.wait_for_function("(language)=>document.querySelector('#lang').value===language", arg=language)


def write_project(page, name, title):
    page.click('#code')
    page.fill('#editor', f'TITLE TITLE="{title}"\nGRID DXSI=.01 XMAX=1\nPLOT\n')
    page.click('#project')
    page.fill('#projectName', name)
    with page.expect_download() as save:
        page.click('#writeProject')
    assert json.loads(save.value.path().read_bytes())['name'] == name


def browser(expected):
    from science import studio
    with studio() as page:
        open_profiles(page)
        assert page.get_attribute('#classroomContext', 'data-active') == 'default'
        page.click('#classroomProfileAdd')
        switch(page, 'student-session', 'en')
        assert page.get_attribute('body', 'data-workspace') == 'student'
        write_project(page, 'Private Student', 'Student draft')
        open_profiles(page)
        assert 'Private Student' in page.inner_text('#classroomContext')
        with page.expect_download() as save:
            page.click('#classroomProfileExport')
        saved = save.value.path().read_bytes()
        assert json.loads(saved) == expected

        teacher = {**expected, 'id': 'teacher-session', 'role': 'teacher', 'locale': 'zh', 'resume': 'workspace'}
        page.fill('#classroomProfileSpec', json.dumps(teacher))
        page.click('#classroomProfileAdd')
        switch(page, 'teacher-session', 'zh')
        assert page.get_attribute('body', 'data-workspace') == 'researcher'
        page.click('#project')
        assert not page.locator('[data-recent]').count()
        page.click('#close')
        write_project(page, 'Private Teacher', 'Teacher draft')
        open_profiles(page)
        switch(page, 'student-session', 'en')

        assert 'Private Student' in page.inner_text('#draftCopies')
        assert 'Private Teacher' not in page.inner_text('#draftCopies')
        page.click('#draftRestore')
        page.wait_for_function("!document.querySelector('#dialog').open")
        assert 'Student draft' in page.input_value('#editor')
        page.click('#project')
        assert page.locator('[data-recent]').count() == 1
        assert 'Private Student' in page.locator('[data-recent]').inner_text()
        page.click('#classroomProfiles')
        switch(page, 'teacher-session', 'zh')
        assert not page.locator('#draftPanel').count()
        page.click('#project')
        assert 'Private Teacher' in page.locator('[data-recent]').inner_text()
        page.click('#openDrafts')
        assert 'Private Teacher' in page.inner_text('#draftCopies')
        assert 'Private Student' not in page.inner_text('#draftCopies')

    with studio() as page:
        open_profiles(page)
        clean_import = json.loads(saved)
        clean_import['label'] = 'Imported student settings'
        page.locator('#classroomProfileOpen').set_input_files({
            'name': 'settings.json', 'mimeType': 'application/json', 'buffer': json.dumps(clean_import).encode()})
        page.wait_for_function("document.querySelector('#classroomProfileSpec').value.includes('Imported student settings')")
        page.click('#classroomProfileAdd')
        page.fill('#classroomProfileSpec', json.dumps({**expected, 'label': 'Overwrite attempt'}))
        page.click('#classroomProfileAdd')
        assert 'profile.exists' in page.inner_text('#classroomProfileError')
        assert 'Overwrite attempt' not in page.inner_text('#classroomProfileList')
        page.fill('#classroomProfileSpec', json.dumps({k: v for k, v in expected.items() if k != 'role'}))
        page.click('#classroomProfileAdd')
        assert page.inner_text('#classroomProfileError') == 'role'
        switch(page, 'student-session', 'en')
        assert not page.locator('#draftPanel').count()
        page.click('#project')
        assert not page.locator('[data-recent]').count()


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder) / 'settings.json'
        subprocess.run(['node', 'tests/classroom_profiles.cjs', str(target)], check=True)
        expected = json.loads(target.read_bytes())
        assert expected == json.loads(FIXTURE.read_bytes())
    if use_browser:
        browser(expected)
    print('Independent classroom profile settings and isolation verified')
