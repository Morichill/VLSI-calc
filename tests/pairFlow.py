from sheets_lab import experiment
import math
with experiment('pairFlow') as calc:
    a=calc()
    assert math.isclose(a['final'],a['initial'])
    assert math.isclose(a['paired'],1-1/(1+.002*a['KV']+.005*a['KI']))
    assert calc(mode='rate',k=.001)['paired']<a['paired']
    b=calc(V=0)
    assert all(r['J']==r['JI'] and r['XV']==0 for r in b['rows'])
    assert calc(Ef=.2)['KI']<b['KI']
    assert calc(I=0)['paired']==0
print('pairFlow 631–640 passed')
