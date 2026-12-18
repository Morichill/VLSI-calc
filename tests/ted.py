from sheets_lab import experiment
import math
with experiment('ted') as calc:
    a=calc()
    assert math.isclose(a['dose'],a['reference'])
    assert a['decay']>0 and a['history'][-1]['clusters']<1e-4
    assert max(q['B'] for q in a['rows'])<max(q['base'] for q in a['rows'])
    b=calc(excess=0)
    assert all(r['B']==r['base'] for r in b['rows'])
    import json
    c=calc(data=json.dumps({'dx':1,'rows':[dict(z=i+.5,I=1e20,V=1e19) for i in range(100)]}))
    assert math.isclose(sum(q['I0'] for q in c['rows']),450)
    calc(bad=True,data='{}')
print('ted 651–660 passed')
