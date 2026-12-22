"""Observe the stack ABI and x87 return bits of Watcom decomposition routines."""
from win386 import Machine,SP,END,sym,pack
from pathlib import Path
import math,json,sys
m=Machine()
# Store ST(0) as a double and stop on the following instruction.
m.m.mem_write(END-6,b'\xdd\x1d'+pack('<I',0x90100))
rows=[]
for op in ['frexp_','floor_','modf_']:
    for x in [0.,.1,.5,.9999999999999999,1.,1.5,2.,math.pi,1e15+.25,2.**53,
              5e-324,2.**-1022,1.7976931348623157e308]+[2.**i for i in range(-1000,1001,25)]:
        for v in [x,-x]:
            m.w(SP,0xeffc0)
            m.m.mem_write(0xeffc0,pack('<IdI',END-6,v,0x90003))
            m.m.mem_write(0x90003,b'~'*8)
            m.run(sym[op])
            assert m.r(SP)==0xeffc0+(12 if op=='floor_' else 16)
            rows.append([op,pack('<d',v).hex(),m.m.mem_read(0x90100,8).hex(),m.m.mem_read(0x90003,8).hex()])
path=Path('tests/watcom_split.json')
data=(json.dumps(rows)+'\n').encode()
if '--write' in sys.argv:path.write_bytes(data)
assert path.read_bytes()==data
print(len(rows),'Watcom double decompositions')
