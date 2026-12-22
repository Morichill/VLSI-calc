"""Exercise decimal scanning and end pointers in the original Win386 image."""
from pathlib import Path
import json,sys
from win386 import Machine,SP,END,R,sym
m=Machine()
m.m.mem_write(END-6,b'\xdd\x1d\x00\x01\x09\x00')
src=0x90000
rows=[]
cases=['',' -','  .',' 1.','++1','nan','INF','0x1p2','-0','-.0D4','3,14','1.2.3','1.e+','1D-','2d3rest',
       '9007199254740993','99999999999999999','-1e400','1e-326','1e-324','-.01e-500','-1e-324']
for number in ['0','5','-.007','123.45','0.001234567890123456789','+9.999999','-00025000.08000']:
    for power in [-325,-309,-308,-216,-150,-39,-9,0,1,13,28,54,108,216,307,308,309]:
        for op in 'eEDd':cases.append('\t '+number+op+str(power)+';')
for s in cases:
    m.m.mem_write(src,s.encode()+b'\0')
    m.w(SP,0xefffc)
    m.put(0xefffc,END-6)
    m.w(R[0],src)
    m.w(R[1],0x90203)
    m.run(sym['strtod_'])
    rows.append([s,m.word(0x90203)-src,m.m.mem_read(0x90100,8).hex()])
path=Path('tests/watcom_strtod.json')
data=(json.dumps(rows)+'\n').encode()
if '--write' in sys.argv:path.write_bytes(data)
assert path.read_bytes()==data
print(len(rows),'Watcom strtod calls')
