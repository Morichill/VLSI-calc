from sheets_lab import experiment
import math
with experiment('poissonFV') as calc:
    r=calc()
    assert math.isclose(r['rows'][0]['D'],r['rows'][-1]['D'],rel_tol=1e-10)
    assert math.isclose(r['rows'][0]['E']/r['rows'][-1]['E'],3)
    assert math.isclose(r['energy'],r['right']/2)
    a=calc(e2=3.9,ref=2)
    assert all(math.isclose(q['V'],2+q['x'],abs_tol=1e-10) for q in a['rows'])
    b=calc(sigma=20)
    assert math.isclose(b['rows'][80]['D']-b['rows'][79]['D'],20e-6)
    z=calc(mode='gate',Q=10,rho=20)
    assert math.isclose(z['gateLeft']+z['gateRight'],1e-14)
    assert abs(z['gauss'])<1e-24
    assert math.isclose(calc(ref=7)['Vf']-z['Vf'],5)
    calc(bad=True,e1=0)
print('poissonFV 1021–1030 passed')
