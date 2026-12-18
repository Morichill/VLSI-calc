from sheets_lab import experiment
import math
with experiment('oxideAging') as calc:
    a=calc()
    assert a['peak']>a['rows'][-1]['dV']>0 and 0<a['recovered']<1
    assert all(x['D']<=y['D'] for x,y in zip(a['rows'],a['rows'][1:]))
    assert math.isclose(a['rows'][-1]['D'],40/a['eta'])
    assert a['range'][0]<a['life']<a['range'][1]
    assert calc(A=400)['life']<a['life']
    b=calc(A=200,Euse=4,sequence='10 7')
    assert math.isclose(a['life']/b['life'],math.exp(2)) and b['recovered']==0
    t='\n'.join(str(500*(-math.log1p(-(i+.7)/20.4))**.5) for i in range(20))
    c=calc(data=t)
    assert math.isclose(c['beta'],2) and math.isclose(c['eta'],500)
    calc(bad=True,data='1\n1\n1\n1\n1')
print('oxideAging 1281–1290 passed')
