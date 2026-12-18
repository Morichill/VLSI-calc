from science import studio
with studio() as p:
    p.click('#materials')
    def save():
        p.click('#matCommit')
        return p.evaluate('docs[active].materials.at(-1).result')
    p.select_option('#matList','SiO2.thermal')
    p.fill('#mat_thickness','3.9')
    a=save()['model']
    p.select_option('#matList','Al2O3.amorphous')
    p.fill('#mat_thickness','4')
    p.fill('#mat_t2','1.95')
    b=save()['model']
    assert abs(a['eot_nm']-b['eot_nm'])<1e-12 and abs(a['capacitance_F_m2']-b['capacitance_F_m2'])<1e-13
    p.click('#eotStack')
    p.click('#useStack')
    assert p.evaluate('docs[active].films[1].b')==5.95
    p.click('#materials')
    p.select_option('#matList','SiCOH.lowK')
    c=save()
    assert c['model']['layers'][0]['k']<3.1 and abs(c['density_g_cm3']-1.28)<1e-10
    p.select_option('#matList','SiON.film')
    p.fill('#mat_ox','2')
    p.fill('#mat_nit','0')
    assert abs(save()['molar_g_mol']-60.083)<1e-10
    for code in ['HfO2.m','HfO2.t','HfO2.o','ZrO2.m','Si3N4.film','SiO2.CVD']:
        p.select_option('#matList',code)
        assert save()['model']['eot_nm']>0
    p.fill('#mat_k','0')
    assert p.is_disabled('#matCommit')
print('Dielectric stack 0361–0370 passed')
