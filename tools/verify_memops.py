"""Sample byte transfer and fill across the Watcom Win386 entry points."""
from pathlib import Path
import json,sys
from win386 import Machine,R,SP,END,sym

base=0x90000
m=Machine()
examples=[]
for name in ['memcpy_','memmove_','memset_']:
    for n in [*range(10),15,16,17,31,32,33,63,64,65]:
        for off in [-72,-7,-3,-1,0,1,2,3,4,7,72]:
            start=base+80
            dest=start+off
            arg=(off*137+0x101)&0xffffffff if name=='memset_' else start
            m.m.mem_write(base,bytes(range(224)))
            m.w(SP,0xefffc)
            m.put(0xefffc,END)
            for reg,value in zip(R,(dest,arg,n)):
                m.w(reg,value)
            m.run(sym[name])
            assert m.r(R[0])==dest and m.r(R[2])==n
            buf=m.m.mem_read(base,224)
            assert buf[:dest-base]==bytes(range(dest-base))
            assert buf[dest-base+n:]==bytes(range(dest-base+n,224))
            examples.append([name,dest-base,arg,n,m.r(R[1]),buf[dest-base:dest-base+n].hex()])
out=Path('tests/watcom_memops.json')
data=(json.dumps(examples)+'\n').encode()
if '--write' in sys.argv:out.write_bytes(data)
assert out.read_bytes()==data
print(len(examples),'Watcom byte operations')
