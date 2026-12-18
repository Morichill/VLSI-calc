from sheets_lab import experiment
import math
with experiment('fastPaths') as calc:
    a=calc(rho=0)
    b=calc(grain=600)
    c=calc(mode='mono')
    assert a['Deff']>b['Deff']>c['Deff'] and a['rows'][-1]['Cu']>c['rows'][-1]['Cu']
    assert a['breakTime'] is not None and c['breakTime'] is None
    assert all(0<=q['pass']<=1 for q in a['rows'])
    d=calc(**{'pass':0,'trap':0})
    assert d['efficiency']==0 and d['rows'][0]['pass']==0
print('fastPaths 691–700 passed')
