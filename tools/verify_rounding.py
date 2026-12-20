"""Execute original Watcom helpers with REAL*8 inputs on the x87 stack."""
import sys,json
from pathlib import Path
from win386 import Machine,R,sym,pack,unpack

def probe(op,x,y):
    m=Machine()
    m.m.mem_write(0x90000,pack('<dd',x,y))
    # FLD y, FLD x, then store returned ST(0) as REAL*8.
    m.m.mem_write(0xf0000,bytes.fromhex('dd 05 08 00 09 00 dd 05 00 00 09 00 dd 1d 10 00 09 00'))
    m.run(0xf0000 if op=='SIGN' else 0xf0006,0xf000c)
    m.run(sym['IF@'+op])
    if op=='NINT':
        return unpack('<i',pack('<I',m.r(R[0])))[0]
    m.run(0xf000c,0xf0012)
    return unpack('<d',m.m.mem_read(0x90010,8))[0]

cases=[]
for x in [0.,-0.,1.00000004,-1.00000006,1.5,-1.5,.49999999,-.49999999,2.4999998,-2.4999998,
          1e-48,-1e-48,16777217.,-16777217.,2147483648.,-2147483904.]:
    for op,ys in [('SIGN',[1.,-1.,-0.,-1e-48]),('NINT',[0.])]:
        for y in ys:cases.append([op,x,y,probe(op,x,y)])
path=Path('tests/watcom_rounding.json')
text=json.dumps(cases,allow_nan=False)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),cases[-5:])
