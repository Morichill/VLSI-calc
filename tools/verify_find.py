"""Compare offsets, including NUL and non-byte integer arguments."""
from pathlib import Path
import json,sys
from win386 import Machine,R,SP,END,sym

m=Machine()
ptr=0x90001
other=0x90203
out=[]
for raw in (b'',b'abcabc',b'\xffa\0b',bytes(range(1,256))):
    m.m.mem_write(ptr,raw+b'\0')
    cases=[]
    for arg in [-1,*range(257),353,0x100ff,b'',b'cba',b'\xff',b'z\0a',bytes(range(128,256))]:
        multiple=isinstance(arg,bytes)
        if multiple:m.m.mem_write(other,arg+b'\0')
        m.w(R[0],ptr)
        m.w(R[1],other if multiple else arg&0xffffffff)
        m.w(SP,0xefffc)
        m.put(0xefffc,END)
        m.run(sym['strpbrk_' if multiple else 'strchr_'])
        result=m.r(R[0])
        cases.append([arg.hex() if multiple else arg,result-ptr if result else None])
    out.append([raw.hex(),cases])
path=Path('tests/watcom_find.json')
data=(json.dumps(out)+'\n').encode()
if '--write' in sys.argv:path.write_bytes(data)
assert path.read_bytes()==data
print(sum(len(c) for _,c in out),'Watcom search calls')
