from sheets_lab import experiment
import math
with experiment('barrierStack') as calc:
    a=calc()
    assert a['point']['turns']==[0,2,7,9] and len(a['point']['S'])==2
    assert max(abs(r['balance']) for r in a['rows'])<1e-9
    assert any(q['width'] and q['T']>.9 for q in a['peaks'])
    assert a['iv'][0]['I']==0 and a['ndr']
    b=calc(data='4 0 .067',mr=.18,V=.05)
    assert b['point']['ratio']!=1 and abs(b['point']['balance'])<1e-10
    c=calc(mr=.067,V=0)
    assert math.isclose(c['point']['T'],1)
    d=calc(data='3 .3 .067')
    u=3*math.sqrt(.2*.067/.03809982116)
    assert math.isclose(d['point']['T'],1/(1+.3**2*math.sinh(u)**2/(4*.1*.2)))
    calc(bad=True,data='3 .5 -1')
print('barrierStack 1221–1230 passed')
