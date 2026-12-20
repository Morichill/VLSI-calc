import json, math
from science import studio

with studio() as p:
    p.click('#fileToggle')
    p.keyboard.press('Escape')
    assert p.get_attribute('#fileToggle','aria-expanded')=='false'
    p.click('#focusScene')
    assert p.get_attribute('#focusScene','aria-pressed')=='true'
    p.keyboard.press('Escape')
    assert p.get_attribute('#focusScene','aria-pressed')=='false'
    for key,value in [('Home','30'),('End','65'),('Enter','48')]:
        p.press('#sceneSplit',key)
        assert p.get_attribute('#sceneSplit','aria-valuenow')==value
    for lang in ('ru','en','zh'):
        p.select_option('#lang',lang)
        p.click('#coatings')
        search=p.locator('.labMenu input[type=search]')
        search.fill('aldCycles')
        search.press('Enter')
        assert p.locator('#aldCycles_pair option').count()==20
        p.fill('#aldCycles_qcm','1,2\n80,200')
        for j in range(20):
            p.select_option('#aldCycles_pair',str(j))
            p.click('#sheetRun')
            assert p.is_enabled('#sheetJSON'),p.inner_text('#sheetError')
            assert p.is_visible('#aldCycles_block')==(j>=17)
            assert p.locator('#aldMap rect').count()==80*41
        with p.expect_download() as d:p.click('#sheetJSON')
        r=json.loads(d.value.path().read_text(encoding='utf8'))
        assert math.isclose(r['checks'][1]['error'],r['rows'][-1]['mass']-200)
        with p.expect_download() as d:p.click('#sheetCSV')
        assert len(d.value.path().read_text(encoding='utf8').splitlines())==81
        p.fill('#aldCycles_qcm','81,5')
        p.click('#sheetRun')
        assert p.is_disabled('#sheetJSON') and p.inner_text('#sheetError')
        p.click('#close')
    p.click('#coatings')
    p.click('#aldCyclesLab')
    p.select_option('#aldCycles_pair','17')
    p.set_input_files('#sheetFile',dict(name='mass.csv',mimeType='text/csv',buffer=b'1,10'))
    p.wait_for_selector('#sheetResult tbody tr')
    p.click('#growthKeep')
    p.click('#growthStack')
    p.click('#useStack')
    state=p.evaluate('projectState()')
    # Depth increases from the surface, so the last deposited layer comes first.
    assert [q['name'] for q in state['routes'][state['active']]['films']]==['HfO2','Al2O3']*4
    p.evaluate('s=>hydrate(s)',json.dumps(state))
    p.wait_for_selector('#canvas svg')
    p.click('#coatings')
    p.click('#aldCyclesLab')
    assert p.input_value('#aldCycles_qcm')=='1,10'
    assert p.input_value('#aldCycles_pair')=='17'
print('Workspace, ALD, QCM, exports and project restore in RU/EN/ZH passed')
