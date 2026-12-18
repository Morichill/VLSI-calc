from sheets_lab import experiment
import math
with experiment('ionEtch') as calc:
    r=calc()
    assert 0<r['narrow']['z']<r['wide']['z'] and r['narrow']['edge']>r['narrow']['z']
    assert math.isclose(sum(q['p'] for q in r['angles']),1)
    a=calc(R=0)
    assert a['narrow']['z']==a['narrow']['edge']
    b=calc(H=.4)
    assert b['wide']['hit']<b['narrow']['hit'] and b['narrow']['z']==.4
    c=calc(M=1)
    assert math.isclose(c['narrow']['lost'],1/c['erosion']) and c['narrow']['hit'] is None
    d=calc(E=20,chem=0)
    assert d['wide']['z']==0
    calc(bad=True,w=2)
print('ionEtch 981–990 passed')
