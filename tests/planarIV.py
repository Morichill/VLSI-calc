from sheets_lab import experiment
import math
with experiment('planarIV') as calc:
    a=calc()
    assert a['Le']==.5 and 75<a['SS']<95 and 60<a['DIBL']<80
    assert a['v1']>a['v2'] and a['gm']>0
    assert all(v==0 for v in a['output'][0].values())
    b=calc(VB=1,geo='mask')
    assert b['Le']==.9 and b['W']==4 and b['v1']>a['v1']
    c=calc(kind='p')
    assert c['body']==1 and c['v1']<0 and c['rows'][-1]['Id2']<0
    assert abs(calc(d=0,lo=.8)['DIBL'])<1e-6
    calc(bad=True,dl=.6)
print('planarIV 1141–1150 passed')
