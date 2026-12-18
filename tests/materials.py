from science import studio
import json
with studio() as p:
    p.click('#materials')
    assert '28.085' in p.inner_text('#matPreview')
    p.fill('#mat_temp','330')
    assert p.is_disabled('#matCommit')
    p.fill('#mat_max','400')
    p.fill('#mat_slope','trial, 300–400 K')
    p.fill('#mat_u','2')
    p.click('#matCommit')
    p.fill('#mat_rho','2.300')
    p.fill('#mat_author','trial 2')
    p.click('#matCommit')
    p.select_option('#matHistory','1')
    p.click('#matRestore')
    assert p.input_value('#mat_rho')=='2.329'
    with p.expect_download() as dl:p.click('#matJson')
    card=json.loads(dl.value.path().read_text())
    assert card['rev']==1 and card['slope']=='trial, 300–400 K'
    density=2.329/(1+2.6e-6*30)**3
    assert abs(card['result']['density_g_cm3']-density)<1e-12
    assert abs(card['result']['uncertainty_g_cm3']-.02*density)<1e-12
    p.fill('#mat_formula','SiO2')
    assert p.is_disabled('#matCommit')
    p.fill('#mat_code','SiO2.user')
    p.fill('#mat_phase','glass')
    assert '60.083' in p.inner_text('#matPreview')
    p.click('#matCommit')
    data=p.evaluate('projectState()')
    assert len(data['routes'][0]['materials'])==3
    p.on('dialog',lambda d:d.accept())
    assert p.evaluate('x=>hydrate(JSON.stringify(x))',data)
    p.click('#materials')
    assert p.input_value('#mat_code')=='SiO2.user'
    for formula in ['Xz','Si-1','SiO0','Si()2']:
        p.fill('#mat_formula',formula)
        assert p.is_disabled('#matCommit')
print('Materials 0301–0310 passed')
