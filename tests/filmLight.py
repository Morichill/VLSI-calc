from sheets_lab import experiment
import math
with experiment('filmLight') as calc:
    a=calc()
    assert all(abs(v['error'])<1e-11 and v['A']>0 for v in a['rows'])
    assert a['point']['Rs']!=a['point']['Rp'] and a['best']['R']<=a['scan'][0]['R']
    b=calc(mode='back',pol='p')
    assert all(abs(v['error'])<1e-11 for v in b['rows'])
    c=calc(angle=0,ns=1.5,layers='50 1.5 0',ar=math.sqrt(1.5))
    assert math.isclose(c['point']['R'],2*.04/1.04)
    z=calc(mode='bulk')
    assert math.isclose(z['point']['R'],.04) and z['best']['R']<1e-12
    assert math.isclose(z['best']['d'],550/4/math.sqrt(1.5))
    calc(bad=True,data='600 1 0\n500 1 0')
print('filmLight 1241–1250 passed')
