from science import studio
import json
with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#coatings')
        p.click('#sicPairsLab')
        assert p.is_enabled('#sheetJSON') and p.is_enabled('#growthStack')
        p.click('#close')
        p.click('#devicePhysics')
        p.click('#sicBarrierLab')
        for i in range(4):
            p.select_option('#sicBarrier_mode',str(i))
            p.click('#sheetRun')
            assert p.locator('#sheetResult svg').count()==4,p.inner_text('#sheetError')
            with p.expect_download() as dl:p.click('#sheetJSON')
            result=json.loads(dl.value.path().read_bytes())
            assert result['input']['mode']==str(i)
            p.fill('#sicBarrier_data','\n'.join(f"{r['T']},{r['Is']}" for r in result['rows'][::15]))
            p.click('#sheetRun')
            assert 'RMSE' in p.inner_text('#sheetResult')
        p.click('#close')
print('SiC RU EN ZH OK')
