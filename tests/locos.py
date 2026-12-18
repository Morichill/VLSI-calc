from sheets_lab import experiment
import math
with experiment('locos') as calc:
    a=calc()
    assert a['beak']>0 and math.isclose(a['lost']+a['active'],1200)
    assert all(math.isclose(r['oxide'],v['oxide']) and 0<=r['oxidant']<=1 for r,v in zip(a['rows'],reversed(a['rows'])))
    assert max(q['pressure'] for q in a['rows'])>0
    assert calc(lat=0)['lost']==0
    assert calc(lat=1,factor=0)['rows'][59]['oxide']>a['rows'][59]['oxide']
    calc(bad=True,window=2200)
print('locos 741–750 passed')
