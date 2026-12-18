from sheets_lab import experiment
import math
with experiment('segregation') as calc:
    a=calc()
    q=a['sharp']
    assert math.isclose(q['JL'],q['JR'],rel_tol=1e-8) and q['JR']!=0 and abs(q['error'])<q['initial']*1e-9
    assert a['sharp']['c']!=a['blur']['c']
    b=calc(dir='si',cap=1e11,advance=25,evap=1e-7)
    assert math.isclose(b['k']*a['k'],1)
    for k in ['sharp','blur']:
        s=b[k]
        assert 0<s['stored']<=1e11 and s['swept']>0 and s['evaporated']>0
        assert abs(s['error'])<s['initial']*1e-9
    calc(bad=True,advance=3)
print('segregation 681–690 passed')
