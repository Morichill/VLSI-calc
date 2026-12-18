from sheets_lab import experiment
import math
with experiment('wetSi') as calc:
    r=calc()
    assert r['V'] and math.isclose(r['facet'],54.73561)
    assert r['active']==25 and r['rem']==340
    assert math.isclose(r['depth'],10*math.sqrt(2)+25*.015*math.sqrt(3),rel_tol=1e-6)
    b=calc(mode='iso')
    assert b['depth']==b['reach']==25 and b['reach']>r['reach']
    assert calc(tau=30)['depth']<b['depth']
    assert calc(mask='full')['depth']==0
    z=calc(tau=0,t=250)
    assert z['depth']==50 and z['rem']==0 and z['base']==50
    calc(bad=True,data='0 1\n30 .3')
print('wetSi 971–980 passed')
