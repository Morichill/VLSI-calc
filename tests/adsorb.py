from sheets_lab import experiment
import math
with experiment('adsorb') as calc:
    r=calc()
    assert all(abs(a['A']+a['B']+a['free']-1)<1e-10 for a in r['rows'])
    assert r['iso'][0]['A']==0 and r['iso'][-1]['B']<r['iso'][0]['B']
    assert math.isclose(r['JA'],.003/math.sqrt(2*math.pi*.032/6.02214076e23*1.380649e-23*450))
    z=calc(D=0)
    assert z['profile'][-1]['A']-z['profile'][0]['A']>r['profile'][-1]['A']-r['profile'][0]['A']
    u=calc(p=10,q=0,E=2,k=0)
    assert .99999<u['rows'][-1]['A']<=1.00000001 and u['rows'][-1]['rate']==0
    assert calc(s=0)['rows'][-1]['free']==1
    calc(bad=True,s=1.1)
print('adsorb 801–810 passed')
