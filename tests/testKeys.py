from sheets_lab import experiment
import math
with experiment('testKeys') as calc:
    a=calc()
    assert math.isclose(a['sheet'],200) and math.isclose(a['contact'],2e-5)
    assert math.isclose(a['LT'],math.sqrt(10)) and a['via']==.5 and a['Kelvin']==6.3
    assert math.isclose(a['JA'],.02) and math.isclose(a['JP'],.1)
    assert a['isolation']==6000 and a['keys'][2]['x']==a['die']['x']
    b=calc(L=.5)
    assert math.isclose(b['contact'],2e-5) and b['Rc']>a['Rc']
    z=calc(data='1,11\n3,13\n5,15')
    assert z['Rc']==5 and z['sheet']==100 and not z['synthetic']
    calc(bad=True,data='1 3\n2 2\n3 1')
    calc(bad=True,data='1\n2\n3',wire=30)
print('testKeys 1191–1200 passed')
