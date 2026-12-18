from sheets_lab import experiment
import math
with experiment('pecvd') as calc:
    r=calc()
    a=r['rows'][0]
    assert a['v']>0 and a['rho']>r['rows'][-1]['rho']
    assert math.isclose(a['cycle'],a['v']*.002)
    b=calc(I=1e18)
    assert b['ratio']<r['ratio'] and b['rows'][0]['hydrogen']>a['hydrogen']
    assert calc(data='5 2\n15 2')['yieldIon']==0
    u=calc(data='120 1',gamma=1)
    assert u['rows'][0]['v']<0 and u['rows'][0]['rho'] is None
    assert calc(D=0)['rows'][0]['v']==0
    calc(bad=True,data='2 0')
    calc(bad=True,data='2 -1\n4 5')
print('pecvd 851–860 passed')
