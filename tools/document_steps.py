"""Isolate PROCESSWNDPROC and replay TITLE, GRID with the original STEPS."""
from win386 import Machine,R,SP,PC,sym,pack
from pathlib import Path
import json,sys,subprocess

def window(message,activate,clean,answer,visible=0):
    m=Machine()
    events=[]
    def hook(name,n):
        def call():
            args=[m.word(m.r(SP)+4*(i+1)) for i in range(n)]
            events.append([name,*args])
            m.ret(1,n)
        m.hook(name,call)
    for name,n in [('CHECKMENUITEM',3),('SHOWWINDOW',2),('_COVER_SENDMESSAGE',4),
                   ('DRAWMENUBAR',1),('GETWINDOWRECT',2),('SETWINDOWPOS',7)]:hook(name,n)
    m.hook('AskAboutSave_',lambda:(events.append(['AskAboutSave_',answer]),m.ret(answer)))
    for a,v in [(0x7d82a,clean),(0x7d8fa,visible),(0x7d8fe,visible),(0x61402,0)]:
        m.m.mem_write(a,pack('<H',v))
    sp=0xefe00
    m.w(SP,sp)
    for offset,v in [(12,activate),(16,message),(20,42)]:m.put(sp+offset,v)
    m.run(sym['PROCESSWNDPROC'],0x92c8 if message==0x222 or (not clean and answer==2) else 0x5aee)
    return dict(message=message,activate=activate,clean=clean,answer=answer,events=events)

def title():
    m=Machine()
    # Seed the same non-empty wafer as the JavaScript regression.
    image=subprocess.check_output(['node','-e',"""const k=require('./src/kernel')();
    require('./src/engine')('GRID DXSI=.02 XMAX=2\\nSUBSTR ELEM=B CONC=1e15\\nDEPOSIT OXTHI=.05\\nPLOT',{},undefined,()=>k);
    process.stdout.write(Buffer.from(k.I.buffer,0x67000,0x16000))"""])
    m.m.mem_write(0x67000,image)
    m.hook('RT@Move',lambda:m.ret())
    m.hook('PUTPUT',lambda:m.ret())
    def state():
        return [m.word(a) for a in (0x749a4,0x749a0,0x749a8,0x74978,0x74994,0x749ac)]
    states=[state()]
    for cmd in [19,9]:
        m.w(SP,0xefffc)
        for i in range(3):
            m.w(R[i],0x90000+4*i)
            m.put(0x90000+4*i,0)
        m.put(0x697e0,cmd)
        m.m.mem_write(0x69a70,pack('<ff',.01,3))
        m.run(sym['STEPS'],0x2360b)
        states.append(state())
    return states

def overwrite(exists,writable,answer):
    m=Machine()
    events=[]
    m.m.mem_write(0x7de06,b'w')
    def access():
        mode=m.r(R[1])
        events.append(['access',mode])
        m.ret(0 if (writable if mode else exists) else -1)
    m.hook('access_',access)
    m.hook('MESSAGEBOX',lambda:(events.append(['MESSAGEBOX',m.word(m.r(SP)+4)]),m.ret(answer,4)))
    m.run(sym['OverwriteFile_'])
    return dict(exists=exists,writable=writable,answer=answer,events=events,result=m.r(R[0]))

def empty():
    m=Machine()
    events=[]
    def split():
        for p in [m.r(R[1]),m.r(R[2]),m.r(R[3]),m.word(m.r(SP)+4)]:m.put(p,0)
        m.ret(0,1)
    m.hook('GETDLGITEMTEXT',lambda:(m.put(m.word(m.r(SP)+8),0),m.ret(0,4)))
    m.hook('_splitpath_',split)
    m.hook('access_',lambda:m.ret(-1))
    m.put(0x90000,2)
    m.hook('__get_errno_ptr_',lambda:m.ret(0x90000))
    m.hook('SETDLGITEMTEXT',lambda:m.ret(1,3))
    m.hook('FillFileDialog_',lambda:(events.append('FillFileDialog_'),m.ret()))
    m.run(sym['TestTheFile_'])
    return dict(events=events,result=m.r(R[0]))

def backup(name):
    m=Machine()
    m.m.mem_write(0x90000,name.encode()+bytes(1))
    m.w(R[2],0x90000)
    m.hook('_LOPEN',lambda:m.ret(1,2))
    m.hook('_LCLOSE',lambda:m.ret(0,1))
    m.run(sym['ProcessFileWrite_'],sym['rename_'])
    return [name,m.string(m.r(R[1]))]

rows=dict(empty=empty(),overwrite=[overwrite(*v) for v in [(0,0,0),(1,0,0),(1,1,6),(1,1,7)]],
          backup=[backup(n) for n in ['steps.mac','steps','steps.a','steps.ab','steps.long','ab.c.d','abc.']],
          windows=[window(0x222,a,0,0,v) for a,v in [(0,0),(1,0),(1,1)]]+
     [window(0x10,0,c,r) for c,r in [(1,0),(0,2),(0,6),(0,7)]],reset=title())
print(rows)
path=Path('src/documentReference.js')
text='const documentReference='+json.dumps(rows,separators=(',',':'))+';\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert text==path.read_text()
