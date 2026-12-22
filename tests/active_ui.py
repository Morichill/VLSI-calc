from science import studio
import json

with studio() as p:
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#activeAreas')
        for g in range(5):
            p.click(f'#area{g}Lab')
            prefix=f'#area{g}_'
            for i in range(10):
                p.select_option(prefix+'mode',str(i))
                p.click('#sheetRun')
                assert p.is_enabled('#sheetJSON'),(lang,g,i,p.inner_text('#sheetError'))
                assert p.locator('#sheetResult svg').count()==(4 if g==1 else 3)
            if g==1:
                p.select_option('#areaMap','retained')
                p.fill('#areaY','2')
                assert p.locator('#areaSlice rect').count()>1000 and p.is_enabled('#sheetJSON')
            p.fill(prefix+'points','80,0,train\n100,2,test')
            p.click('#sheetRun')
            assert p.locator('#areaErrors tbody tr').count()==2
            with p.expect_download() as save:
                p.click('#areaA')
            path=save.value.path()
            doc=json.loads(path.read_bytes())
            assert doc['format']=='VLSI-active/1'
            p.set_input_files('#areaFile',path)
            p.wait_for_function("document.querySelector('#sheetJSON').disabled===false && document.querySelector('[id$=_data]').value.length>100")
            assert p.is_enabled('#areaB')
        p.click('#close')
print('50 area profiles in three languages, residuals and structure exchange passed')
