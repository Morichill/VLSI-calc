"""Trace the x87 REAL*4 return, including both sides of the skew thresholds."""
import json,sys
from struct import pack,unpack
from pathlib import Path
from subprocess import check_output
from tempfile import TemporaryDirectory
from win386 import Machine,sym,SP,R
from unicorn import UC_HOOK_MEM_READ,UC_HOOK_MEM_WRITE,UC_MEM_READ
from verify_init import spans

def native(x,seed,access):
    m=Machine()
    m.w(R[0],0x90000)
    m.m.mem_write(0x90000,pack('<f',x))
    m.m.mem_write(0xefffc-0xb0+0x20,pack('<f',seed))
    m.put(0xefffc,0xfffea)
    m.m.mem_write(0xfffea,b'\xd9\x1d'+pack('<I',0x90004))
    def hook(uc,kind,a,n,value,user):
        if a<0xe0000:access[kind!=UC_MEM_READ].update(range(a,a+n))
    m.m.hook_add(UC_HOOK_MEM_READ|UC_HOOK_MEM_WRITE,hook)
    m.run(sym['CUMIN'])
    return unpack('<f',m.m.mem_read(0x90004,4))[0]

access=[set(),set()]
xs=sorted({i/16 for i in range(-112,113)}|{sgn*x for sgn in [1,-1] for x in
           [1e-6,.001,.94,1.99999988,2.00000024,5.656854,5.656855,6.9999995,7.0000005,8]})
rows=[[x,native(x,0,access)] for x in xs]
ambiguous=[x for x,v in rows if v==0 and native(x,37,access)==37]
print('Dependent on initial stack slot:',ambiguous)
js="""const k=require('./src/kernel')();console.log(JSON.stringify(JSON.parse(process.argv[1]).map(x=>{
 k.F[0x90000/4]=x;return k.invoke('CUMIN',[0x90000])
})))"""
out=json.loads(check_output(['node','-e',js,json.dumps(xs)]))
bad=[(x,y,z) for (x,y),z in zip(rows,out,strict=True) if y!=z]
assert not bad,(len(bad),bad[:8])
print(len(rows),'CUMIN values matched')
report=dict(vectors=rows,reads=spans(access[0]),writes=spans(access[1]),stackDependent=ambiguous,maxAbsError=0)
text=json.dumps(report,separators=(',',':'))+'\n'
path=Path('tests/cumin.json')
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert text==path.read_text()
if '--bench' in sys.argv:
    with TemporaryDirectory() as temp:
        old=Path(temp)/'base.cjs'
        # The previous invoke() forgot to classify CUMIN as an x87 result.
        source=check_output(['git','show','58b9729:src/kernel.js']).decode()
        old.write_text(source.replace("['FNI','UMOD'","['CUMIN','FNI','UMOD'"),encoding='utf8')
        for version in [old,Path('src/kernel.js').resolve()]:
            print(check_output(['node','--expose-gc','tests/cumin.cjs','--bench',version],text=True))
