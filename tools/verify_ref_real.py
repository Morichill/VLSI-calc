"""Exercise Watcom REAL*4 arguments passed by address, including unaligned data."""
from pathlib import Path
import sys,json
from win386 import Machine,R,SP,END
from lift import sym

m=Machine()
# Store ST(0) as binary32 after XSIGN.
m.m.mem_write(0xf0000,bytes.fromhex('d9 1d 40 00 09 00'))
cases=[]
values=[0,1,0x007fffff,0x00800000,0x3effffff,0x3f000000,0x3f000001,
        0x3fc00000,0x40200000,0x4effffff,0x4f000000,0x7f7fffff,0x7f800000]
for x in values+[n|0x80000000 for n in values]:
    for offset in range(4):
        a,b=0x90000+offset,0x90013-offset
        m.put(a,x)
        def run(name):
            m.w(R[0],a)
            m.w(R[1],b)
            m.w(SP,0xefffc)
            m.put(0xefffc,END)
            m.run(sym['IF@'+name])
        run('XNINT')
        rounded=m.r(R[0])
        for y in (0,0x80000000,1,0x80000001,0x40400000,0xc0400000,0x7f800000,0xff800000):
            m.put(b,y)
            run('XSIGN')
            m.run(0xf0000,0xf0006)
            cases.append([offset,x,y,rounded,m.word(0x90040)])
path=Path('tests/watcom_ref_real.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'XSIGN pairs and',len(cases)//8,'XNINT arguments')
