from sheets_lab import experiment
import math
with experiment('contactIV') as calc:
    r=calc()['point']
    a=calc(rho=0)['point']
    assert math.isclose(a['total'],.4/110) and a['total']>r['total']
    assert a['a']['drop']==0 and r['a']['drop']>0
    assert math.isclose(r['I1']+r['I2'],r['total'])
    b=calc(mode='I',I=1,rho=1e-5,kind='n',pin=0)
    assert math.isclose(b['point']['total'],.001) and b['n']==.6
    assert b['effective']<.6 and b['point']['a']['diode']>0
    c=calc(kind='p',E=0)
    assert c['effective']==c['p'] and c['Js']>0
    calc(bad=True,kind='n',I=-900)
print('contactIV 1071–1080 passed')
