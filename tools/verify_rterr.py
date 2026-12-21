"""Exercise the Watcom diagnostics without writing to a host stream."""
from win386 import Machine,SP,PC,END,R
from lift import sym,data
from watcom_errors import messages
import json,sys
from pathlib import Path

m=Machine()
m.run(sym['__InitError_'])
m.hook('RTSysInit_',lambda:m.ret())
m.hook('FlushStdUnit_',lambda:m.ret())
lines=[]
def capture():
    lines.append(m.string(m.r(R[0]),m.r(R[1])))
    m.ret()

m.hook('StdBuffer_',lambda:m.ret())
m.hook('StdWriteNL_',capture)
m.hook('StdFlush_',lambda:m.ret())
m.hook('Suicide_',m.m.emu_stop)
cases=[]
m.m.mem_write(0x91000,b'SAMPLE\0')
for code,template in messages(data).items():
    for flags in (0,0x80,0x81):
        m.put(0x7e6c4,flags)
        m.w(SP,0xe0000)
        m.put(0xe0000,END)
        m.put(0xe0004,code)
        m.put(0xe0008,0x91000 if '%s1' in template else -12)
        m.put(0xe000c,37)
        lines.clear()
        m.m.emu_start(sym['RTErr_'],END,count=40000)
        assert m.r(PC) in (sym['Suicide_'],END) and len(lines)==1,hex(m.r(PC))
        expected=template.replace('%s1','SAMPLE').replace('%i1',str(-12 & 0xffffffff)).replace('%i2','37')
        assert lines[0]=='*ERR* '+expected,(code,lines,expected)
        cases.append([code,flags,lines[0],m.word(0x7e6c4),m.r(PC)==END])
path=Path('tests/watcom_rterr.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'Watcom diagnostic lines and exits')

from struct import pack, unpack
m.m.mem_write(0xf0000,bytes.fromhex('db e3 dd 05 08 00 09 00 dd 05 00 00 09 00 dd 1d 10 00 09 00'))
def power(x,y):
 m.m.mem_write(0x90000,pack('<dd',x,y))
 m.w(SP,0xe0000)
 m.m.mem_write(0xe0000,pack('<I',0xf000e))
 m.m.emu_start(0xf0000,0xf000e,count=5)
 m.m.emu_start(sym['IF@DPOW'],0xf0014,count=150000)
 assert m.r(PC)==0xf0014,hex(m.r(PC))
 return unpack('<d',m.m.mem_read(0x90010,8))[0]



resumed=[]
for row in json.loads(Path('tests/watcom_dpow.json').read_text()):
    if len(row)!=6:continue
    for flags in (0x80,0x81):
        m.put(0x7e6c4,flags)
        m.put(0xe0008,0x91000 if '%s1' in template else -12)
        m.put(0xe000c,37)
        lines.clear()
        result=power(*row[:2])
        resumed.append([*row[:2],flags,list(lines),m.word(0x7e6c4),result])
path=Path('tests/watcom_resume.json')
text=json.dumps(resumed,allow_nan=False)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(resumed),'resumed IF@DPOW calls')

# IF@CHAR uses a destination descriptor and can resume after error 0x1904.
cases=[]
for n in [-2147483648,-65536,*range(-130,258),65535,2147483647]:
    for flags in (0,128):
        m.put(0x7e6c4,flags)
        m.w(SP,0xe0000)
        m.put(0xe0000,END)
        m.w(R[0],n & 0xffffffff)
        m.w(R[1],0x90100)
        m.put(0x90100,0x91000)
        m.put(0x90104,1)
        m.put(0x91000,0xabcdef37)
        lines.clear()
        m.m.emu_start(sym['IF@CHAR'],END,count=40000)
        assert m.r(PC) in (sym['Suicide_'],END)
        cases.append([n,flags,m.word(0x91000),m.word(0x7e6c4),m.r(PC)==END,lines.copy()])
path=Path('tests/watcom_char.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'IF@CHAR calls',cases[0],cases[1])
