from sheets_lab import experiment
import math
with experiment('trench') as calc:
    r=calc()
    assert r['state']==0 and r['pinch']==50 and 0<r['void']<.03 and r['barrier']>0
    assert 0 in r['map'] and 2 in r['map']
    assert calc(t=100)['void']==r['void']
    z=calc(t=0)
    assert z['state']==-1 and math.isclose(z['volume'],.03) and z['void']==0
    a=calc(t=50,b=100)
    assert a['state']==2 and a['volume']==0
    assert calc(b=1,f=1,s=.0001)['state']==1
    calc(bad=True,W=5,tol=10)
print('trench 861–870 passed')
