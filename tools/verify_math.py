"""Finite real-domain probes for the Watcom stack math entries."""
from win386 import Machine,SP,END,sym,pack,unpack
from pathlib import Path
import math,json,sys
m=Machine()
m.m.mem_write(END-6,b'\xdd\x1d'+pack('<I',0x90100))
rows=[]
positive=[.01,.1,.3,1-2**-53,1+2**-52,math.pi,123.45]+[2.**k for k in range(-90,91,3)]
for op in ['fabs_','log_','log2_','log10_','exp_','pow_']:
    args=[(x,0.) for x in positive]
    if op=='fabs_':args=[(x,0.) for x in [0.,-0.,*positive,*[-v for v in positive]]]
    if op=='exp_':args=[(k/4,0.) for k in range(-80,81)]
    if op=='pow_':args=[(x,y) for x in [.01,.3,.5,1.,2.,3.,math.pi,123.] for y in [-7.,-1.,-.5,0.,.5,1.,2.,3.,8.]]
    for x,y in args:
        m.w(SP,0xeffc0)
        m.m.mem_write(0xeffc0,pack('<Idd',END-6,x,y))
        m.run(sym[op])
        assert m.r(SP)==0xeffc0+(20 if op=='pow_' else 12)
        value=unpack('<d',m.m.mem_read(0x90100,8))[0]
        rows.append([op,x,y,value,m.m.mem_read(0xeffc4,8).hex()])
path=Path('tests/watcom_math.json')
data=(json.dumps(rows,allow_nan=False)+'\n').encode()
if '--write' in sys.argv:path.write_bytes(data)
assert path.read_bytes()==data
print(len(rows),'Watcom real math calls')
