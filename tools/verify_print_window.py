"""Original OpenPrintWnd_ with controlled Win16 message queues."""
import json,sys
from pathlib import Path
from win386 import Machine,SP,sym

def trace(dialog,created,queue):
    m=Machine()
    m.put(0x7d820,dialog)
    m.put(0x7d832,92|(93<<16))
    m.put(0x7d836,91)
    m.put(0x7d8aa,1)
    events=[]
    messages=iter(queue)
    message=''
    def hook(name,n):
        def invoke():
            nonlocal message
            args=[m.word(m.r(SP)+4*j) for j in range(n,0,-1)]
            reply=1
            if name=='CREATEWINDOW':
                args[:2]=map(m.string,args[:2])
                reply=created
            elif name=='GETMESSAGE':
                message=next(messages,'')
                args.pop(0)
                reply=int(bool(message))
                if message=='X':m.put(0x7d8aa,1)
            elif name not in ('ENABLEWINDOW','SHOWWINDOW'):
                args[-1]=message
                if name=='ISDIALOGMESSAGE':reply=int(message=='D')
                if name=='TRANSLATEMDISYSACCEL':reply=int(message=='A')
                if name=='DISPATCHMESSAGE' and message=='C':m.put(0x7d8aa,1)
            events.append([name,*args])
            m.ret(reply,n)
        m.hook(name,invoke)
    for name,n in [('ENABLEWINDOW',2),('CREATEWINDOW',11),('SHOWWINDOW',2),
                   ('GETMESSAGE',4),('ISDIALOGMESSAGE',2),('TRANSLATEMDISYSACCEL',2),
                   ('TRANSLATEMESSAGE',1),('DISPATCHMESSAGE',1)]:hook(name,n)
    m.run(sym['OpenPrintWnd_'])
    return [dialog,created,queue,events,m.word(0x7d8aa)&65535]

cases=[trace(d,c,q) for d in (0,71) for c in (0,0x10005)
       for q in ('','D','A','W','DAW','XW','CWD','ADWC')]
path=Path('tests/print_window.json')
text=json.dumps(cases)+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print(len(cases),'OpenPrintWnd_ traces',cases[-1])
