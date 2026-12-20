"""Capture document line handling and scroll positions in the original Win386."""
import json,sys
from pathlib import Path
from struct import pack
from win386 import Machine,SP,R,sym

def capture(width,height,leading,count,mode,line):
    m=Machine()
    events=[]
    m.put(0x61402,17)
    m.put(0x61474,9)
    m.put(0x7d870,12)
    m.put(0x7d874,count)
    m.put(0x7d878,count+(mode=='room'))
    m.put(0x7d8f0,0x92000)
    m.put(0x7d886,int(mode=='blocked'))
    m.put(0x7d832,88)
    def realloc():
        events.append(['REALLOC',m.r(R[0]),m.r(R[1])])
        m.ret(0 if mode=='fail' else 0x92000)
    m.hook('_nrealloc_',realloc)
    def hook(name,n,reply):
        def intercept():
            args=[m.word(m.r(SP)+4*j) for j in range(n,0,-1)]
            if name=='GETTEXTMETRICS':
                m.m.mem_write(args.pop(),pack('<6h',16,0,0,0,leading,8))
            if name=='GETCLIENTRECT':
                m.m.mem_write(args.pop(),pack('<4h',0,0,width,height))
            if name=='LOADSTRING':
                m.m.mem_write(args.pop(2),b'error\0')
            if name=='MESSAGEBOX':
                args[1:3]=map(m.string,args[1:3])
            if name in ('SETSCROLLRANGE','SETSCROLLPOS'):
                args=[v if v<2**31 else v-2**32 for v in args]
            events.append([name,*args])
            m.ret(reply,n)
        m.hook(name,intercept)
    for spec in [('GETDC',1,22),('GETSTOCKOBJECT',1,23),('SELECTOBJECT',2,24),
                 ('GETTEXTMETRICS',2,1),('RELEASEDC',2,1),('GETCLIENTRECT',2,1),
                 ('SETSCROLLRANGE',5,1),('SETSCROLLPOS',4,1),('INVALIDATERECT',3,1),
                 ('LOADSTRING',4,5),('GETFOCUS',0,18),('MESSAGEBOX',4,1)]:
        hook(*spec)
    m.m.mem_write(0x91000,line.encode().ljust(131)+b'!')
    m.w(R[0],0x91000)
    m.run(sym['DocuOutput_'])
    m.w(SP,0xefffc)
    m.run(sym['ShowDocu_'])
    return [width,height,leading,count,mode,line,events,
            [m.word(a) for a in [0x7d870,0x7d874,0x7d878,0x7d87c,0x61474]],
            m.string(0x92000+132*count,132)]

cases=[capture(*dims,mode,line) for dims in [(1,2,0,0),(81,69,2,10),(600,400,0,3),(120,77,1,401)]
       for mode in ('room','expand','fail','blocked') for line in ('','  Report  ','Z'*131)]
path=Path('tests/doc_window.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'Win386 document traces',cases[6],cases[13])
