"""Direct Fortran x87 intrinsics, including the diagnostic boundary."""
from win386 import Machine,SP,PC,R,pack,unpack,sym
from pathlib import Path
import math,json,sys
m=Machine()
# FINIT, load sentinel and input, store result and sentinel after return.
m.m.mem_write(0xf0000,bytes.fromhex('db e3 dd 05 08 00 09 00 dd 05 00 00 09 00 dd 1d 10 00 09 00 dd 1d 18 00 09 00'))
events=[]
m.hook('__math2err_',lambda:events.append(m.r(R[0])))
m.hook('RTErr_',m.m.emu_stop)
def probe(op,x):
    events.clear()
    m.m.mem_write(0x90000,pack('<dd',x,-17.25))
    m.w(SP,0xe0000)
    m.put(0xe0000,0xf000e)
    m.m.emu_start(0xf0000,0xf000e,count=5)
    m.m.emu_start(sym[op],0xf001a,count=150000)
    if m.r(PC)==sym['RTErr_']:
        return [op,x,None,events[:],m.word(m.r(SP)+4)]
    assert m.r(PC)==0xf001a and m.r(SP)==0xe0004
    value,guard=unpack('<dd',m.m.mem_read(0x90010,16))
    assert guard==-17.25
    return [op,x,value,events[:],None]
rows=[]
for fn in ['ABS','EXP','LOG','LOG2','LOG10']:
    for prefix in ['IF@','IF@D']:
        xs=[-3.,-1.,-.01,-0.,0.,.1,.5,1.,2.,math.pi,10.,123.,-750.,720.]
        xs+=[k/5 for k in range(-120,121)] if fn=='EXP' else [2.**k for k in range(-100,101,4)]
        rows.extend(probe(prefix+fn,x) for x in xs)
from win386 import END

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

m.m.mem_write(0xf0000,bytes.fromhex('db e3 dd 05 08 00 09 00 dd 05 00 00 09 00 dd 1d 10 00 09 00 dd 1d 18 00 09 00'))
for row in rows:
    if row[-1] is None:continue
    m.put(0x7e6c4,0x80)
    lines.clear()
    result=probe(*row[:2])
    row.append([result[2],list(lines)])
path=Path('tests/watcom_intrinsics.json')
data=(json.dumps(rows,allow_nan=False)+'\n').encode()
if '--write' in sys.argv:path.write_bytes(data)
assert path.read_bytes()==data
print(len(rows),'Watcom x87 calls')
