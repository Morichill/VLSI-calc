from sheets_lab import experiment
import math
with experiment('identify') as calc:
    r=calc()
    assert r['rank']==2 and len(r['interval'])==2 and r==calc()
    assert r['interval'][0]['lo']<19<r['interval'][0]['hi'] and r['recommend']==.8
    assert math.isclose(math.prod(r['sv'])**2,r['F'][0][0]*r['F'][1][1]-r['F'][1][0]**2)
    p=calc(model='product')
    assert p['rank']==1 and p['sv'][1]==0 and p['corr'] is None and abs(sum(p['weak']))<1e-10
    assert max(v['delta'] for v in p['rows'])<1e-8 and len(p['interval'])==1 and p['recommend'] is None
    calc(bad=True,n=1)
print('identify 1381–1390 passed')
