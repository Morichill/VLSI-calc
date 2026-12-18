from sheets_lab import experiment
import math
with experiment('rta') as calc:
    a=calc()
    assert a['peak']>1000
    assert all(math.isclose(q['RTA'],q['oven'],abs_tol=1e-30) for q in a['depth'])
    assert a['rows'][-1]['center']>a['rows'][-1]['edge']
    b=calc(mode='spike',py=.7)
    assert b['peak']<a['peak'] and all(q['IR']==q['center'] for q in b['rows'])
    assert calc(mode='file')['budget']>0
    calc(bad=True,lamp='0 0 0')
print('rta 751–760 passed')
