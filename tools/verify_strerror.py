"""Record actual Watcom error string addresses, including invalid codes."""
from pathlib import Path
import json,sys
from win386 import Machine,R,SP,END,sym

m=Machine()
rows=[]
for n in [*range(-16,65),0x80000000,0x10000,0x7fffffff]:
    m.w(SP,0xefffc)
    m.put(0xefffc,END)
    m.w(R[0],n)
    m.run(sym['strerror_'])
    addr=m.r(R[0])
    rows.append([n,addr,bytes(m.m.mem_read(addr,80)).split(b'\0')[0].decode('ascii')])
path=Path('tests/watcom_errors.json')
data=(json.dumps(rows)+'\n').encode()
if '--write' in sys.argv:path.write_bytes(data)
assert path.read_bytes()==data
print(len(rows),'Watcom strerror cases')
