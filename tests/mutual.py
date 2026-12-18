from sheets_lab import experiment
import math
with experiment('mutual') as calc:
    r=calc(AB=0,BA=0)
    s=calc(BB=.7)
    assert r['marker']!=.5
    assert all(math.isclose(q['A'],p['A']) for q,p in zip(r['rows'],s['rows']))
    assert math.isclose(s['QA'],s['QB'])
    assert all(abs(q['JA']+q['JB']+q['JV'])<1e-25 for q in s['faces'])
    assert calc(grad=100)['marker']!=s['marker']
    calc(bad=True,AB=3,BA=3)
print('mutual 621–630 passed')
