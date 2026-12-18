from sheets_lab import experiment
import math
with experiment('eBeam') as calc:
    r=calc()
    a=r['rows']
    assert r['rms']<r['rms0'] and r['seconds']>0
    assert a[22]['before']<a[118]['before']
    assert math.isclose(a[118]['after'],a[118]['forward']+a[118]['back'])
    assert len(r['errors'])==12*48
    b=calc(steps=0,delta=0)
    assert b['rms']==b['rms0']
    assert math.isclose(b['seconds'],6*8*48*300*100*1e-8/200)
    c=calc(eta=0,E=60)
    assert c['sigma']<b['sigma'] and all(q['back']==0 for q in c['rows'])
    calc(bad=True,w=140,pitch=100)
print('eBeam 961–970 passed')
