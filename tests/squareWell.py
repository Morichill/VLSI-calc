from sheets_lab import experiment
import math
with experiment('squareWell') as calc:
    a=calc()
    assert all(0<v['tail']<1 and v['E']<.35 and v['residual']<1e-7 for v in a['levels'])
    assert all(abs(z-int(i==j))<1e-10 for i,s in enumerate(a['S']) for j,z in enumerate(s))
    r=calc(wall='hard')
    assert math.isclose(r['levels'][1]['E']/r['levels'][0]['E'],4,rel_tol=.0002)
    assert math.isclose(r['levels'][0]['E'],math.pi**2*.03809982116/.067/100,rel_tol=4e-5)
    assert a['levels'][0]['E']<r['levels'][0]['E']
    assert r['spectrum'][0]['E0']>r['spectrum'][-1]['E0']
    assert calc(wall='finite',mb=.2)['levels'][0]['E']<a['levels'][0]['E']
    calc(bad=True,count=2.5)
print('squareWell 1201–1210 passed')
