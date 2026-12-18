from sheets_lab import experiment
import math
with experiment('xrd') as calc:
    a=calc()
    hkl={tuple(r[k] for k in 'hkl'):r for r in a['reflections']}
    assert hkl[2,0,0]['extinct'] and hkl[2,2,2]['extinct']
    q=hkl[1,1,1]
    assert math.isclose(q['F2'],32) and q['mult']==8 and abs(q['angle']-28.44)<.02
    b=calc(a=5.46,D=10)
    peak=next(v for v in b['reflections'] if not v['extinct'])
    assert peak['angle']<q['angle'] and peak['width']>q['width']
    x=peak['angle']
    f=calc(a=5.431,data=f'27 0\n{x} 100\n29 0')
    assert math.isclose(f['fit'],5.46)
    calc(bad=True,data='x y')
print('xrd 491–500 passed')
