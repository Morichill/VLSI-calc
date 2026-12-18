from science import studio
import math,json
with studio() as p:
    p.click('#chemLab')
    p.click('#defectLab')
    def data():
        with p.expect_download() as dl:p.click('#ptSave')
        r=json.loads(dl.value.path().read_text())
        assert all(sum(s.values())==r['inputs']['N'] for s in r['sites'].values())
        return r
    r=data()
    assert r['atomsA']==r['atomsB']==100000 and r['Q']==0
    assert r['sites']['A']['V']==r['sites']['i']['A']==1
    q=r['equilibrium']
    assert math.isclose(q['E'],.6) and math.isclose(q['p'],q['n'])
    assert len(r['levels'])==2 and math.isclose(r['levels'][1]['E'],.95)
    p.fill('#pt_S','3')
    r=data()
    assert r['atomsA']==r['atomsB']==99997 and r['Q']==0
    p.fill('#pt_AB','2')
    p.fill('#pt_vA','1')
    p.fill('#pt_iB','2')
    r=data()
    assert r['Q']==1 and r['equilibrium']['E']>.6 and abs(r['equilibrium']['residual'])<1e-11*r['fixed']
    p.fill('#pt_H0','2')
    r=data()
    assert len(r['levels'])==1 and r['levels'][0]['pair']=='+/−'
    assert len(r['curve'])==101 and math.isclose(r['curve'][50]['H'][0],1.35)
    p.fill('#pt_N','100')
    assert data()['equilibrium'] is None
    p.fill('#pt_F','100')
    assert p.is_disabled('#ptSave')
print('Defect balances and neutrality 0441–0450 passed')
