from science import studio
with studio() as p:
    p.click('#materials')
    def sample():
        p.click('#matCommit')
        return p.evaluate('docs[active].materials.at(-1).result.model')
    p.select_option('#matList','GaAs.zb')
    g=sample()
    assert (g['Gamma_eV'],g['L_eV'],g['X_eV'])==(1.424,1.71,1.9)
    p.select_option('#matList','AlGaAs.zb')
    a=sample()
    assert a['valley']=='Γ' and abs(a['dEc_eV']-.237)<1e-12
    assert abs(a['dEc_eV']-a['dEv_eV']-a['Eg_eV']+1.424)<1e-12
    p.fill('#mat_x','.55')
    assert sample()['valley']=='X'
    p.click('#iiiStack')
    p.click('#useStack')
    assert p.evaluate('docs[active].films.map(f=>f.b)')==[40,52,92]
    p.click('#materials')
    for f in ['InGaAs','InAlAs','InGaAsP']:
        p.select_option('#matList',f+'.zb')
        p.click('#iiiMatch')
        r=sample()
        assert abs(r['misfit'])<1e-12
        if f=='InGaAs':assert .53<r['x']<.54
        with p.expect_download() as dl:p.click('#iiiCSV')
        assert len(dl.value.path().read_text().splitlines())==102
    for f in ['InAs','InP','AlAs']:
        p.select_option('#matList',f+'.zb')
        assert sample()['Eg_eV']>0
print('Arsenides 0351–0360 passed')
