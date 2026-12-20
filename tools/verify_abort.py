"""Exercise the OPTIM and SENSITIV dialogs, including the CancelTest_ gate."""
import json,sys
from pathlib import Path
from win386 import Machine,sym,R,SP

def capture(mode):
    m=Machine()
    name,counter,flag,end=('OPTIABORTDLGPROC',0x7ddc4,0x7ddce,0xee91) if mode==5 else ('SENSABORTDLGPROC',0x7ddc0,0x7ddcc,0xeed9)
    m.hook('PEEKMESSAGE',lambda:m.ret(0,5))
    m.put(counter,23)
    m.put(0x7ddcc,0)
    rows=[]
    for msg,command in [(0x110,0),(0x111,1),(0x111,2),(0x111,2),(0x110,0)]:
        m.w(SP,0xefe00)
        m.put(0xefe0c,command)
        m.put(0xefe10,msg)
        m.run(sym[name],end if msg==0x110 else end+22)
        states=[]
        for current,lock,slot in [(mode,0,1),(mode,0,2),(mode,1,1),(7-mode,0,1)]:
            m.put(0x75410,current)
            m.put(0x76ca0,lock)
            m.w(SP,0xefffc)
            m.w(R[0],slot)
            m.run(sym['CancelTest_'])
            states.append(m.r(R[0]))
        rows.append([msg,command,m.word(counter),m.word(flag)&65535,*states])
    return rows

if __name__=='__main__':
    data={str(i):capture(i) for i in (2,5)}
    path=Path('tests/study_abort.json')
    text=json.dumps(data,indent=1)+'\n'
    if '--write' in sys.argv:path.write_bytes(text.encode())
    else:assert path.read_text()==text
    print(data)
