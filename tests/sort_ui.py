from science import studio
import json

with studio() as p:
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#sortLab')
        for g in range(5):
            p.click(f'#sort{g}Lab')
            prefix=f'#sort{g}_'
            for i in range(10):
                p.select_option(prefix+'mode',str(i))
                p.click('#sheetRun')
                assert p.is_enabled('#sheetJSON'),(lang,g,i,p.inner_text('#sheetError'))
                assert p.locator('#sortMap g').count()==25
            p.select_option('#sortTrace','F1/L2/M2/P01')
            with p.expect_download() as lot:
                p.click('#sortTraceSave')
            rows=lot.value.path().read_text(encoding='utf-8-sig').splitlines()[1:]
            assert len(rows)==(150 if g==4 else 75)
            assert all('F1,L2,W2,M2,P01' in row for row in rows),rows[:2]
            p.select_option('#sortWafer','3')
            p.select_option('#sortLayer','3' if g==4 else '2')
            p.click('#sortMap g[data-j="12"]')
            assert 'F1/L2/W2/0/0' in p.inner_text('#sortID')
            with p.expect_download() as save:
                p.click('#sortRaw')
            path=save.value.path()
            p.set_input_files('#sortFile',path)
            p.wait_for_function("!document.querySelector('#sheetJSON').disabled && document.querySelector('[id$=_data]').value.includes('reference')")
            p.fill('#sortReading','23.45')
            p.click('#sortAgain')
            assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
            with p.expect_download() as out:
                p.click('#sortSave')
            doc=json.loads(out.value.path().read_bytes())
            assert doc['raw'][-1]['raw']==23.45 and doc['raw'][-1]['repeat']==3
            p.select_option(prefix+'mode','0')
            p.set_input_files('#sortFile',out.value.path())
            p.wait_for_function("!document.querySelector('#sheetJSON').disabled")
            assert p.input_value(prefix+'mode')=='9'
            with p.expect_download() as again:
                p.click('#sortSave')
            assert json.loads(again.value.path().read_bytes())==doc
        p.click('#close')
print('50 sort scenarios, maps, retests, CSV and history in RU EN ZH passed')
