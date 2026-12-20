"""Verify RESTTL writes against Unicorn, including untouched COMMON bytes."""
from pathlib import Path
from struct import pack
from subprocess import check_output
from tempfile import TemporaryDirectory
from unicorn import UC_HOOK_MEM_READ,UC_HOOK_MEM_WRITE,UC_MEM_READ
from win386 import Machine,sym
import json,sys

start,end=0x67000,0x90000
vectors=[(2.27,.001,1,0),(1,0,0,-1),(.01,1e-7,1e5,2147483647),
         (1e5,.5,1,-2147483648),(3,1,1e-6,32),(2.27,0,100,1)]
def ranges(addrs):
    out=[]
    for a in sorted(addrs):
        if out and out[-1][1]==a:out[-1][1]+=4
        else:out.append([a,a+4])
    return [[hex(a),(b-a)//4] for a,b in out]

def trace(v):
    m=Machine()
    m.m.mem_write(start,b'\xa5'*(end-start))
    for addr,value in zip([0x68a74,0x69250,0x69254,0x6e550],v):
        m.m.mem_write(addr,pack('<i' if addr==0x6e550 else '<f',value))
    before=bytes(m.m.mem_read(start,end-start))
    reads,writes=set(),set()
    def access(uc,kind,a,size,value,user):
        if 0xe0000<=a<0xf0000:return
        assert start<=a<end and size==4 and not a%4
        (reads if kind==UC_MEM_READ else writes).add(a)
    m.m.hook_add(UC_HOOK_MEM_READ|UC_HOOK_MEM_WRITE,access)
    m.run(sym['RESTTL'])
    return before,bytes(m.m.mem_read(start,end-start)),reads,writes

js="""
const k=require('./src/kernel')(),fs=require('fs');
const b=Buffer.from(k.I.buffer,0x67000,0x29000);
fs.readFileSync(0).copy(b);k.invoke('RESTTL');process.stdout.write(b)
"""
for i,v in enumerate(vectors):
    before,expected,r,w=trace(v)
    if not i:reads,writes=r,w
    assert (reads,writes)==(r,w)
    actual=check_output(['node','-e',js],input=before)
    if actual!=expected:
        raise AssertionError(hex(start+next(j for j,(x,y) in enumerate(zip(expected,actual)) if x!=y)))
report=dict(vectors=vectors,reads=ranges(reads),writes=ranges(writes),words=len(writes),maxBitDifference=0)
print(report)
path=Path('tests/resttl.json')
text=json.dumps(report,indent=2)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
if '--bench' in sys.argv:
    with TemporaryDirectory() as temp:
        old=Path(temp)/'previous.cjs'
        old.write_bytes(check_output(['git','show','395d94f:src/kernel.js']))
        for version in [old,Path('src/kernel.js').resolve()]:
            print(check_output(['node','--expose-gc','-e',"""
const k=require(process.argv[1])();
for(let j=0;j<100;j++)k.invoke('RESTTL');
global.gc();const t=performance.now();
for(let j=0;j<10000;j++)k.invoke('RESTTL');
console.log(JSON.stringify({ms:performance.now()-t,buffer:k.I.buffer.byteLength,rssKiB:process.resourceUsage().maxRSS}))
""",str(version)],text=True).strip())
