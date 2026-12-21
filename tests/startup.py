"""Windows 10/11, pywin32, psutil and Playwright. No machine-wide settings."""
import json, sys, time, tempfile, subprocess, platform
from pathlib import Path
import psutil, win32api, win32job as jobs

def trial(exe,mode,scenario,cap):
    job=jobs.CreateJobObject(None,'')
    kind=jobs.JobObjectExtendedLimitInformation
    limits=jobs.QueryInformationJobObject(job,kind)
    cpus=psutil.Process().cpu_affinity()[:2]
    assert len(cpus)==2
    limits['BasicLimitInformation'].update(Affinity=sum(1<<i for i in cpus),
        LimitFlags=jobs.JOB_OBJECT_LIMIT_AFFINITY|jobs.JOB_OBJECT_LIMIT_JOB_MEMORY|jobs.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE)
    limits['JobMemoryLimit']=cap*2**20
    jobs.SetInformationJobObject(job,kind,limits)
    with tempfile.TemporaryDirectory() as tmp:
        if scenario=='sims':
            (Path(tmp)/'trace.csv').write_text(''.join(f'{i},{102+i%10},10000,{int(i==100)},50\n' for i in range(1600)))
        if scenario=='gds':
            import klayout.db as k
            layout=k.Layout()
            unit=layout.create_cell('UNIT')
            unit.shapes(layout.layer(7,3)).insert(k.Box(0,0,1000,500))
            layout.create_cell('TOP').insert(k.CellInstArray(unit.cell_index(),k.Trans(),k.Vector(2000,0),k.Vector(0,2000),32,32))
            layout.write(str(Path(tmp)/'array.gds'))
        with subprocess.Popen(['node','tests/startup.cjs',str(exe),tmp,mode,scenario],stdin=subprocess.PIPE) as child:
            try:
                handle=win32api.OpenProcess(0x101,False,child.pid)
                jobs.AssignProcessToJobObject(job,handle)
                root=psutil.Process(child.pid)
                child.stdin.write(b'1\n')
                child.stdin.close()
                peak=count=0
                cpu={}
                until=time.monotonic()+110
                while child.poll() is None:
                    if time.monotonic()>until:raise TimeoutError()
                    rss=0
                    try:children=root.children(recursive=True)
                    except psutil.NoSuchProcess:break
                    for proc in children:
                        try:
                            rss+=proc.memory_info().rss
                            t=proc.cpu_times()
                            cpu[proc.pid]=t.user+t.system
                        except psutil.NoSuchProcess:pass
                    peak=max(peak,rss)
                    count+=1
                    time.sleep(.025)
                assert child.wait()==0
                report=json.loads((Path(tmp)/'result.json').read_text())
                report.update(scenario=scenario,capMiB=cap,peakMiB=round(peak/2**20,1),polls=count,
                    processes=len(cpu),cpuMs=round(sum(cpu.values())*1000),
                    commitMiB=round(jobs.QueryInformationJobObject(job,kind)['PeakJobMemoryUsed']/2**20,1))
                return report
            finally:
                job.Close()
                if child.poll() is None:child.kill()

if __name__=='__main__':
    exe=Path(sys.argv[1]).resolve()
    dest=Path(sys.argv[2])
    if '--hardware' in sys.argv:
        assert psutil.cpu_count(logical=False)==2 and 3*2**30<=psutil.virtual_memory().total<=4*2**30
        assert platform.release()=='10'
    reports=[]
    scenarios=('cancel','history','wafer','section','profiles') if '--views' in sys.argv else ('start','project','oxidation','active')
    if '--io' in sys.argv:scenarios=('sims','gds','draft','language','csv')
    if '--compute' in sys.argv:scenarios=('mesh','search','report','macro','materials','warm')
    for scenario in scenarios:
        if '--repeat' in sys.argv and scenario in ('start','project'):continue
        group=[]
        for mode,cap in [('full',4096),('compact',4096),('compact',1024)]:
            row=trial(exe,mode,scenario,cap)
            group.append(row)
            reports.append(row)
            print(scenario,mode,cap,row['launchMs'],row['peakMiB'],row['commitMiB'],row['samples'][-1],flush=True)
            dest.write_text(json.dumps(dict(os=platform.platform(),physicalCores=psutil.cpu_count(logical=False),ramMiB=psutil.virtual_memory().total//2**20,runs=reports),indent=2)+'\n')
        assert len({(r['numeric'],r.get('view')) for r in group})==1
        if '--baseline' not in sys.argv:
            for r in group:
                samples=r['samples']
                assert 0<r['peakMiB']<850 and r['processes']>=3
                assert r['cache']==0 and r['recentChars']<=900000
                assert r['launchMs']<15000 and max(s['clickMs'] for s in samples)<3000
                assert samples[-1]['heap']-samples[0]['heap']<3*2**20
                assert max(s['lagMs'] for s in samples)<3000
                assert max(s.get('inputMs',0) for s in samples)<3000
                assert max(s.get('cancelMs',0) for s in samples)<1000
                assert r['frameDocuments']==1 and samples[-1]['documents']<=r['blankDocuments']
                assert samples[-1]['nodes']-samples[0]['nodes']<500
                assert samples[-1]['listeners']-samples[0]['listeners']<100
            print('PASS',scenario,'peak <850 MiB, launch <15 s, input <3 s, retained growth <3 MiB')
