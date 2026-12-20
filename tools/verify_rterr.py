"""Exercise the Watcom diagnostics without writing to a host stream."""
from win386 import Machine,SP,PC,END,R,BP
from lift import sym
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
for code in (0xf00,0xf01,0x1801):
    for flags in (0,0x80,0x81):
        m.put(0x7e6c4,flags)
        m.w(SP,0xe0000)
        m.put(0xe0000,END)
        m.put(0xe0004,code)
        lines.clear()
        m.m.emu_start(sym['RTErr_'],END,count=40000)
        assert m.r(PC) in (sym['Suicide_'],END) and len(lines)==1,hex(m.r(PC))
        cases.append([code,flags,lines[0],m.word(0x7e6c4),m.r(PC)==END])
path=Path('tests/watcom_rterr.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'Watcom diagnostic lines and exits')
