"""Replay Watcom ASCII comparisons, including output registers."""
import json,sys
from pathlib import Path
from win386 import Machine,R,SP,END,sym

m=Machine()
cases=[]
assert sym['stricmp_']==sym['strcmpi_']
samples=['','a','A','Z','[','@','a\0X','A\0y','\xff','\x80','GRID','grid']
for a in samples:
    for b in samples:
        for name in ['stricmp_','strnicmp_','memicmp_']:
            for n in ([9] if name=='stricmp_' else [0,1,3,5]):
                for reg,v in zip(R,[0x90001,0x90102,n,42]):m.w(reg,v)
                for ptr,s in [(0x90001,a),(0x90102,b)]:
                    m.m.mem_write(ptr,s.encode('latin1').ljust(8,b'\0'))
                m.w(SP,0xefffc)
                m.put(0xefffc,END)
                m.run(sym[name])
                assert m.r(R[3])==42
                result=m.r(R[0])
                cases.append([name,a,b,n,[result if result<2**31 else result-2**32,m.r(R[1]),m.r(R[2])]])
path=Path('tests/watcom_icmp.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'Watcom comparison calls')
