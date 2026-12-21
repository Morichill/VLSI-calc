"""Exercise all presets, plot cursors and handoff in the offline application."""
from science import studio
import json

names=['feedstock','boule','bulkDefect','waferFinish','engineeredWafer']
with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#research')
        previous=None
        for g,name in enumerate(names):
            p.click('#'+name+'Lab')
            prefix='#'+name+'_'
            if previous:
                p.set_input_files('#waferOpen',previous)
                p.wait_for_function("key=>document.getElementById(key).value.length>0",arg=name+'_prior')
            for i in range(10):
                p.select_option(prefix+'mode',str(i))
                p.click('#sheetRun')
                assert p.is_enabled('#sheetJSON'),(name,i,p.inner_text('#sheetError'))
                assert p.locator('#waferMap [data-i]').count()==73
                assert p.locator('#sheetResult svg').count()==3
                p.locator('#waferMap [data-i="12"]').focus()
                assert '#12' in p.inner_text('#waferCursor')
            with p.expect_download() as out:p.click('#waferSave')
            previous=out.value.path()
            state=json.loads(previous.read_bytes())
            assert state['steps']==g+1
            assert len(state['fields'])==g+1 and state['lengthUnit']=='mm'
            with p.expect_download() as out:p.click('#sheetCSV')
            assert len(out.value.path().read_text(encoding='utf-8-sig').splitlines())==74
        p.fill('#engineeredWafer_minutes','0')
        p.click('#sheetRun')
        assert p.is_enabled('#sheetJSON')
        p.fill('#engineeredWafer_prior','{}')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON')
        p.click('#close')
print('Wafer route 50 × RU/EN/ZH with JSON and CSV passed')
