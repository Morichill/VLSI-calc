import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile


def sha(source):
    return hashlib.sha256(source.encode()).hexdigest()


def browser(reports):
    from science import studio
    from ice_audit import roundtrip
    with studio() as page:
        page.select_option('#lang', 'en')
        page.click('#course')
        library=reports['library']['conditions']
        incoming=library['incoming']+[{'path':'profiles/check.ref','kind':'profiles','content':'0.1 1e15'}]
        choices={'recipes/dry.ice':{'action':'keep-both','rename':'recipes/dry-v2.ice'}}
        roundtrip(page,'iceLibrary','iceLibrarySummary','data-ready','false',
                  {'incoming':incoming,'choices':choices},'true','incoming',reports['library'])
        acceptance=reports['acceptance']['conditions']
        evidence=acceptance['evidence'].copy()
        evidence[0]=evidence[0] | {'content':evidence[0]['content']+' '}
        roundtrip(page,'iceAcceptance','iceAcceptanceSummary','data-passed','3',
                  {'evidence':evidence},'2','original',reports['acceptance'])
        assert 'original' in page.inner_text('#sheetError')
        corpus=reports['corpus']['conditions']
        altered=[*corpus['entries']]
        altered[0]=altered[0] | {'content':altered[0]['content']+' '}
        roundtrip(page,'iceCorpus','iceCorpusSummary','data-included','2',
                  {'entries':altered},'1','entries',reports['corpus'])

    with studio() as page:
        page.select_option('#lang','en')
        page.click('#course')
        page.click('#iceLibraryLab')
        page.select_option('#iceLibraryConflictAction','keep-both')
        page.fill('#iceLibraryRename','recipes/dry-v2.ice')
        page.click('#applyIceLibraryChoice')
        page.wait_for_function("document.querySelector('#iceLibraryTransfers')?.textContent.includes('recipes/dry-v2.ice')")
        page.fill('#iceLibrary_spec',json.dumps(library | {'incoming':incoming,'choices':choices}))
        page.click('#sheetRun')
        page.wait_for_function("document.querySelector('#iceLibrarySummary')?.dataset.ready==='true'")
        with page.expect_download() as save:
            page.click('#saveIceLibraryManifest')
        plan=json.loads(save.value.path().read_bytes())
        assert plan['install'][0]['path']=='recipes/dry-v2.ice'
        assert sha(plan['install'][0]['content'])==plan['undo'][-1]['sha256']
        page.click('#iceCorpusLab')
        with page.expect_download() as save:
            page.click('#saveIceCorpusBundle')
        bundle=json.loads(save.value.path().read_bytes())
        assert bundle==reports['corpus']['bundle']
        assert all(sha(entry['content'])==entry['sha256'] for entry in bundle['verified'])
        assert bundle['omitted'][0]['status']=='missing-original'


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        result=Path(folder)/'acceptance.json'
        subprocess.run(['node','tests/ice_acceptance.cjs',str(result)],check=True)
        reports=json.loads(result.read_bytes())
        conditions=reports['acceptance']['conditions']
        for item in conditions['evidence']:
            assert sha(item['content'])==item['sha256']
            run=json.loads(item['content'])
            assert all(run['checks'].values()) and Path(run['reference']).is_file()
        assert next(row for row in reports['acceptance']['rows'] if row['kind']=='hardware')['status']=='missing'
        for item in reports['corpus']['bundle']['verified']:
            assert sha(item['content'])==item['sha256']
        library=reports['library']
        assert library['undo'][0]['sha256']==sha(library['install'][0]['content'])
    if '--ui' in sys.argv:
        sys.argv.remove('--ui')
        browser(reports)
    print('Independent review of migration, acceptance evidence and fixtures passed')
