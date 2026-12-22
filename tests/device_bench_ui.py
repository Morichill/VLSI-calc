from science import studio
import json

with studio() as p:
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#deviceBench')
        for g in range(5):
            p.click(f'#bench{g}Lab')
            prefix=f'#bench{g}_'
            for i in range(10):
                p.select_option(prefix+'mode',str(i))
                p.click('#sheetRun')
                assert p.is_enabled('#sheetJSON'),(lang,g,i,p.inner_text('#sheetError'))
                assert p.locator('#sheetResult svg').count()==(7 if g==4 and i==2 else 6)
            with p.expect_download() as save:
                p.click('#benchSave')
            path=save.value.path()
            doc=json.loads(path.read_bytes())
            assert doc['g']==g
            p.fill(prefix+'bias','2')
            p.click('#sheetRun')
            assert p.is_disabled('#sheetJSON')
            p.set_input_files('#benchFile',path)
            p.wait_for_function("document.querySelector('#benchRestored')?.textContent.includes('I₀')")
            with p.expect_download() as out:
                p.click('#sheetJSON')
            result=json.loads(out.value.path().read_bytes())
            assert result['rows'][0]['I']==doc['I'] and result['rows'][0]['t']==0
            active=dict(format='VLSI-active/1',cells=[dict(l=0,r=50,material='Si',contact='G',interface='Si/oxide',film=8,active=1e10)])
            p.set_input_files('#benchFile',dict(name='active.json',mimeType='application/json',buffer=json.dumps(active).encode()))
            p.wait_for_function("document.querySelector('#sheetJSON').disabled===false && document.querySelector('[id$=_data]').value.includes('Si/oxide')")
        p.click('#close')
print('50 device cases, process import and first resumed sample in RU EN ZH passed')
