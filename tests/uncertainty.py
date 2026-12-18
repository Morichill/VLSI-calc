from sheets_lab import experiment
import math
with experiment('uncertainty') as calc:
    r=calc(n=8192)
    assert math.isclose(r['analytic'],math.sqrt(.37)) and abs(r['sd']-r['analytic'])<.025
    assert r['observedP']<r['parameterP'] and r==calc()
    s=calc(model='profile',a='log',b='uniform',corr='1 1\n1 1',noise=0)
    assert s['rows'][5]['y025']==s['rows'][5]['p025'] and s['rows'][-1]['median']<18
    calc(bad=True,corr='1 1.01\n1.01 1')
    calc(bad=True,corr='1 0\n1 1')
print('uncertainty 1371–1380 passed')
