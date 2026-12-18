from sheets_lab import experiment
import math
with experiment('yeeFilm') as calc:
    a=calc()
    assert abs(a['point']['A']-a['absorbed'])<.01 and a['absorbed']>0
    assert max(abs(z['R']-z['Rtm']) for z in a['rows'])<.03
    b=calc(wp=0)
    assert abs(b['point']['A'])<.002 and b['absorbed']==0
    c=calc(phase=1.3)
    assert abs(c['point']['T']-c['point']['Ttm'])<.015
    d=calc(index=1,phase=0)
    assert abs(d['point']['T']-1)<.001 and d['point']['R']<1e-8
    assert calc(wp=.5,w0=0)['absorbed']>0
    calc(bad=True,C=1)
print('yeeFilm 1251–1260 passed')
