"""Replay the Win386 plot, step target, abort flag and error dialog boundaries."""
import json,sys
from pathlib import Path
from win386 import Machine,R,SP,BP,sym,pack

def callback(m,name,message,value,end):
    sp=0xefe00
    m.w(SP,sp)
    for offset,v in [(12,value),(16,message),(20,42)]:m.put(sp+offset,v)
    m.run(sym[name],end)

def window(name,message,value,end,retain=0):
    m=Machine()
    events=[]
    def capture(name,n):
        def invoke():
            events.append([name]+[m.word(m.r(SP)+4*i) for i in range(n,0,-1)])
            m.ret(1,n)
        m.hook(name,invoke)
    for f,n in [('ENDDIALOG',2),('ENABLEWINDOW',2),('_COVER_SENDMESSAGE',4),('DELETEMETAFILE',1)]:
        capture(f,n)
    for a,v in [(0x7e3c0,7),(0x7e3c2,8),(0x635ec,retain),(0x7d8aa,0)]:
        m.m.mem_write(a,pack('<H',v))
    callback(m,name,message,value,end)
    return dict(msg=message,key=value,retain=retain,events=events,
                after=[m.word(a)&65535 for a in (0x7d8aa,0x7e3c0,0x7e3c2)])

def step(current,requested,count,selection):
    m=Machine()
    events=[]
    m.hook('RESINP',lambda:(events.append('RESINP'),m.ret()))
    m.put(0x90000,current)
    for reg,value in zip(R,[requested,count,selection,0x90000]):m.w(reg,value)
    m.run(sym['StepTo_'],0xa15a)
    return dict(current=current,requested=requested,count=count,selection=selection,
                target=m.r(R[2])&65535,base=m.word(0x90000),events=events)

def abort(slot):
    m=Machine()
    m.put(0x7ddd4,slot)
    addr=0x7ddc6+2*slot
    m.m.mem_write(addr,pack('<H',1))
    m.hook('PEEKMESSAGE',lambda:m.ret(0,5))
    states=[]
    for message,value in [(0x110,0),(0x111,1),(0x111,2),(0x111,2),(0x110,0)]:
        callback(m,'ABORTDLGPROC',message,value,0xee1e if value==2 else 0xee5c)
        m.w(SP,0xefffc)
        m.w(R[0],slot)
        m.run(sym['CancelTest_'])
        states.append([message,value,m.word(addr)&65535,m.r(R[0])])
    return states

def transfer(mode):
    # DATA dispatch after the runtime has opened and rewound the file.
    m=Machine()
    events=[]
    def capture(name):
        def call():
            events.append([name,m.word(m.r(R[0])) if name=='DLMESS' else None])
            m.ret()
        m.hook(name,call)
    for name in ['DLMESS','DLSTAT','DSSTAT','DEVINT','CMPWRT','CMPRD','EXPFMT']:capture(name)
    m.w(SP,0xefe00)
    m.w(R[3],0x90000)
    m.w(R[2],0x90004)
    m.put(0x90000,mode)
    m.put(0x749d0,0)
    m.run(0x2ef3f,0x2efd9)
    return [mode,events,m.word(0x749d0)]

rows=dict(data=[transfer(mode) for mode in range(1,10)],
          plot=[window('PLOTWNDPROC',*args) for args in
                [(0x100,34,0x1188d),(0x100,33,0x1188d),(0x10,0,0x1188d),(2,0,0x11a96),(2,0,0x11a96,1)]],
          steps=[step(*args) for args in [(2,4,0,0),(4,2,0,0),(2,2,0,0),(2,0,5,-1),(2,0,5,7),(3,0,5,2)]],
          abort=[abort(i) for i in (1,2)],
          error=[window('ERRTXTDLGPROC',0x111,v,0xae98 if v==1 else 0xaea4) for v in (1,2)])
assert [mode for mode,_,flag in rows['data'] if flag]==[4,8]
assert [args[0][1] for _,args,_ in rows['data'] if args[0][0]=='DLMESS']==[0,1,2]
assert rows['plot'][0]['events']==rows['plot'][1]['events']==[['_COVER_SENDMESSAGE',42,273,16,0]]
assert [s['after'] for s in rows['plot'][-2:]]==[[1,0,0],[1,0,8]]
assert [(s['target'],s['base']) for s in rows['steps']]==[(4,2),(2,0),(2,2),(4,2),(4,2),(2,0)]
for states in rows['abort']:assert [s[2:] for s in states]==[[n,n] for n in (0,0,1,1,0)]
assert [s['events'] for s in rows['error']]==[[['ENDDIALOG',42,1]],[]]
print('PLOT, StepTo, CancelTest and ERRTXTDLGPROC verified')
path=Path('src/navigationReference.js')
text='const navigationReference='+json.dumps(rows,separators=(',',':'))+';\n'
if '--write' in sys.argv:path.write_bytes(text.encode())
else:assert path.read_text()==text
