"""Record Win386 parser boundaries and replay one selected OPTIM trial."""
from win386 import Machine,R,BP,PC,END,parse
from verify_optim import original,JS
from pathlib import Path
from tempfile import TemporaryDirectory
import json,subprocess,sys
from struct import unpack_from

def commands(count):
    class Reader(Machine):
        def run(self,start,stop=END):
            self.m.emu_start(start,stop,timeout=30000000,count=30000000)
            assert self.r(PC)==stop
    m=Reader()
    capacity=[]
    def alloc():
        addr=m.heap
        m.heap+=0x6000
        assert m.heap<0xe8000 and m.r(R[0])<=0x6000
        m.ret(addr)
    def grow():
        addr,size=(m.r(reg) for reg in R[:2])
        assert size<=0x6000
        if addr==0x92000:capacity.append(size//12)
        if addr:m.ret(addr)
        else:alloc()
    m.malloc=alloc
    m.hook('realloc_',grow)
    m.hook('free_',lambda:m.ret())
    records=[]
    m.hook(0x233b,lambda:records.append(m.word(m.r(BP)-0xcc)))
    m.read_file('PLOT\n'*count)
    assert records[-1]==count and m.r(R[0])==0
    return [count,capacity[-1],records[-1],m.r(R[0])]

def units(text):
    packed=[]
    code,_,errors=parse(text+'\n',packed)
    return [text,code,packed,[err[0] for err in errors]]

def branch(folder,x):
    recipe=f'GRID DXSI=.02 XMAX=3;SUBSTR ELEM=B CONC=1e15;DEPOSIT OXTHI={x}um[S];OPTIMIZE OXTHI=.08um MXSTEP=4'
    entries=json.loads(subprocess.check_output(['node','-e',JS,recipe]))
    calls=subprocess.check_output(['node','tests/capture.js',folder,recipe],text=True)
    states=[]
    for j,line in enumerate(calls.splitlines()):
        if json.loads(line)['name']!='OPTIM':continue
        buf=original((folder/f'{j}.in').read_bytes())
        def word(a,fmt='i'):return unpack_from('<'+fmt,buf,a-0x67000)[0]
        states.append([word(0x7e5ac),word(0x7e5b0),word(0x90000),word(0x90004),word(0x7e500,'f')])
    assert states==[[u[k] for k in ['counter','direction','stop','bounds','storedError']] for u in (e['optim'] for e in entries)]
    return dict(input=x,states=states),entries[1]['x'][0]

with TemporaryDirectory() as folder:
    start,x=branch(Path(folder),.05)
    repeat,_=branch(Path(folder),x)
rows=dict(units=[units(s) for s in ['GRID DXSI=.01um XMAX=3','GRID DXSI=10nm XMAX=3',
    'DEPOSIT OXTHI=.05um[S]','OXIDIZE TIME=1min','OXIDIZE TIME=60s']],
    search=[start,repeat],steps=[commands(n) for n in [499,500,501,1000,1001]])
path=Path('src/branchReference.js')
text='const branchReference='+json.dumps(rows,separators=(',',':'),allow_nan=False)+';\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(rows)
