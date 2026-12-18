from sheets_lab import experiment
import math
with experiment('clusters') as calc:
    for ion in ['B','P','As']:
        a=calc(ion=ion)
        assert all(math.isclose(r['free']+r['pair']+r['cluster'],r['C']) for r in a['rows'])
        assert min(v for r in a['rows'] for v in [r['free'],r['pair'],r['cluster']])>=0
        assert a['inactive']>0
    assert calc(V=0)['inactive']==0
    assert calc(ion='B',I=0)['inactive']==0
    calc(bad=True,n=2.1)
print('clusters 661–670 passed')
