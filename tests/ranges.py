from sheets_lab import experiment
import math
with experiment('ranges') as calc:
    a=calc()
    assert a['exact'] and len(a['rows'])==31
    ox,si,am=a['sets']
    assert math.isclose(am['Rp'],.2683,abs_tol=1e-6) and math.isclose(am['sigma'],.0734,abs_tol=1e-7)
    assert ox['Rp']!=si['Rp'] and am['sigma']!=si['sigma'] and abs(am['ratio']-2.683)<1e-5
    r=calc(data='70, .1, .02, .03\n90, .3, .04, .07')
    assert math.isclose(r['comparison']['Rp'],.2) and math.isclose(r['comparison']['lateral'],.05)
    calc(bad=True,E=95)
    calc(bad=True,ion='As',E=1100,data='')
    bf=calc(ion='BF2',E=80)
    assert len(bf['rows'])==28 and bf['baseDose']<a['baseDose']
    assert math.isclose(bf['ratio'],100/1.2,rel_tol=1e-6)
    assert calc(E=999.999)['baseDose']==bf['baseDose']
    assert calc(E=1000)['ratio']==5
    assert calc(E=1001,dose=1e12)['baseDose'] is None
print('ranges 511–520 passed')
