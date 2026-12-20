"""Replay each lifted Win386 FSCALE and round its output to binary64."""
import json, sys, struct
from pathlib import Path
from lift import names, scan
from win386 import Machine, pack

m = Machine()
# Load exponent then significand. Store scaled result and pop exponent.
m.m.mem_write(0xf0000, bytes.fromhex('dd 05 08 00 09 00 dd 05 00 00 09 00 dd 1d 10 00 09 00 dd d8'))
cases = []
for name in names:
    for op in scan(name):
        if op.mnemonic != 'fscale':
            continue
        for x, y in [(1,0),(-2,3.8),(1.5,-2.9),(0,2048),(-0.,1200),(.25,1024),(2,-1075),(2.5,-1076),(1e-300,1500),(1e300,-1500)]:
            m.m.mem_write(0x90000,pack('<dd',x,y))
            m.run(0xf0000,0xf000c)
            m.m.emu_start(op.address,op.address+op.size,count=1)
            m.run(0xf000c,0xf0014)
            result=struct.unpack('<d',m.m.mem_read(0x90010,8))[0]
            cases.append([name,op.address,x,y,result])
text=json.dumps(cases,allow_nan=False)+'\n'
path=Path('tests/watcom_fscale.json')
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'FSCALE results')
