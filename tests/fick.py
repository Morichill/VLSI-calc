from sheets_lab import experiment
import math
with experiment('fick') as calc:
    a=calc()
    assert a['error']<.001 and abs(a['history'][-1]['error'])<a['history'][-1]['Q']*1e-10
    for r in a['rows']:
        assert abs(r['C']/1e19-math.erfc(r['x']/a['length']/math.sqrt(2)))<.001
    assert a['flux'][0]['J']>0 and a['flux'][-1]['J']==0
    b=calc(mode='dose',law='thermal')
    assert b['error']<.001 and all(math.isclose(r['Q'],1e14) for r in b['history'])
    assert math.isclose(b['D'],.76*math.exp(-3.46/(8.617333262e-5*1273)))
    calc(bad=True,n=41.1)
print('fick 601–610 passed')
