"""Probe Watcom signed/unsigned conversions in the original Win386 image."""
from pathlib import Path
import json,sys
from win386 import Machine, R, SP, END, sym

m=Machine()
ptr=0x90003
rows=[]
for radix in range(2,37):
    for value in sorted({0,1,radix-1,radix,radix+1,radix**2-1,radix**2,0x7fffffff,
                         0x80000000,0x80000001,0xdeadbeef,0xffffffff,0xfffffffe}):
        for op in ('itoa_', 'utoa_', 'ltoa_', 'ultoa_'):
            m.m.mem_write(ptr-1,b'~'*37)
            m.w(R[0],value)
            m.w(R[1],ptr)
            m.w(R[2],radix)
            m.w(SP,0xefffc)
            m.put(0xefffc, END)
            m.run(sym[op])
            data=bytes(m.m.mem_read(ptr-1,37))
            text,tail=data.split(b'\0',1)
            assert m.r(R[0])==ptr and text[0]==126 and tail==b'~'*len(tail)
            rows.append([op,value,radix,text[1:].decode('ascii'),m.r(R[1])])
path=Path('tests/watcom_itoa.json')
raw=(json.dumps(rows)+'\n').encode()
if '--write' in sys.argv:path.write_bytes(raw)
assert path.read_bytes()==raw
print(len(rows),'Watcom integer conversions')
