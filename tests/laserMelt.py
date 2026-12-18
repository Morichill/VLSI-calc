from sheets_lab import experiment
import math
with experiment('laserMelt') as calc:
    a=calc()
    assert 0<a['absorbed']<a['incident'] and math.isclose(a['stored']+a['leak'],a['absorbed'])
    assert a['depth']>0 and a['life']>0
    assert math.isclose(sum(q['C'] for q in a['rows']),sum(q['C0'] for q in a['rows']))
    assert any(q['C']!=q['C0'] for q in a['rows'])
    assert calc(r=60)['depth']==0
print('laserMelt 761–770 passed')
