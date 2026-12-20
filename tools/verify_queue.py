"""Replay ABORTDLGPROC and ABORTPROC with a deterministic Win16 message queue."""
import json,sys
from pathlib import Path
from win386 import Machine,sym,R,SP

def trace(slot):
    m=Machine()
    m.put(0x7ddd4,slot)
    m.put(0x7ddd0,97)
    m.put(0x7ddb4+4*slot,31)
    m.put(0x7ddc8,0)
    queue=[]
    calls=[]
    def peek():
        if not queue:return m.ret(0,5)
        m.put(m.word(m.r(SP)+20),queue.pop(0))
        m.ret(1,5)
    def dialog():
        handle=m.word(m.r(SP)+8)
        event=m.word(m.word(m.r(SP)+4))
        calls.append([event,handle])
        m.ret(int(handle==event),2)
    def normal(which):
        calls.append([m.word(m.word(m.r(SP)+4)),which])
        m.ret(0,1)
    m.hook('PEEKMESSAGE',peek)
    m.hook('ISDIALOGMESSAGE',dialog)
    m.hook('TRANSLATEMESSAGE',lambda:normal('translate'))
    m.hook('DISPATCHMESSAGE',lambda:normal('dispatch'))
    out=[]
    for msg,cmd in [(0x110,0),(0x111,1),(0x111,2),(0x111,2),(0x110,0)]:
        m.w(SP,0xefe00)
        m.put(0xefe0c,cmd)
        m.put(0xefe10,msg)
        m.run(sym['ABORTDLGPROC'],0xee1e if cmd==2 else 0xee5c)
        reply=m.r(R[0])
        m.put(0x7ddb0,12<<16|11)
        m.put(0x7ddb4,14<<16|13)
        queue[:]=[11,13,14,25]
        calls.clear()
        m.w(SP,0xefffc)
        m.w(R[0],slot)
        m.run(sym['CancelTest_'])
        out.append([msg,cmd,reply,m.word(0x7ddd0),m.word(0x7ddb4+4*slot),m.r(R[0]),calls.copy()])
    return out

path=Path('tests/abort_queue.json')
text=json.dumps([trace(1),trace(2)])+'\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
print('Two abort slots and four message destinations verified')
