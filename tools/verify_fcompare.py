"""Run the original FCOMPP / FNSTSW / SAHF / Jcc sequences."""
import json,sys
from pathlib import Path
from lift import names,scan
from win386 import Machine,PC,pack

cases=[]
m=Machine()
m.m.mem_write(0xf0000,bytes.fromhex('dd 05 08 00 09 00 dd 05 00 00 09 00'))
for name in names:
    code=scan(name)
    for i,op in enumerate(code):
        if op.mnemonic!='fcompp':continue
        branch=code[i+3]
        assert [x.mnemonic for x in code[i+1:i+3]]==['fnstsw','sahf']
        for left,right in [('1','2'),('2','1'),('0','-0'),('inf','inf'),('-inf','0'),('nan','0'),('1','nan')]:
            m.m.mem_write(0x90000,pack('<dd',float(left),float(right)))
            m.run(0xf0000,0xf000c)
            m.m.emu_start(op.address,0xffff0,count=4)
            assert m.r(PC) in (branch.address+branch.size,int(branch.op_str,16))
            cases.append([name,branch.address,branch.mnemonic,left,right,m.r(PC)==int(branch.op_str,16)])
path=Path('tests/watcom_fcompare.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'x87 branches',set((row[2],row[-1]) for row in cases if row[3]=='nan'))
