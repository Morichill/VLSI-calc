from sheets_lab import experiment
import math
with experiment('photoCell') as calc:
    a=calc()
    assert math.isclose(a['Jsc'],a['Jph'],rel_tol=1e-12)
    assert 0<a['FF']<1 and 0<a['eta']<1 and abs(a['iv'][-1]['J'])<1e-12
    assert all(q['P']<=a['Pm']+1e-12 for q in a['iv'])
    assert all(0<=q['EQE']<=q['IQE']<=1 for q in a['rows'])
    b=calc(data='500 1e14 1000\n600 1e14 1000',R=0,d=10)
    assert math.isclose(b['rows'][0]['absorbed'],1-math.exp(-1))
    assert calc(Lc=10)['Jph']<b['Jph']
    calc(bad=True,source='fdtd')
    calc(bad=True,source='spectrum',data='600 1 1\n500 2 3')
print('photoCell 1261–1270 passed')
