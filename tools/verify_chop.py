"""Run actual Watcom __CHP and the following x87 integer stores in isolation."""
import json,sys
from pathlib import Path
from lift import names,scan
from win386 import Machine,SP,sym,pack,unpack

def convert(start,ins,value):
    m=Machine()
    sp=0xed000
    m.w(SP,sp)
    m.m.mem_write(0x90000,pack('<d',value))
    m.m.mem_write(0xf0000,bytes.fromhex('dd 05 00 00 09 00'))
    m.run(0xf0000,0xf0006)
    m.run(start,ins.address+ins.size)
    offset=int(ins.op_str.partition(' + ')[2].rstrip(']') or '0',0)
    return unpack('<i',m.m.mem_read(sp+offset,4))[0]

values=[0.,-.9,.99,-1.5,2.5,2147483647.9,2147483648.,-2147483648.9,-2147483649.,4294967297.,-1e40]
cases=[]
for name in names:
    code=scan(name)
    for j,ins in enumerate(code):
        if ins.mnemonic not in ('fist','fistp'):continue
        call=code[j-2 if ins.address==0x54ae6 else j-1]
        assert call.mnemonic=='call' and int(call.op_str,16)==sym['__CHP']
        for x in values if name=='ETCH' else [values[len(cases)%len(values)]]:
            cases.append([name,ins.address,x,convert(call.address,ins,x)])
path=Path('tests/watcom_chop.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'checks at',len(set(c[1] for c in cases)),'store addresses')
