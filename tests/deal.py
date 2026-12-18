from sheets_lab import experiment
import math
with experiment('deal') as calc:
    a=calc()
    assert max(abs(q['x']-q['root']) for q in a['rows'])<1e-7
    assert all(math.isclose(q['reaction']+q['diffusion'],1) for q in a['rows'])
    assert math.isclose(calc(t=a['inverse'])['rows'][-1]['x'],20,rel_tol=1e-7)
    assert calc(gas='Wet',t=10)['rows'][-1]['x']>a['rows'][-1]['x']
    assert calc(plane=111)['linear']!=a['linear']
    b=calc(source='custom',p=2,goal=1)
    assert b['B']==400 and b['inverse'] is None
print('deal 721–730 passed')
