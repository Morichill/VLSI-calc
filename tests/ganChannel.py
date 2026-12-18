from sheets_lab import experiment
import math
with experiment('ganChannel') as calc:
    a=calc()
    assert 0<a['delayed']<a['ns']<a['polarization'] and a['Rdyn']>a['Rdc']
    assert a['well'][-1]['Ec']>a['E0']>0
    assert a['rows'][-1]['pulse']<a['rows'][-1]['DC']
    assert calc(x=.32)['ns']>a['ns']
    assert calc(x=.26,recess=7)['ns']<a['ns']
    b=calc(recess=2,gate='M',sp=2)
    assert b['capacitance']<a['capacitance']
    assert calc(FP=0)['effective']>b['effective']
    c=calc(pulse=200)
    assert math.isclose(c['Rdyn'],c['Rdc'])
    assert calc(Vg=-8,x=.05)['Rdc'] is None
    calc(bad=True,FP=4)
print('ganChannel 1171–1180 passed')
