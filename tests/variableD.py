from sheets_lab import experiment
import math
with experiment('variableD') as calc:
    r=calc()
    assert r['xj']>r['reference'] and abs(r['m'])<1e-10
    assert r['iterations']>160 and all(math.isclose(q['D'],q['D0']+q['D1']+q['D2']) for q in r['rows'])
    a=calc(B=0,G=0,data='1e14 1e-14\n1e19 1e-14')
    assert math.isclose(a['xj'],a['reference'])
    assert abs(a['rows'][120]['DM']/1e-14-1)<.02
    calc(bad=True,data='1e19 1e-14\n1e14 1e-14')
print('variableD 611–620 passed')
