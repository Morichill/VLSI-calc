from sheets_lab import experiment
import math
with experiment('ald') as calc:
    r=calc()
    a=r['rows']
    assert a[2]['nm']==0<a[3]['nm'] and a[-1]['bottom']<a[-1]['nm']
    assert all(0<=q['GPC']<=.11 and math.isclose(q['free']+q['ligand'],1) for q in a)
    assert r['sweep'][0]['sat']==0 and math.isclose(r['sweep'][-1]['sat'],r['sweep'][-2]['sat'],rel_tol=1e-7)
    assert max(q['GPC'] for q in r['sweep'])>r['sweep'][-1]['GPC']
    n=r['needed']
    z=calc(N=n)
    assert z['rows'][-2]['nm']<8<=z['rows'][-1]['nm']
    assert calc(purge=0)['rows'][0]['leftA']>a[0]['leftA']
    u=calc(goal=2000,N=5)
    assert u['needed'] is None and u['depth'][0]['nm']==u['rows'][-1]['nm']
    calc(bad=True,delay=1.1)
print('ald 841–850 passed')
