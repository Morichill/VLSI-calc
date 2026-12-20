"""Offline section measurements across the three UI languages."""
from science import studio
import json

with studio() as p:
    csv='\n'.join(','.join('255' if 2<=x<6 and 2<=y<6 else '0' for x in range(8)) for y in range(8))
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#coatings')
        p.click('#sectionStatsLab')
        assert p.inner_text('#dialogTitle')==p.inner_text('#sectionStatsLab')
        options=p.locator('#sectionStats_metric option').evaluate_all('a=>a.map(e=>e.value)')
        assert len(options)==20
        for metric in options:
            p.select_option('#sectionStats_metric',metric)
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),(metric,p.inner_text('#sheetError'))
            assert p.is_visible('#sectionStats_angle')==(metric=='angle')
            assert p.is_visible('#sectionScale')
            assert 'nm' in p.text_content('#sectionScale text')
            assert p.locator('#sectionPick option').count()==4
            p.select_option('#sectionPick','2')
            assert p.is_enabled('#sheetCSV')
        p.select_option('#sectionStats_metric','grain')
        p.set_input_files('#sheetFile',dict(name='sections.csv',mimeType='text/csv',buffer=(csv+'\n\n'+csv).encode()))
        p.wait_for_selector('#sectionScale')
        assert p.input_value('#sectionPick')=='4'
        assert p.text_content('#sectionScale text').startswith('4 ')
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert r['experiment']['mean']==64 and r['experiment']['n']==2 and r['limits']
        with p.expect_download() as d:p.click('#sheetCSV')
        lines=d.value.path().read_text(encoding='utf8').splitlines()
        assert len(lines)==7 and 'gridDelta' in lines[0]
        p.fill('#sectionStats_data','1,2,3')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
    p.click('#coatings')
    p.click('#sectionStatsLab')
    p.select_option('#sectionStats_metric','grain')
    p.fill('#sectionStats_data',csv)
    p.click('#sheetRun')
    p.click('#growthKeep')
    state=p.evaluate('projectState()')
    p.click('#close')
    p.evaluate('s=>hydrate(s)',json.dumps(state))
    p.wait_for_selector('#canvas svg')
    p.click('#coatings')
    p.click('#sectionStatsLab')
    assert p.input_value('#sectionStats_data')==csv
    assert p.input_value('#sectionStats_metric')=='grain'
print('20 section metrics, field selection, scale, paired CSV, JSON and project restore passed in RU/EN/ZH')
