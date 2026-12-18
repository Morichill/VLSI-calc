from sheets_lab import experiment
import math
with experiment('tilt') as calc:
    a=calc()
    b=calc(az=180)
    assert a['asymmetry']>.6 and math.isclose(a['asymmetry'],-b['asymmetry'])
    assert math.isclose(a['surface'],1e15*math.cos(math.radians(25))) and a['contour']
    assert all(math.isclose(x['C'],y['C'],abs_tol=1e6) for x,y in zip(a['slice'],reversed(b['slice'])))
    c=calc(turns=4)
    assert abs(c['asymmetry'])<1e-10 and len(c['paths'])==4
    assert calc(alpha=10)['paths'][0]['open']>a['paths'][0]['open']
    d=calc(turns=1,h=5,alpha=0)
    assert not d['contour'] and d['paths'][0]['open']==0
    calc(bad=True,alpha=-45)
print('tilt 541–550 passed')
