from sheets_lab import experiment
import math
with experiment('massoud') as calc:
    a=calc(t=100)
    assert a['outside'] and a['rows'][0]['extra']>a['rows'][-1]['extra']*10
    assert math.isclose(a['legacy'][-1]['power'],15.6508315,rel_tol=1e-6)
    assert all(q['lo']<=q['x']<=q['hi'] for q in a['rows'])
    data='\n'.join(f"{q['t']} {q['x']}" for q in a['rows'][:51:5])
    b=calc(data=data,t=20,A=1,B=.3)
    assert not b['outside'] and b['rmse']<.05
    assert calc(t=30)['outside']
    calc(bad=True,a=20)
print('massoud 731–740 passed')
