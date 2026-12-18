from science import studio
with studio() as p:
    p.click('#materials')
    p.select_option('#matList','SiGe.bulk')
    assert p.locator('#alloyChart polyline').count()==3
    p.fill('#mat_R','0')
    p.fill('#mat_b','.3')
    for x in ['0','1','.5','.85']:
        p.fill('#mat_x',x)
        p.click('#matCommit')
    a,b,c,d=p.evaluate('docs[active].materials.map(r=>r.result)')
    for point,mass,density,lat,k,gap in [(a,28.085,2.329,5.431,130,1.12),(b,72.630,5.3234,5.658,58,.66)]:
        assert abs(point['molar_g_mol']-mass)<1e-10 and abs(point['density_g_cm3']-density)<1e-10
        m=point['model']
        assert abs(m['a_A']-lat)<1e-10 and abs(m['k_W_mK']-k)<1e-10 and abs(m['Eg_eV']-gap)<1e-10
    assert b['model']['strain']<0 and abs(c['model']['Eg_eV']-.815)<1e-10
    assert d['model']['delta_eV'] is None and d['model']['L_eV'] is None
    with p.expect_download() as dl:p.click('#alloyCSV')
    assert len(dl.value.path().read_text().splitlines())==102
    p.fill('#mat_x','1.01')
    assert p.is_disabled('#matCommit')
    p.select_option('#matList','Ge.bulk')
    p.click('#matCommit')
    assert p.evaluate('docs[active].materials.at(-1).result.model.strain')==0
print('Ge and SiGe 0321–0330 passed')
