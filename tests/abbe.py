from sheets_lab import experiment
import math
with experiment('abbe') as calc:
    r=calc()
    assert [q['m'] for q in r['orders']]==[-4,-3,-2,-1,0,1,2,3,4]
    assert math.isclose(r['orders'][4]['power'],.25**2)
    assert r['rows'][87]['I']>r['rows'][120]['I']
    z=calc(NA=.1)
    assert len(z['orders'])==1 and all(math.isclose(q['I'],.25**2) for q in z['rows'])
    a=calc(NA=.75,source='ring',focus=.3,z4=.02,z3=.01,data='365 1\n405 2')
    assert a['rows']!=r['rows']
    assert all(math.isclose(q['I'],1) for q in calc(leak=1,phase=0)['rows'])
    assert len(calc(mode='layout')['cuts'])==3
    calc(bad=True,data='365 0')
print('abbe 931–940 passed')
