from sheets_lab import experiment
import math
with experiment('measureImport') as calc:
    r=calc()
    assert r['groups'][0]['n']==2 and r['rows'][2]['limit']=='<' and r['groups'][1]['mean'] is None
    a=dict(data='x;C;l;h;w;d\n"12,5";1,2e22;4,5;6,3;A;B',hi=4,wafer=5,die=6,xu='0.001',yu='1e-6')
    r=calc(**a)
    v=r['rows'][0]
    assert v['x']==.0125 and v['wafer']=='A' and v['die']=='B' and math.isclose(v['plus'],6.3e-6)
    assert calc(**r['input'])['rows']==r['rows']
    calc(bad=True,lo=5)
    calc(bad=True,lo=3,data='x,y\n0,4')
print('measureImport 1301–1310 passed')
