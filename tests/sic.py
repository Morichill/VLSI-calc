from science import studio
with studio() as p:
    p.click('#materials')
    p.select_option('#matList','SiC.4H')
    p.click('#matCommit')
    p.select_option('#mat_face','C')
    p.fill('#mat_angle','90')
    p.click('#matCommit')
    p.select_option('#mat_site','k')
    p.click('#matCommit')
    a,b,c=p.evaluate('docs[active].materials.map(r=>r.result.model)')
    assert a['n']==b['n'] and a['mu_cm2_Vs']==950 and b['mu_cm2_Vs']==800
    assert b['oxide_nm']==3*a['oxide_nm'] and b['Qit_C_cm2']==2*a['Qit_C_cm2']
    assert 0<c['n']<a['n']<1e16
    for r in (a,b,c):
        assert abs(r['p']+r['Nd_ion']-r['n']-r['Na_ion'])<1e-10*r['n']
    for phase in ['6H','3C']:
        p.select_option('#matList','SiC.'+phase)
        p.fill('#mat_Nd','0')
        p.fill('#mat_Na','1e16')
        p.click('#matCommit')
        assert 0<p.evaluate('docs[active].materials.at(-1).result.model.p')<1e16
    assert p.locator('#mat_angle').count()==0
print('SiC 0331–0340 passed')
