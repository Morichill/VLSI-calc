from sheets_lab import experiment
import math
with experiment('kinetic') as calc:
    r=calc(paths='A B 1 1 0 0')
    assert abs(r['half']-math.log(2))<.0004
    assert max(abs(v['A']-math.exp(-v['t'])) for v in r['rows'])<.0002
    assert r['maxError']<1e-12
    s=calc(paths='A B 1e9 1 0 4')
    assert abs(s['rows'][-1]['B']-.8)<1e-10
    r=calc(paths='A B 1 2 0 0')
    assert abs(r['rows'][-1]['A']-.2)<.001
    assert calc(paths='A C 2 1 0 0\nA B 1 1 0 0')['dominant']=='A→C'
    calc(bad=True,paths='A X')
print('kinetic 461–470 passed')
