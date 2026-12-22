from science import studio
import json

with studio() as p:
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#assemblyLab')
        for g in range(5):
            p.click(f'#assembly{g}Lab')
            prefix=f'#assembly{g}_'
            for i in range(10):
                p.select_option(prefix+'mode',str(i))
                p.click('#sheetRun')
                assert p.is_enabled('#sheetJSON'),(lang,g,i,p.inner_text('#sheetError'))
                assert p.locator('#assemblySection polygon').count()==3
                assert p.locator('#sheetResult svg').count()==4
            with p.expect_download() as save:
                p.click('#assemblySave')
            path=save.value.path()
            doc=json.loads(path.read_bytes())
            assert doc['group']==g and len(doc['draws'])==32
            p.fill(prefix+'radius','12')
            p.click('#sheetRun')
            assert p.is_disabled('#sheetJSON')
            p.set_input_files('#assemblyFile',path)
            p.wait_for_function("!document.querySelector('#sheetJSON').disabled")
            with p.expect_download() as out:
                p.click('#assemblySave')
            assert json.loads(out.value.path().read_bytes())==doc
            active=dict(format='VLSI-active/1',cells=[dict(l=0,r=50,stress=17,temperature=333)])
            p.set_input_files('#assemblyFile',dict(name='active.json',mimeType='application/json',buffer=json.dumps(active).encode()))
            p.wait_for_function("!document.querySelector('#sheetJSON').disabled && document.querySelector('[id$=_data]').value.includes('333')")
            with p.expect_download() as out:
                p.click('#sheetJSON')
            result=json.loads(out.value.path().read_bytes())
            assert abs(result['rows'][5]['temperature']-333)<1e-8
        p.click('#close')
print('50 assembly cases, history replay and process fields in RU EN ZH passed')
