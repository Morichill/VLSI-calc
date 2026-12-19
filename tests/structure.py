from science import studio
import json
with studio() as p:
    p.click('#coatings')
    for name,source in [('porosity','magFilm'),('misfitNet','epiCvd'),('columns','ebeamFilm')]:
        p.click('#'+source+'Lab')
        with p.expect_download() as dl:p.click('#sheetJSON')
        growth=json.loads(dl.value.path().read_text(encoding='utf8'))
        p.click('[data-section="'+name+'"]')
        assert p.is_enabled('#sheetCSV'),p.inner_text('#sheetError')
        assert float(p.input_value('#'+name+'_h'))==sum(l['h'] for l in growth['layers'])
        if name!='misfitNet':
            p.wait_for_function("document.querySelector('#sectionImage').naturalWidth>0")
        p.click('#growthKeep')
    p.click('#close')
    state=p.evaluate('projectState()')
    saved=state['routes'][state['active']]['growth']
    assert len(saved)==3
    p.evaluate('s=>hydrate(s)',json.dumps(state))
    p.wait_for_selector('#canvas svg')
    p.click('#coatings')
    p.click('#columnsLab')
    assert float(p.input_value('#columns_h'))==saved['columns']['h']
    p.fill('#columns_count','3.5')
    p.click('#sheetRun')
    assert p.is_disabled('#sheetJSON')
    print('Film analysis transfers and project round trip passed')
