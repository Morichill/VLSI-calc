from science import studio
import json

with studio() as p:
    def upload(name,data,n):
        p.set_input_files('#qualFile',dict(name=name,mimeType='text/plain',buffer=data))
        p.wait_for_function(f"!document.querySelector('#sheetJSON').disabled && document.querySelectorAll('#qualIntervals tbody tr').length=={n}")
    def export():
        with p.expect_download() as save:
            p.click('#qualSave')
        return json.loads(save.value.path().read_bytes())
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#qualLab')
        for g in range(5):
            p.click(f'#qual{g}Lab')
            for i in range(10):
                p.select_option(f'#qual{g}_mode',str(i))
                p.click('#sheetRun')
                assert p.is_enabled('#sheetJSON'),(lang,g,i,p.inner_text('#sheetError'))
                assert p.locator('#qualIntervals tbody tr').count()==64
                assert p.locator('#sheetResult svg').count()==4
            selection=dict(format='VLSI-sort/1',decisions=[
                dict(id=str(i),lot='L',result='pass' if i else 'fail',value=i) for i in range(4)])
            upload('sort.json',json.dumps(selection).encode(),3)
            doc=export()
            assert doc['group']==g and [a['initial'] for a in doc['samples']]==[1,2,3]
            upload('test.csv',b'id,lot,lower,upper,type\na,l,2,5,primary\nb,l,7,7,censored',2)
            observed=export()
            assert observed['automaticApproval'] is False and observed['source']=='observations'
            assert observed['counts']==dict(primary=1,censored=1,other=0)
            upload('report.json',json.dumps(doc).encode(),3)
            assert export()==doc
        p.click('#close')
print('50 qualification cases, sort, CSV and report replay in RU EN ZH passed')
