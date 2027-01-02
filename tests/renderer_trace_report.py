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
    durations = [b['mono']-a['mono'] for a,b in zip(rows,rows[1:])]
    consumed = [b-a for a,b in zip(values,values[1:])]
    cpu = [100000*seconds/ms for seconds,ms in zip(consumed,durations)]
    assert all(isfinite(x) and x>=0 for x in cpu)

    def peak(i):
        return {'interval':i+1, 'elapsedMs':round(durations[i],2), 'cpuPctOfCore':round(cpu[i],3),
                'threadMsByEvent':{name:round(ms,2) for name,ms in sorted(tasks[i].items())}}

    interactive = samples['mode'] in ('pointer','resize')
    epochs = range(8,18) if interactive else range(len(cpu))
    # Interactive batches hold a fixed number of inputs and may take over one second.
    # Catch-up samples from earlier traces are too short for an idle comparison.
    idle = [i for i,ms in enumerate(durations) if (not interactive or i not in epochs) and 750<=ms<=1250]
    active = list(epochs) if interactive else idle
    assert active and (not interactive or all(durations[i]>=750 for i in active))
    valid = sorted(set(idle)|set(active))
    rates = sorted(cpu[i] for i in active)
    return {'version':samples['version'], 'mode':samples['mode'], 'graphics':samples['graphics'],
            'intervals':len(cpu), 'measuredSeconds':round((rows[-1]['mono']-rows[0]['mono'])/1000,3),
            'excludedIntervals':len(cpu)-len(valid),
            'activeWallSeconds':round(sum(durations[i] for i in active)/1000,3),
            'activeCpuSeconds':round(sum(consumed[i] for i in active),3),
            'activeMedianPctOfCore':round(median(rates),3),
            'activeP95PctOfCore':round(rates[ceil(.95*len(rates))-1],3),
            'overallPeak':peak(max(valid,key=cpu.__getitem__)),
            'memoryReducerIntervals':[peak(i) for i in valid if tasks[i]['V8.GCFinalizeMCReduceMemory']],
            'cursorTasksThreadMs':{name:round(sum(t[name] for t in tasks[8:18]),2)
                                   for name in ('EventDispatch','Layout','Paint')} if samples['mode']=='pointer' else None}


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folders',type=Path,nargs='+')
    args = parser.parse_args()
    print(json.dumps([summarize(path) for path in args.folders],indent=2,allow_nan=False))
