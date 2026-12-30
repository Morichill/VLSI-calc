"""Verify manifest identity, payload substitution detection and browser exchange."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile


ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / 'examples/training/release-manifest.json'
sys.path.insert(0,str(ROOT/'tools'))
from release_manifest import file_metadata, verify


def verify_substitution(source):
    with tempfile.TemporaryDirectory() as directory:
        folder = Path(directory)
        p = json.loads(json.dumps(source))
        for rec in p['artifacts']:
            path = folder / rec['filename']
            path.write_bytes(rec['filename'].encode())
            rec.update(file_metadata(path))
        args = (p, folder, folder/'ICECREM-portable.zip')
        assert verify(*args)['artifacts'] == 5
        path = folder/p['artifacts'][0]['filename']
        data = path.read_bytes()
        path.write_bytes(b'_' + data[1:])
        try:
            verify(*args)
        except ValueError as error:
            assert str(error) == f'artifact size or checksum: {path.name}'
        else:
            raise AssertionError('Substituted package passed verification')


def launch(page):
    page.select_option('#lang', 'en')
    page.click('#course')
    page.click('#releaseManifestLab')


def browser(expected):
    from science import studio
    with studio() as page:
        launch(page)
        assert page.get_attribute('#releaseManifestSummary', 'data-revision') == expected['revision']
        assert page.locator('#releaseManifestPackages tbody tr').count() == 5
        links = page.locator('#releaseManifestPackages a')
        assert all('/releases/download/v' + expected['version'] + '/' in links.nth(i).get_attribute('href')
                   for i in range(links.count()))
        with page.expect_download() as save:
            page.click('#releaseManifestExport')
        exported = save.value.path().read_bytes()
        assert json.loads(exported) == expected

    with studio() as page:
        launch(page)
        updated = json.loads(exported)
        updated['revision'] = '1' * 40
        page.locator('#sheetFile').set_input_files({
            'name': 'manifest.json', 'mimeType': 'application/json', 'buffer': json.dumps(updated).encode()})
        page.wait_for_function("(v)=>document.querySelector('#releaseManifestSummary')?.dataset.revision===v",
                               arg=updated['revision'])
        del updated['runtime']['dependencies']['linux-arm64']
        page.fill('#releaseManifest_spec', json.dumps(updated))
        page.click('#sheetRun')
        assert 'runtime.dependencies.linux-arm64' in page.inner_text('#sheetError')
        assert not page.locator('#releaseManifestPackages').count()
        assert page.is_disabled('#sheetJSON')


if __name__ == '__main__':
    use_browser = '--ui' in sys.argv
    if use_browser:
        sys.argv.remove('--ui')
    expected = json.loads(FIXTURE.read_bytes())
    with tempfile.TemporaryDirectory() as folder:
        result = Path(folder) / 'release.json'
        subprocess.run(['node', 'tests/release_manifest.cjs', str(result)], check=True)
        assert json.loads(result.read_bytes())['manifest'] == expected
    verify_substitution(expected)
    if use_browser:
        browser(expected)
    print('Independent package substitution and metadata verification passed')
