from sheets_lab import experiment
import math
with experiment('stressFilm') as calc:
    a=calc()
    s=a['stress']
    assert math.isclose(s[0][0],s[1][1]) and abs(s[2][2])<1e-10
    assert math.isclose(a['kx'],6*s[0][0]*(1-.28)*100e-9/(130*(500e-6)**2))
    assert a['Dstress']<1e-14 and a['shift']!=0
    assert math.isclose(calc(hs=1000)['kx'],a['kx']/4)
    b=calc(angle=32)
    assert abs(b['stress'][0][2])<1e-10 and abs(b['stress'][2][2])<1e-10
    assert not math.isclose(b['kx'],b['ky'])
    c=calc(growth=0,af=2.6)
    assert c['hydro']==c['shift']==0 and c['Dstress']==1e-14
    calc(bad=True,C11=50)
print('stressFilm 1271–1280 passed')
