from sheets_lab import experiment
import math
with experiment('impactField') as calc:
    a=calc()
    assert 1<a['M']<5 and a['FN']>0
    assert math.isclose(sum(a[k] for k in ['SRH','PF','Kane','TAT','avalanche']),a['total'])
    assert all(x['I']<=y['I'] for x,y in zip(a['rows'],a['rows'][1:]))
    b=calc(drive='proj')
    assert b['M']<a['M'] and b['Kane']==a['Kane']
    assert calc(E=1e6,drive='norm')['total'] is None
    z=calc(E=0,ox=0)
    assert z['I']==z['FN']==z['TAT']==z['Kane']==0 and z['M']==1
    calc(bad=True,tau=0)
print('impactField 1061–1070 passed')
