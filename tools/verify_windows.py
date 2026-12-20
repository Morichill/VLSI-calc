"""Replay allocation failure, retry and modal error calls without real windows."""
from win386 import Machine, SP, R, sym
from pathlib import Path
import sys,json

def trace(proc,value,reply):
    m=Machine()
    events=[]
    def hook(name,label,count):
        def invoke():
            args=[m.word(m.r(SP)+4*j) for j in range(count,0,-1)]
            if label=='MAKE':args=args[1:] # ignore the emulator's code selector
            if label=='DIALOG':
                args[1]=m.string(args[1])
                args.append(m.word(0x6148c))
            if label=='MESSAGEBOX':args[1:3]=map(m.string,args[1:3])
            events.append([label,*args])
            result=reply if label=='MAKE' else 0x1002a if label=='GETFOCUS' else 1
            if label=='GLOBALALLOC':
                result=0x10007 if sum(e[0]==label for e in events)>reply else 0
            m.ret(result,count)
        m.hook(name,invoke)
    for name,count in [('GLOBALALLOC',2),('GETFOCUS',0),('MESSAGEBOX',4)]:hook(name,name,count)
    hook('_COVER_MAKEPROCINSTANCE','MAKE',3)
    hook('_COVER_DIALOGBOX','DIALOG',4)
    hook('_COVER_FREEPROCINSTANCE','FREE',1)
    m.put(0x7d832,92)
    m.put(0x7d836,91)
    m.w(R[0],value)
    m.run(sym[proc])
    return [proc,value,reply,events,m.word(0x6148c) if proc=='StartErrDialog_' else m.word(0x7d8a8)&65535]

cases=[trace('InitPrintWnd_',n,f) for n in (0,1,80,65536,0xffffffff) for f in range(3)]
cases+=[trace('StartErrDialog_',code,h) for code in (0,1,4,0xffffffff) for h in (0,0x80000200)]
path=Path('tests/window_calls.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'original Win386 window traces',cases[-1])
