from science import studio
import json
with studio() as p:
    p.click('#layerLab')
    p.click('#stackEdit')
    p.fill('#fb','20')
    p.fill('#fsigma','0.4')
    p.click('#editFilm')
    p.check('#lockFilms')
    p.fill('#cutZnm','8')
    p.click('#cutFilm')
    assert p.locator('[data-film]').count()==2
    assert '20 nm' in p.inner_text('#spanFilm')
    p.click('#joinFilm')
    assert p.locator('[data-film]').count()==1
    p.click('#repeatFilms')
    assert 'зафиксирована' in p.inner_text('#filmError')
    p.uncheck('#lockFilms')
    p.fill('#fa','19')
    p.fill('#fb','26')
    p.click('#addFilm')
    assert 'перекрытие' in p.inner_text('#filmError')
    p.fill('#fa','20')
    p.fill('#fName','SiGe')
    p.fill('#fx0','0.2')
    p.fill('#fx1','0.6')
    p.click('#addFilm')
    p.fill('#filmCount','3')
    p.click('#repeatFilms')
    assert '78 nm' in p.inner_text('#spanFilm')
    assert p.inner_text('#filmEdges').count('↔')==5
    p.click('#flipGrowth')
    with p.expect_download() as dl:p.click('#stackJson')
    data=json.loads(dl.value.path().read_text())
    assert len(data['films'])==6 and data['films'][0]['x0']==.6
    assert data['films'][0]['topSigma']==.4
    p.click('#useStack')
    assert p.evaluate("projectState().routes[0].films.length")==6
    p.click('#layerLab')
    p.click('#stackEdit')
    assert p.locator('[data-film]').count()==6
print('Film stack 0211–0220 passed')
