"""Summarize a paired renderer trace without publishing process or profile data."""
import argparse
from bisect import bisect_right
from collections import Counter
import json
from math import ceil, isfinite
from pathlib import Path
from statistics import median


TRACE_TASKS = ('MajorGC', 'V8.GCFinalizeMCReduceMemory', 'V8.GC_MC_BACKGROUND_MARKING',
               'EventDispatch', 'Layout', 'Paint')


def summarize(folder):
    samples = json.loads((folder/'samples.json').read_bytes())
    trace = json.loads((folder/'chromium.json').read_bytes())['traceEvents']
    rows = samples['rows']
    assert [row['second'] for row in rows] == list(range(76))
    pid = rows[0]['renderer']
    assert all(row['renderer']==pid and not row['locked'] for row in rows)
    marks = {int(event['name'].removeprefix('vlsi-sample-')):event['ts'] for event in trace
             if event['pid']==pid and event['ph'] in ('I','R') and event['name'].startswith('vlsi-sample-')}
    times = [marks[s] for s in range(len(rows))]
    assert all(end>start for start,end in zip(times,times[1:]))
    tasks = [Counter() for _ in rows[:-1]]
    for event in trace:
        if event['pid']!=pid or event['ph']!='X' or event['name'] not in TRACE_TASKS:
            continue
        interval = bisect_right(times,event['ts'])-1
        if 0<=interval<len(tasks) and event.get('tdur',-1)>=0:
            tasks[interval][event['name']] += event['tdur']/1000
    values = [next(p['seconds'] for p in row['processes'] if p['pid']==pid) for row in rows]
    cpu = [100000*(bv-av)/(b['mono']-a['mono'])
           for a,b,av,bv in zip(rows,rows[1:],values,values[1:])]
    assert all(isfinite(x) and x>=0 for x in cpu)

    def peak(i):
        return {'seconds':i+1, 'cpuPctOfCore':round(cpu[i],3),
                'threadMsByEvent':{name:round(ms,2) for name,ms in sorted(tasks[i].items())}}

    active = cpu[8:18] if samples['mode'] in ('pointer','resize') else cpu
    return {'version':samples['version'], 'mode':samples['mode'], 'graphics':samples['graphics'],
            'intervals':len(cpu), 'measuredSeconds':round((rows[-1]['mono']-rows[0]['mono'])/1000,3),
            'activeMedianPctOfCore':round(median(active),3),
            'activeP95PctOfCore':round(sorted(active)[ceil(.95*len(active))-1],3),
            'overallPeak':peak(cpu.index(max(cpu))),
            'memoryReducerIntervals':[peak(i) for i,t in enumerate(tasks) if t['V8.GCFinalizeMCReduceMemory']],
            'cursorTasksThreadMs':{name:round(sum(t[name] for t in tasks[8:18]),2)
                                   for name in ('EventDispatch','Layout','Paint')} if samples['mode']=='pointer' else None}


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folders',type=Path,nargs='+')
    args = parser.parse_args()
    print(json.dumps([summarize(path) for path in args.folders],indent=2,allow_nan=False))
