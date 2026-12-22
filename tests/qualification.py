"""Run all 20 compact scenarios. Never infer physical qualification from a Job limit."""
import argparse, hashlib, json, platform, sys, tempfile
from pathlib import Path
import psutil
from startup import trial

cases='start project oxidation active cancel history wafer section profiles sims gds draft language csv mesh search report macro materials warm'.split()

def main(exe,args):
    host=dict(os=platform.platform(),physicalCores=psutil.cpu_count(logical=False),
              logicalCores=psutil.cpu_count(),ramMiB=psutil.virtual_memory().total//2**20)
    eligible=host['physicalCores']==2 and 3072<=host['ramMiB']<=4096 and sys.getwindowsversion().build<22000 and platform.release()=='10'
    if args.hardware and not eligible:
        raise SystemExit('Hardware requirement not met: '+str(host))
    report=dict(host=host,kind='hardware-candidate' if args.hardware else 'restricted-process',
                version=json.loads(Path('desktop/package.json').read_text())['version'],
                cpuAffinityCount=2,capMiB=1024,profile='compact',runs=[],
                htmlSHA256=hashlib.sha256(Path('ICECREM.html').read_bytes()).hexdigest())
    for j,name in enumerate(cases):
        row=dict(id=2309+10*j,scenario=name,passed=False)
        try:
            r=trial(exe,'compact',name,1024)
            samples=r['samples']
            last=samples[-1]
            row.update(readings=samples,cpuMs=r['cpuMs'],polls=r['polls'],samples=len(samples),processes=r['processes'],compact=r['compact'],cache=r['cache'],
                       recentChars=r['recentChars'],launchMs=r['launchMs'],peakMiB=r['peakMiB'],commitMiB=r['commitMiB'],
                       maxLagMs=max(s['lagMs'] for s in samples),maxClickMs=max(s['clickMs'] for s in samples),
                       maxInputMs=max(s.get('inputMs',0) for s in samples),
                       maxCancelMs=max(s.get('cancelMs',0) for s in samples),
                       frameDocuments=r['frameDocuments'],blankDocuments=r['blankDocuments'],documents=last['documents'],
                       nodesDelta=last['nodes']-samples[0]['nodes'],listenersDelta=last['listeners']-samples[0]['listeners'],
                       heapDelta=last['heap']-samples[0]['heap'],numeric=r['numeric'],view=r.get('view'))
            row['passed']=bool(len(samples)==5 and 0<r['peakMiB']<850 and 0<r['commitMiB']<=1024 and r['processes']>=3
                and r['compact'] and r['cache']==0 and r['recentChars']<=900000 and r['launchMs']<15000
                and max(row[k] for k in ('maxLagMs','maxClickMs','maxInputMs'))<3000 and row['maxCancelMs']<1000
                and row['heapDelta']<3*2**20 and r['frameDocuments']==1 and last['documents']<=r['blankDocuments'] and last['nodes']-samples[0]['nodes']<500
                and last['listeners']-samples[0]['listeners']<100)
        except Exception as error:
            import traceback
            traceback.print_exc()
            row['failure']=type(error).__name__
        report['runs'].append(row)
        args.output.write_bytes((json.dumps(report,indent=2)+'\n').encode())
        print(row['id'],name,row['passed'],row.get('peakMiB'),row.get('failure',''),flush=True)
    if not all(r['passed'] for r in report['runs']):raise SystemExit(1)

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('output',type=Path)
    cli.add_argument('--hardware',action='store_true')
    args=cli.parse_args()
    if not __debug__:raise SystemExit('Assertions required')
    sys.path.insert(0,str(Path('tools').resolve()))
    from desktop import prepare
    with tempfile.TemporaryDirectory() as tmp:
        stage=Path(tmp)/'stage'
        prepare(stage,'win32-x64')
        main(stage/'electron.exe',args)
