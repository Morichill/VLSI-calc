from science import studio
import json
with studio() as p:
    p.click('#coatings')
    p.click('#mbeLab')
    p.fill('#mbe_periods','1')
    p.set_input_files('#sheetFile',dict(name='test.csv',mimeType='text/csv',buffer=b'100 4.995 0 0'))
    p.wait_for_function("document.querySelector('#mbe_shutters').value==='100 4.995 0 0'")
    p.click('#growthKeep')
    p.click('#growthStack')
    p.click('#useStack')
    state=p.evaluate('projectState()')
    route=state['routes'][state['active']]
    assert route['growth']['mbe']['periods']==1
    assert abs(route['films'][0]['b']-10)<1e-8
    p.evaluate('s=>hydrate(s)',json.dumps(state))
    p.wait_for_selector('#canvas svg')
    p.click('#coatings')
    p.click('#mbeLab')
    assert p.input_value('#mbe_shutters')=='100 4.995 0 0'
    p.click('#carbonizeLab')
    p.click('#growthStack')
    p.click('#useStack')
    films=p.evaluate('docs[active].films')
    assert len(films)==2 and films[0]['name']=='3C-SiC' and films[1]['b']-films[1]['a']<10
    p.click('#coatings')
    p.click('#magFilmLab')
    with p.expect_download() as d:p.click('#growthRadius')
    assert len(d.value.path().read_text(encoding='utf8').splitlines())==82
    p.click('#ebeamFilmLab')
    p.fill('#ebeamFilm_delay','121')
    p.click('#sheetRun')
    assert p.is_disabled('#sheetCSV') and p.inner_text('#sheetError')
print('Shutters, saved recipes, Si consumption in film stack and radial CSV passed')
