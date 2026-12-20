"""Capture numeric returns and entries to the Watcom DPOW special handler."""
import json, sys
from pathlib import Path
from lift import sym
from win386 import Machine,SP,PC,pack
from struct import unpack
from win386 import R
m=Machine()
m.hook(0x16a58,m.m.emu_stop)
m.m.mem_write(0xf0000,bytes.fromhex('db e3 dd 05 08 00 09 00 dd 05 00 00 09 00 dd 1d 10 00 09 00'))
def power(x,y):
 m.m.mem_write(0x90000,pack('<dd',x,y))
 m.w(SP,0xe0000)
 m.m.mem_write(0xe0000,pack('<I',0xf000e))
 m.m.emu_start(0xf0000,0xf000e,count=5)
 m.m.emu_start(sym['IF@DPOW'],0xf0014,count=5000)
 if m.r(PC)==0x16a58:return [m.r(R[0])&255,None]
 if m.r(PC)==sym['RTErr_']:return
 assert m.r(PC)==0xf0014,hex(m.r(PC))
 return [None,unpack('<d',m.m.mem_read(0x90010,8))[0]]

cases=[[x,y,*power(x,y)] for x in (-1e200,-1e-200,1e-200,-4,-1,-0.,0.,.25,2,1e200)
       for y in (-3,-2,-.5,0,.5,1,2,3,1.8)]
# Follow the nonfatal path through the special handler as well.
m=Machine()
m.m.mem_write(0xf0000,bytes.fromhex('db e3 dd 05 08 00 09 00 dd 05 00 00 09 00 dd 1d 10 00 09 00'))
import math
for x,y in [(0.,1),(-0.,3),(-0.,.5)]:
 result=power(x,y)[1]
 assert result==0 and math.copysign(1,result)==1
# Follow the error path up to the Fortran runtime reporting boundary.
events=[]
m.hook('__math2err_',lambda:events.append(m.r(R[0])))
m.hook('RTErr_',m.m.emu_stop)
for row in cases:
 x,y,code,_=row
 if code is None or (x==0 and y>0):continue
 events.clear()
 result=power(x,y)
 if result is not None:
  row[3]=result[1]
  continue
 assert len(events)==1
 row.extend([events[0],m.word(m.r(SP)+4)])
path=Path('tests/watcom_dpow.json')
text=json.dumps(cases,allow_nan=False)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'DPOW cases')
