from sheets_lab import experiment
import math
with experiment('ivBalance') as calc:
    a=calc()
    assert all(math.isclose(r['Ieq']*r['Veq'],1,rel_tol=1e-9) for r in a['rows'])
    assert abs(a['finite']['error'])<a['finite']['initial']*1e-9
    b=calc(J=0,t=300)
    assert all(abs(q[k]-1)<1e-7 for q in b['rows'] for k in ('I','V'))
    assert calc(k=0)['finite']['losses']['reaction']==0
print('ivBalance 641–650 passed')
