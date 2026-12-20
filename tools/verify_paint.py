"""Execute the Win386 abort dialog WM_PAINT path with recorded Win16 calls."""
import json,sys
from pathlib import Path
from struct import pack
from win386 import Machine,SP,sym,R

def trace(width,height,percent,slot=None):
    m=Machine()
    calls=[]
    def intercept(name,n,reply):
        def callback():
            args=[m.word(m.r(SP)+4*j) for j in range(n,0,-1)]
            if name=='GETCLIENTRECT':
                m.m.mem_write(args.pop(),pack('<hhhh',0,0,width,height))
            if name=='RECTANGLE':
                args[1:]=[v if v<2**31 else v-2**32 for v in args[1:]]
            calls.append([name,*args])
            m.ret(reply() if callable(reply) else reply,n)
        m.hook(name,callback)
    objects=iter([23,22])
    for name,count,value in [
        ('GETDLGITEM',2,20),('INVALIDATERECT',3,1),('UPDATEWINDOW',1,1),
        ('GETDC',1,21),('GETCLIENTRECT',2,1),('GETSTOCKOBJECT',1,22),
        ('SELECTOBJECT',2,lambda:next(objects)),('RECTANGLE',5,1),
        ('DELETEOBJECT',1,1),('RELEASEDC',2,1)]:
        intercept(name,count,value)
    if slot:
        intercept('SETDLGITEMINT',4,1)
        m.put(0x7ddd4,slot)
        m.put(0x7ddae+2*slot,110+slot)
        m.w(R[0],percent & 0xffffffff)
        m.run(sym['SetProcent_'])
        assert m.word(0x7ddd0)==percent & 0xffffffff
        return calls
    m.put(0x7ddd0,percent)
    m.w(SP,0xefe00)
    m.put(0xefe10,15)
    m.put(0xefe14,19)
    m.run(sym['ABORTDLGPROC'],0xee5c)
    return calls

cases=[[w,h,p,trace(w,h,p)] for w,h in [(137,13),(321,17)] for p in [-1,0,1,33,50,99,100,101]]
path=Path('tests/abort_paint.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print('Win386 WM_PAINT',len(cases),'cases',cases[3])

cases=[[slot,p,trace(137,13,p,slot)] for slot in range(1,5) for p in (-1,0,1,33,50,99,100,101,65537)]
path=Path('tests/percent.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print('SetProcent_',len(cases),'cases',cases[0])

def sensitivity(handle,a,b):
    m=Machine()
    calls=[]
    def record():
        calls.append([m.word(m.r(SP)+4*j) for j in range(4,0,-1)])
        m.ret(1,4)
    m.hook('SETDLGITEMINT',record)
    m.put(0x7ddb4,handle)
    m.w(R[0],a & 0xffffffff)
    m.w(R[1],b & 0xffffffff)
    m.run(sym['SetSensiInfo_'])
    return [handle,a,b,calls]

cases=[sensitivity(h,a,b) for h in (0,123,65535)
       for a,b in [(0,0),(1,50),(-1,32768),(65537,-65539),(32767,65535)]]
path=Path('tests/sensi_info.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print('SetSensiInfo_',len(cases),'cases')
