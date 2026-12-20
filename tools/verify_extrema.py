"""Watcom variadic extrema. Preserve signed zeros as raw REAL*4 bits."""
import json,sys
from pathlib import Path
from win386 import Machine,R,SP,sym,pack,unpack

def bits(x):
    return unpack('<I',pack('<f',x))[0]

def probe(op,words):
    m=Machine()
    base=0xefe00
    m.w(SP,base)
    m.put(base,0xf0000)
    m.put(base+4,len(words))
    for j,v in enumerate(words):
        m.put(base+8+j*4,v)
    m.run(sym['IF@'+op],0xf0000)
    if op=='XMIN0':
        return m.r(R[0])
    m.m.mem_write(0xf0000,bytes.fromhex('d9 1d 00 00 09 00'))
    m.run(0xf0000,0xf0006)
    return m.word(0x90000)

cases=[]
for op in ['XMIN0','XAMIN1','XAMAX1']:
    for values in [[1],[-2,1],[1,-2,3],list(range(9,-9,-1)),[0,-0.0],[-0.0,0],
                   [1,3,2,-5,6],[2147483647,-2147483648],[1,1,1,1]]:
        words=[int(v)&0xffffffff if op=='XMIN0' else bits(v) for v in values]
        cases.append([op,words,probe(op,words)])
path=Path('tests/watcom_extrema.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'Watcom extrema checked')
