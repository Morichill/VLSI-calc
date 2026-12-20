"""Probe signed division at the original PRIOUT, CMPRD and PENPATH sites."""
import json,sys
from pathlib import Path
from unicorn import UcError, UC_ERR_EXCEPTION
from unicorn import x86_const
from lift import scan
from win386 import Machine,R

def signed(x):
    return x if x<2**31 else x-2**32

def probe(start,ins,a,b):
    m=Machine()
    for reg in R[:2]:m.w(reg,a&0xffffffff)
    m.w(getattr(x86_const,'UC_X86_REG_'+ins.op_str.upper()),b&0xffffffff)
    try:m.run(start,ins.address+ins.size)
    except UcError as exc:
        if exc.errno!=UC_ERR_EXCEPTION:raise
        return None
    return [signed(m.r(reg)) for reg in R[:2]]

cases=[]
for name in ['PRIOUT','CMPRD','PENPATH']:
    code=scan(name)
    for i,ins in enumerate(code):
        if ins.mnemonic!='idiv':continue
        pre=code[i-1]
        assert pre.mnemonic=='sar' and pre.op_str=='edx, 0x1f'
        for a,b in [(0,2),(-1,9),(100,3),(-100,3),(100,-3),(-100,-3),(2147483647,9),
                    (-2147483648,1),(-2147483648,-1),(1,0)]:
            cases.append([name,ins.address,a,b,probe(pre.address,ins,a,b)])
path=Path('tests/watcom_idiv.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'signed divisions, exceptions',sum(row[-1] is None for row in cases))
