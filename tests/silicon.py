from science import studio
with studio() as p:
    p.click('#materials')
    assert p.input_value('#mat_growth')=='CZ'
    p.select_option('#mat_growth','FZ')
    assert float(p.input_value('#mat_oi'))==1e16
    p.select_option('#mat_plane','111')
    p.fill('#mat_cap','75')
    p.click('#matCommit')
    v=p.evaluate('docs[active].materials[0].result.model')
    assert v['oi_cm2']==7.5e10 and v['oxidation']['wet']['kind']==1
    assert abs(v['oxidation']['dry']['coeff']['A0']-90.7)<.001
    p.click('#createSOI')
    assert p.locator('[data-film]').count()==3
    p.click('#useStack')
    assert p.evaluate('docs[active].films[1].a')==75
    p.click('#materials')
    p.select_option('#matList','Si.poly')
    assert not p.locator('#mat_growth').count()
    p.fill('#mat_grain','300')
    p.click('#matCommit')
    assert abs(p.evaluate('docs[active].materials[1].result.model.trap_cm3')/1e17-1)<1e-10
    p.select_option('#matList','Si.amorphous')
    assert not p.locator('#mat_grain').count()
    p.click('#matCommit')
    assert p.evaluate('docs[active].materials[2].result.model.lattice') is None
print('Silicon 0311–0320 passed')
