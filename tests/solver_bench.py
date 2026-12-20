import json,math
from science import studio

with studio() as p:
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#research')
        p.click('#solverBenchLab')
        assert p.locator('#solverBench_mode option').count()==20
        for i in range(20):
            p.select_option('#solverBench_mode',str(i))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(i,p.inner_text('#sheetError'))
            assert p.locator('#sheetResult svg').count()==4
        p.select_option('#solverBench_mode','0')
        p.select_option('#solverBench_refine','local')
        p.click('#sheetRun')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['rows'][-1]['N']==18 and r['rows'][-1]['L2']<r['rows'][0]['L2']
        assert len(r['history'])>2
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==len(r['rows'])+1
        p.fill('#solverBench_levels','2.5')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
print('20 solver cases, local refinement and CSV in RU/EN/ZH passed')
