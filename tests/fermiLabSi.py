from sheets_lab import experiment
import math
with experiment('fermiLabSi') as calc:
    r=calc()
    assert math.isclose(r['sweep'][80]['F'],.7651470246254,rel_tol=1e-8)
    assert abs(r['fd']['residual'])<1e4 and r['rows'][0]['ion']<r['rows'][26]['ion']
    assert math.isclose(r['back'],1e19,rel_tol=1e-9)
    z=calc(ND=1e13,NA=0)
    assert math.isclose(z['fd']['n'],z['mb']['n'],rel_tol=1e-5)
    b=calc(ND=1e21,ED=0,density=1e22)
    assert b['fd']['degenerate'] and b['fd']['einstein']>1.5
    assert math.isclose(b['back'],1e22)
    assert calc(gd=4)['fd']['donors']<b['fd']['donors']
    calc(bad=True,density=0)
print('fermiLabSi 1011–1020 passed')
