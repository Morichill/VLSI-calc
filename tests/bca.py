from sheets_lab import experiment
import math
with experiment('bca') as calc:
    a=calc(count=4)
    b=calc(count=32)
    assert a['N']==32 and b['N']==256 and b['recoils']>0
    import statistics
    for q in [a,b]:
        assert math.isclose(q['nuclear']+q['electronic']+q['escaped'],1000,abs_tol=1e-7)
        assert math.isclose(q['stderr'],statistics.stdev(q['batches'])/math.sqrt(8))
        assert sum(v['count'] for v in q['rows'])==sum(not t['escaped'] for t in q['stops'])
    assert b['stderr']<a['stderr']
    assert calc(count=4)['stops']==a['stops']
    calc(bad=True,count=3.5)
print('bca 561–570 passed')
