from sheets_lab import experiment
import math
with experiment('cycles') as calc:
    r=calc()
    a=r['rows']
    assert math.isclose(r['depth'],sum(q['pitch'] for q in a))
    assert math.isclose(r['wall'][16]['z'],a[0]['pitch'])
    assert math.isclose(r['wall'][8]['x']-1,a[0]['amplitude'])
    assert a[-1]['period']>a[0]['period'] and not r['dirty']
    assert all(q['removed']<=q['before']<=.35 for q in a)
    assert math.isclose(a[0]['synergy'],1-.03/a[0]['removed'])
    b=calc(clear=5,ash=0,tb=.01)
    assert b['depth']==0 and b['dirty'] and b['rows'][-1]['mod']>0
    z=calc(ta=0)
    assert z['ale']==0 and z['rows'][0]['synergy'] is None
    calc(bad=True,N=2.5)
print('cycles 991–1000 passed')
