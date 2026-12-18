from sheets_lab import experiment
import math
with experiment('developCD') as calc:
    calc(bad=True,mode='last')
    r=calc(mode='demo')
    assert r['top']>=r['bottom']>0 and r['residue']<1e-8
    assert 0<sum(r['window'])<169 and r['grid'][84]['cd']==r['bottom']
    assert r['error']<=abs(r['bottom']-.45)
    assert math.isclose(r['curve'][25]['q'],.5)
    assert all(q['d2']<=q['d10'] for q in r['bossung'])
    a=calc(t=1)
    assert a['bottom']==0 and a['wall'] is None and a['residue']>.5
    calc(bad=True,n=1)
print('developCD 951–960 passed')
