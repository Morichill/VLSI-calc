from science import studio
import json

with studio() as p:
    def export():
        with p.expect_download() as save:
            p.click('#radSave')
        return json.loads(save.value.path().read_bytes())
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#radLab')
        prev=None
        for g in range(5):
            p.click(f'#rad{g}Lab')
            if prev:
                p.set_input_files('#radFile',dict(name='transfer.json',mimeType='application/json',buffer=json.dumps(prev).encode()))
                p.wait_for_function("!document.querySelector('#sheetJSON').disabled && document.querySelector('[id$=_kind]').value!=='auto'")
                current=export()
                assert prev['history']==current['history'] and prev['units']==current['units']
                assert prev['origin']==current['origin'] and current['group']==g
                p.click(f'#rad{g}Lab')
            for i in range(10):
                p.select_option(f'#rad{g}_mode',str(i))
                p.click('#sheetRun')
                assert p.is_enabled('#sheetJSON'),(lang,g,i,p.inner_text('#sheetError'))
                assert p.locator('#radMap rect').count()==144
                assert p.locator('#sheetResult svg').count()==6
            prev=export()
            assert prev['mode']==9 and prev['actualIrradiation'] is False
            p.set_input_files('#radFile',dict(name='bad.csv',mimeType='text/csv',buffer=b'-1,1'))
            p.wait_for_function("document.querySelector('#sheetError').textContent.length>0")
            assert not p.is_enabled('#sheetJSON')
            p.set_input_files('#radFile',dict(name='restore.json',mimeType='application/json',buffer=json.dumps(prev).encode()))
            p.wait_for_function("!document.querySelector('#sheetJSON').disabled")
            assert export()==prev
        p.click('#close')
print('50 radiation cases, stage transfer, invalid CSV and report replay in RU EN ZH passed')
