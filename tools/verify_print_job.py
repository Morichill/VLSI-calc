"""Run PrintPrint_ from entry to return. Stub OS calls and the printer selection dialog only."""
from pathlib import Path
import json, sys
from win386 import Machine, R, SP, sym, pack

def capture(n, rows, status):
    m=Machine()
    lines=[f'БГУ {i+1} · Si' if i%3 else '' for i in range(n)]
    for i,line in enumerate(lines):
        m.m.mem_write(0x8000+i*81,line.encode('cp1251').ljust(81,b'\0'))
    trace=[]
    def hook(name,count,result=1):
        def call():
            args=[m.word(m.r(SP)+4*j) for j in range(count,0,-1)]
            event=name
            ret=result
            if name=='GETCLIPBOX':
                m.m.mem_write(args[1],pack('<hhhh',0,7,500,7+rows*12))
            elif name=='GETTEXTMETRICS':
                m.m.mem_write(args[1],pack('<hhhhh',10,0,0,0,2))
            elif name=='GETWINDOWTEXT':
                assert args[2]==32
                m.m.mem_write(args[1],b'ICECREM\0')
                ret=7
            elif name=='STARTDOC':
                info=args[1]
                assert m.word(info)&65535==10 and m.string(m.word(info+2))=='ICECREM'
                assert m.word(info+6)==0
                if status=='abort-start':m.put(0x7de14,1)
            elif name=='ENABLEWINDOW':event=[name,args[1]]
            elif name=='MESSAGEBOX':event=[name,m.string(args[1]),m.string(args[2]),args[3]]
            elif name=='TEXTOUT':
                _,x,y,ptr,size=args
                event=[name,x,y,bytes(m.m.mem_read(ptr,size)).decode('cp1251') if size else '']
                if status=='abort' and y>0:m.put(0x7de14,1)
            trace.append(event)
            m.ret(ret,count)
        m.hook(name,call)
    m.put(0x7de10,17<<16)
    m.put(0x7de14,0)
    hook('_COVER_MAKEPROCINSTANCE',3)
    hook('_COVER_FREEPROCINSTANCE',1)
    hook('GetPrintDC_',0,0 if status=='no-dc' else 7)
    hook('_COVER_CREATEDIALOG',4,42)
    hook('ENABLEWINDOW',2)
    hook('SETABORTPROC',2)
    hook('GETWINDOWTEXT',3)
    hook('STARTDOC',2,{'error':65535,'abort-start':65535,'zero':0}.get(status,1))
    hook('GETCLIPBOX',2)
    hook('GETTEXTMETRICS',2)
    hook('GLOBALLOCK',1,0 if status=='lock' else 16<<16|0x8000)
    hook('GLOBALUNLOCK',1)
    hook('GETFOCUS',0)
    hook('MESSAGEBOX',4)
    hook('TEXTOUT',5,0 if status=='text' else 1)
    for name in ['ENDPAGE','STARTPAGE','ENDDOC','ABORTDOC','DESTROYWINDOW','DELETEDC']:
        hook(name,1)
    m.w(R[1],1)
    m.w(R[2],n)
    m.run(sym['PrintPrint_'])
    assert m.r(SP)==0xf0000
    return dict(lines=lines,rows=rows,status=status,trace=trace)

if __name__=='__main__':
    tests=[capture(n,r,s) for r in (3,7,10) for n in (0,1,r-2,r-1,2*r+1)
           for s in ('ok','zero','error','no-dc','abort-start','abort','lock','text')]
    path=Path('tests/print_jobs.json')
    data=('['+',\n'.join(json.dumps(t,ensure_ascii=False,separators=(',',':')) for t in tests)+']\n').encode()
    if '--write' in sys.argv:path.write_bytes(data)
    assert path.read_bytes()==data
    print(len(tests),'Win386 print job traces')
