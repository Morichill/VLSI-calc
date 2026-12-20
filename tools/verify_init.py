"""Compare DOINIT, including Watcom strings and deterministic MACHIN calls."""
import json,sys,hashlib
from pathlib import Path
from struct import pack
from subprocess import check_output
from tempfile import TemporaryDirectory
from unicorn import UC_HOOK_MEM_READ,UC_HOOK_MEM_WRITE,UC_MEM_READ
from win386 import Machine,sym,R,SP

start,end=0x67000,0x90004
def spans(addrs):
    runs=[]
    for a in sorted(addrs):
        if runs and runs[-1][1]==a:runs[-1][1]+=1
        else:runs.append([a,a+1])
    return [[hex(a),b-a] for a,b in runs]

js="""
const k=require('./src/kernel')(),fs=require('fs');
const b=Buffer.from(k.I.buffer,0x67000,0x29004),lines=[];
fs.readFileSync(0).copy(b);
k.io.legacyDate=true;
k.io.now=new Date(...JSON.parse(process.argv[1]));
k.io.documentLine=s=>lines.push(s);
if(process.argv[3])k.I[0x90000/4]=Number(process.argv[3]);
const run=()=>k.invoke('DOINIT',[0x90000]);
run();
if(process.argv[2]==='2')run();
process.stdout.write(Buffer.concat([b,Buffer.from(lines.join(''),'latin1')]));
"""
def sample(flag,date,seed,repeat,cold=False):
    m=Machine()
    m.put(0x90000,flag)
    m.m.mem_write(0x697e0,bytes([seed])*(0x90000-0x697e0))
    if seed:
        for i,v in enumerate([0.,-0.,1e-30,1e-20,1e-3,1.e20]):
            m.m.mem_write(0x69214+8*i,pack('<f',v))
    before=bytes(m.m.mem_read(start,end-start))
    lines=[]
    def clock(values):
        for r,v in zip(R,values):m.m.mem_write(m.r(r),pack('<H',v))
        m.ret()
    m.hook('GETDAT',lambda:clock(date[:3]))
    m.hook('GETTIM',lambda:clock(date[3:]))
    m.hook('ShowDocu_',lambda:m.ret())
    m.hook('DocuOutput_',lambda:(lines.append(bytes(m.m.mem_read(m.r(R[0]),132))),m.ret()))
    reads,writes,initial=set(),set(),set()
    def access(uc,kind,a,size,value,user):
        if a>=0xe0000:return
        if kind==UC_MEM_READ:initial.update(i for i in range(a,a+size) if i not in writes)
        (reads if kind==UC_MEM_READ else writes).update(range(a,a+size))
    m.m.hook_add(UC_HOOK_MEM_READ|UC_HOOK_MEM_WRITE,access)
    for _ in range(repeat):
        m.w(R[0],0x90000);m.w(SP,0xefffc)
        m.run(sym['DOINIT'])
    expected=bytes(m.m.mem_read(start,end-start))+b''.join(lines)
    args=date.copy();args[1]-=1
    actual=check_output(['node','-e',js,json.dumps(args),str(repeat)],input=before)
    if cold:
        clean=check_output(['node','-e',js,json.dumps(args),str(repeat),str(flag)],input=b'')
        diff=[(hex(a),clean[a-start],expected[a-start]) for a in sorted(writes) if start<=a<end and clean[a-start]!=expected[a-start]]
        assert not diff and clean[end-start:]==expected[end-start:],(len(diff),diff[:10])
        return dict(flag=flag,initial=spans(initial),touched=len(writes),lines=len(lines))
    if actual!=expected:
        diff=[(hex(start+j),a,b) for j,(a,b) in enumerate(zip(actual,expected)) if a!=b]
        raise AssertionError((flag,len(actual),len(expected),len(diff),diff[:12]))
    payload=b''.join(bytes([expected[a-start]]) for a in sorted(writes) if start<=a<end)+b''.join(lines)
    return dict(digest=hashlib.sha256(payload).hexdigest(),flag=flag,date=date,seed=seed,repeat=repeat,lines=len(lines),
                reads=spans(reads),writes=spans(writes),writtenBytes=len(writes),maxBitDifference=0)

def bench():
    with TemporaryDirectory() as temp:
        old=Path(temp)/'previous.cjs'
        old.write_bytes(check_output(['git','show','58b9729:src/kernel.js']))
        for version in [old,Path('src/kernel.js').resolve()]:
            print(check_output(['node','--expose-gc','-e',"""
const k=require(process.argv[1])();
k.I[0x90000/4]=1;k.io.now=new Date(1996,4,22,14,2,1);
if(process.argv[3])k.I[0x90000/4]=Number(process.argv[3]);
const run=()=>k.invoke('DOINIT',[0x90000]);
for(let j=0;j<500;j++)run();
global.gc();const t=performance.now();
for(let j=0;j<10000;j++)run();
console.log(JSON.stringify({ms:performance.now()-t,buffer:k.I.buffer.byteLength,rssKiB:process.resourceUsage().maxRSS}))
""",str(version)],text=True).strip())

if __name__=='__main__':
    cases=[sample(flag,date,seed,n) for flag in (0,1,-1)
           for date,seed,n in [([1996,5,22,14,2,1],0,1),([1996,1,3,8,7,5],90,1),([2024,2,29,0,59,59],165,2)]]
    path=Path('tests/doinit.json')
    text='[\n'+',\n'.join(json.dumps(c,separators=(',',':')) for c in cases)+'\n]\n'
    if '--write' in sys.argv:path.write_bytes(text.encode())
    else:assert path.read_text()==text
    print([(c['flag'],c['writtenBytes'],c['lines']) for c in cases])
    cold=[sample(f,[1996,5,22,14,2,1],0,1,True) for f in (0,1,-1)]
    path=Path('tests/cold_init.json')
    text=json.dumps(cold,indent=1)+'\n'
    if '--write' in sys.argv:path.write_bytes(text.encode())
    else:assert path.read_text()==text
    print('Fresh kernel vs original, first-read spans', [len(r['initial']) for r in cold])
    if '--bench' in sys.argv:bench()
