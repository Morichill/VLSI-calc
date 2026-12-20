"""Probe Win386 CMPWRT stack temporaries. No file or printer access."""
import json,sys
from pathlib import Path
from lift import scan
from win386 import Machine,SP,pack

cases=[]
code=scan('CMPWRT')
for j,i in enumerate(code):
    if i.mnemonic!='fstp' or 'qword' not in i.op_str:continue
    load=code[j+1]
    assert load.mnemonic=='fld' and load.op_str==i.op_str
    offset=int(i.op_str.split('+')[1][:-1],0)
    for x in [0.,-0.,1.,-3.25,1+2**-35,1e-80,-1e120,1/3,2**-149]:
        m=Machine()
        m.w(SP,0xe0000)
        addr=0xe0000+offset
        m.m.mem_write(addr-2,b'#'*12)
        m.m.mem_write(0x90000,pack('<d',x))
        m.m.mem_write(0xf0000,bytes.fromhex('dd 05 00 00 09 00 dd 1d 10 00 09 00'))
        m.run(0xf0000,0xf0006)
        m.run(i.address,load.address+load.size)
        m.run(0xf0006,0xf000c)
        cases.append([offset,x,m.m.mem_read(addr-2,12).hex(),m.m.mem_read(0x90010,8).hex()])
assert len(cases)==18
path=Path('tests/cmp_double.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'CMPWRT double temporaries')
