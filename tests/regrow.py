from sheets_lab import experiment
import math
with experiment('regrow') as calc:
    r=calc()
    assert 0<r['poly']<1 and r['SPE']>0 and r['islands']>0
    assert r['after']<r['defects'] and r['end']<=r['finish']
    assert math.isclose(r['dose'],sum(q['trapped'] for q in r['rows'])*1e-5/r['ny'])
    u=calc(N=0,C=0,t=0)
    assert u['SPE']==0 and u['islands']==1 and u['finish']==100 and u['v']<r['v']
    s=calc(t=101,next=0)
    assert s['SPE']==1 and s['islands']==0 and s['after']==s['defects']
    b=calc(ori='111')
    assert b['finish']==400 and b['SPE']<.3 and b['capture']<s['capture']
    calc(bad=True,N=1.5)
print('regrow 791–800 passed')
