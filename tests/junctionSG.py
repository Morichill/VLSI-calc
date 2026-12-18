from sheets_lab import experiment
import math
with experiment('junctionSG') as calc:
    a=calc(V=0)
    assert a['left']==0 and abs(a['balance'])<1e-6
    assert all(x['Fn']==x['Fp']==0 for x in a['rows'])
    assert any(abs(x['nDrift'])>1 for x in a['faces'])
    r=calc(V=.2)
    s=calc(method='N')
    assert r['Jn']>0 and r['Jp']>0 and math.isclose(s['left'],r['left'],rel_tol=1e-6)
    assert abs(s['balance'])<1e-6 and s['residual']<1e-9
    b=calc(V=-.1,rate=1e6,grid=101)
    assert b['Jn']<0 and b['Jp']<0 and b['Jd']>0
    assert math.isclose(b['rows'][0]['Fp'],.1)
    calc(bad=True,L=0)
print('junctionSG 1041–1050 passed')
