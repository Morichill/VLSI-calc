from science import studio
import json

with studio() as p:
    for lang in ['ru','en','zh']:
        p.select_option('#lang',lang)
        p.click('#wireLab')
        for g in range(5):
            p.click(f'#wire{g}Lab')
            prefix=f'#wire{g}_'
            for i in range(10):
                p.select_option(prefix+'mode',str(i))
                p.click('#sheetRun')
                assert p.is_enabled('#sheetJSON'),(lang,g,i,p.inner_text('#sheetError'))
                assert p.locator('#wireMap g').count()==9
                peak=p.inner_text('#wireMax').split('#')[-1]
                p.click('#wireMax')
                assert p.input_value(prefix+'pick')==peak
                assert 'M1 / V1 / M2' in p.inner_text('#wirePoly')
            p.click('#wireMap g[data-wire="2"]')
            with p.expect_download() as save:
                p.click('#wireSave')
            path=save.value.path()
            doc=json.loads(path.read_bytes())
            assert doc['selected']==2 and doc['group']==g
            p.fill(prefix+'width','900')
            p.click('#sheetRun')
            assert p.is_disabled('#sheetJSON')
            p.set_input_files('#wireFile',path)
            p.wait_for_function("!document.querySelector('#sheetJSON').disabled")
            assert p.input_value(prefix+'width')=='200'
        p.click('#close')
print('50 interconnect tasks, peak to polygon and aging round-trip in RU EN ZH passed')
