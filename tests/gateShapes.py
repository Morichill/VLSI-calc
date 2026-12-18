from sheets_lab import experiment
import math
with experiment('gateShapes') as calc:
    a=calc()
    u,f,g,s=a['devices']
    assert u['length']==45 and math.isclose(f['P'],100+3*(math.pi-4))
    assert math.isclose(g['P'],12*math.pi)
    assert math.isclose(sum(x['I'] for x in a['sheet']),s['I']) and a['sheet'][0]['I']>a['sheet'][-1]['I']
    assert a['stackHeight']==38
    b=calc(loss=0,sp=0,count=5)
    assert math.isclose(b['devices'][1]['per'],b['devices'][3]['per']) and s['per']<f['per']
    assert calc(ox=2)['devices'][2]['lambda']>g['lambda']
    calc(bad=True,r=15)
print('gateShapes 1151–1160 passed')
