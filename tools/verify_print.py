"""Compare real Win386 page transitions, TextOut calls and trimmed line buffers."""
import json, subprocess
from win386 import Machine, R, SP, BP

def original(lines,clip,height,leading):
    m=Machine()
    allocated=[]
    def alloc():
        allocated.append(m.word(m.r(SP)+4))
        m.ret(1,2)
    m.hook('GLOBALALLOC',alloc)
    m.w(R[0],len(lines))
    m.run(0x5470)
    assert allocated==[len(lines)*81]
    m.hook('GLOBALLOCK',lambda:m.ret(16<<16 | 0x8000,1))
    m.hook('GLOBALUNLOCK',lambda:m.ret(1,1))
    for i,line in enumerate(lines):
        addr=0x90000
        m.m.mem_write(addr,line.encode('cp1251').ljust(80)+b'!')
        m.w(SP,0xefffc)
        m.w(R[0],addr)
        m.run(0x54e8)
        assert m.string(0x8000+81*i,81).encode('latin1').decode('cp1251')==line[:80].rstrip(' ')
    assert m.word(0x7d8a4)==len(lines)
    assert m.word(0x7d8a0)==max((len(s[:80].rstrip(' ')) for s in lines),default=0)
    bp=0xdf000
    m.w(BP,bp)
    m.w(SP,bp-0x200)
    for offset,value in [(0x34,len(lines)),(0x64,height),(0x5c,leading),(0x42,7),(0x3e,7+clip)]:
        m.put(bp-offset,value)
    pages=[]
    def start():
        pages.append([])
        m.ret(1,1)
    def fmt():
        dest,pattern,page,total=[m.word(m.r(SP)+4*i) for i in range(1,5)]
        buf=(m.string(pattern)%(page,total)).encode('ascii')
        m.m.mem_write(dest,buf+b'\0')
        m.ret(len(buf))
    def output():
        n,ptr,y,x=[m.word(m.r(SP)+4*i) for i in range(1,5)]
        pages[-1].append([x,y,m.string(ptr,n).encode('latin1').decode('cp1251') if n else ''])
        m.ret(1,5)
    m.hook('ENDPAGE',lambda:m.ret(1,1))
    m.hook('STARTPAGE',start)
    m.hook('sprintf_',fmt)
    m.hook('TEXTOUT',output)
    m.run(0x10f04,0x11095)
    return pages

cases=[]
expected=[]
for clip,height,leading in [(60,15,3),(103,12,2),(960,16,0)]:
    cap=clip//(height+leading)-2
    for n in sorted({0,1,cap,cap+1,2*cap,2*cap+1}):
        lines=(['   ','a'*81,'   abc  ','b'*80]+[str(i) for i in range(n)])[:n]
        expected.append(original(lines,clip,height,leading))
        cases.append([''.join(x+'\r\n' for x in lines),clip,height,leading])
js="""const p=require('./src/winPrint');console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(x=>p(...x).pages)))"""
actual=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps(cases).encode()))
for i,(a,b) in enumerate(zip(expected,actual,strict=True)):
    assert a==b,(i,a[:1],b[:1])
print(len(cases),'print jobs,',sum(len(page) for job in actual for page in job),'TextOut calls matched')

# Inject the title at the 80-byte record boundary. TextOut returns device
# coordinates and bytes, not a statement about the host's installed font.
from pathlib import Path
import sys
control=['БГУ. Кремний. Ёмкость затвора','B  1.000E+15 cm^-3','1234567890'*8]
jobs=[]
for dpi in (96,300,600):
    rows=50
    step=int((297-2*12-1)*dpi/25.4/rows)
    jobs.append(dict(dpi=dpi,rows=rows,stepDots=step,title=control[0],
                     pages=original(control,rows*step,step,0)))
path=Path('tests/print_title.json')
data=json.dumps(jobs,ensure_ascii=False,indent=2)+'\n'
if '--write' in sys.argv:path.write_bytes(data.encode())
else:assert path.read_text(encoding='utf8')==data
print('Cyrillic TextOut jobs',len(jobs))

# Pass the complete overflow sentinel to PrintWndLine_, including byte 81.
listing='  3   0.001   1.000E+15      4   0.001   1.000E+15      5   0.001   1.000E+15'
matrix=[]
for dpi in (96,300,600):
    for wrap in (False,True):
        step=int((279.4-25.4-1)*dpi/25.4/50)
        lines=['1234567890'*8,'81 END'] if wrap else ['1234567890'*8+'81 END']
        pages=original(lines+[listing,'SiC  0.125 µm'],50*step,step,0)
        matrix.append(dict(dpi=dpi,rows=50,wrap=wrap,stepDots=step,pages=pages))
path=Path('tests/print_matrix.json')
data=json.dumps(matrix,ensure_ascii=False,indent=2)+'\n'
if '--write' in sys.argv:path.write_bytes(data.encode())
else:assert path.read_text(encoding='utf8')==data
print('Matrix TextOut jobs',len(matrix))

# Eight data rows per sheet. Capture both sides of each page break.
queue=[]
for dpi in (96,300,600):
    step=int((297-24-1)*dpi/25.4/10)
    for n in (7,8,9,16,17,18):
        lines=[f'PLOT {i:02}   Si   1.000E+15' for i in range(1,n+1)]
        queue.append(dict(dpi=dpi,rows=10,n=n,stepDots=step,pages=original(lines,10*step,step,0)))
path=Path('tests/print_queue.json')
data=json.dumps(queue,ensure_ascii=False,indent=1)+'\n'
if '--write' in sys.argv:path.write_bytes(data.encode())
else:assert path.read_text(encoding='utf8')==data
print('PrintPrint page boundaries',len(queue))

def abort_trace():
    m=Machine()
    calls=[]
    def capture(name,n):
        def invoke():
            calls.append([name,*[m.word(m.r(SP)+4*i) for i in range(n,0,-1)]])
            m.ret(1,n)
        m.hook(name,invoke)
    capture('ENABLEWINDOW',2)
    capture('DESTROYWINDOW',1)
    m.put(0x7de10,42+(17<<16))
    states=[]
    for message,command in [(0x110,0),(0x111,1),(0x111,2),(0x110,0)]:
        m.w(SP,0xeff00)
        m.m.mem_write(0xeff0c,pack('<III',command,message,42))
        m.run(sym['PRINTERABORTDLGPROC'],0x10b19)
        handled=m.r(R[0])
        m.w(R[0],0)
        m.run(0x10b71,0x10b80)
        states.append([message,command,handled,m.word(0x7de14)&65535,m.r(R[0])])
    return dict(states=states,calls=calls)

from struct import pack
from win386 import sym
fields=['Sample: Si-17','Operator: BSU','БГУ. Кремний. Ёмкость затвора','B  1.000E+15 cm^-3','1234567890'*8]
records=[]
for dpi in (96,300,600):
    step=int((297-24-1)*dpi/25.4/50)
    records.append(dict(dpi=dpi,rows=50,stepDots=step,title=fields[2],fields=fields[:2],
                        pages=original(fields,50*step,step,0)))
path=Path('tests/print_fields.json')
data=json.dumps(dict(jobs=records,abort=abort_trace()),ensure_ascii=False,indent=1)+'\n'
if '--write' in sys.argv:path.write_bytes(data.encode())
else:assert path.read_text(encoding='utf8')==data
print('Dialog abort states',abort_trace())
