"""Capture Win386 metafile setup, primitives and screen viewport without a host DC."""
import json,sys
from pathlib import Path
from struct import pack,unpack
from win386 import Machine,R,SP,END,sym

def decade(x,y,dy,exponent):
    # BESCHY computes two label anchors. Only the two-character I2
    # conversion is supplied at the external Fortran boundary.
    m=Machine()
    events=[]
    def xy():
        return [unpack('<f',m.m.mem_read(m.r(r),4))[0] for r in R[:2]]
    def plot():
        events.append(['L' if m.word(m.r(R[2]))==2 else 'M',*xy()])
        m.ret(0,1)
    def label():
        events.append(['T',*xy(),m.string(m.word(m.r(R[2])),2),0])
        m.ret(0,2)
    def integer():
        assert m.r(R[0])==exponent
        m.m.mem_write(m.word(0x6379c),f'{exponent:2d}'.encode())
        m.ret()
    m.hook('UPLOT',plot)
    m.hook('USYMBL',label)
    for name in ['RT@SetIntl','RT@SetFmt','RT@IOWrite','RT@EndIO']:
        m.hook(name,lambda:m.ret())
    m.hook('RT@OutINT4',integer)
    for j,r in enumerate(R):m.w(r,0x92000+4*j)
    m.m.mem_write(0x92000,pack('<fffiii',x,y,dy,exponent,1,0))
    m.w(SP,0xefff4)
    m.m.mem_write(0xefff4,pack('<III',END,0x92010,0x92014))
    m.run(sym['BESCHY'])
    return events

def legend(slot,element):
    from unicorn.x86_const import UC_X86_REG_ESI,UC_X86_REG_EDI
    m=Machine()
    events=[]
    def xy():
        return [unpack('<f',m.m.mem_read(m.r(r),4))[0] for r in R[:2]]
    def plot():
        events.append(['L' if m.word(m.r(R[2]))==2 else 'M',*xy()])
        m.ret(0,1)
    def label():
        events.append(['T',*xy(),m.string(m.word(m.r(R[2])),10).rstrip(),0])
        m.ret(0,2)
    m.hook('UDPLOT',plot)
    m.hook('USYMBL',label)
    m.w(SP,0xef000)
    m.put(0xef034,0x92000)
    m.put(0x92000,element)
    m.put(0x6d434,slot)
    m.m.mem_write(0x6dbf4,pack('<ff',14,16))
    m.w(UC_X86_REG_ESI,0x92004)
    m.w(UC_X86_REG_EDI,0x92008)
    m.put(0x92008,1)
    m.run(0x48567,0x486bc)
    return events

def curve(samples,left,right):
    m=Machine()
    ops=[]
    def plot():
        x,y=[unpack('<f',m.m.mem_read(m.r(r),4))[0] for r in R[:2]]
        ops.append(['L' if m.word(m.r(R[2]))==2 else 'M',x,y])
        m.ret(0,1)
    m.hook('UDPLOT',plot)
    for a,x in [(0x6a15c,2.125),(0x6a7b0,3.5),(0x6a164,14),(0x6a7b4,.25),
                (0x6a7b8,left),(0x6a7bc,right),(0x6a160,(right-left)/14.75)]:
        m.m.mem_write(a,pack('<f',x))
    m.m.mem_write(0x92000,pack('<iffiiifi',1,-1,1,1,len(samples),1,1,0))
    m.m.mem_write(0x92100,pack('<'+'f'*len(samples),*samples))
    for reg,ptr in zip(R,[0x92000,0x92004,0x92008,0x92100]):m.w(reg,ptr)
    m.w(SP,0xeffe8)
    m.m.mem_write(0xeffe8,pack('<6I',END,0x9200c,0x92010,0x92014,0x92018,0x9201c))
    m.run(sym['PLCUR1'])
    return ops

def hpgl():
    m=Machine()
    for ext in ('RT@SetUnit','RT@SetFmt','RT@SetErr','RT@SetIOS','RT@EndIO','RT@IOWrite'):
        m.hook(ext,lambda:m.ret(0))
    values=[]
    def integer():
        v=m.r(R[0])
        values.append(v if v<2**31 else v-2**32)
        m.ret()
    m.hook('RT@OutINT4',integer)
    result=[]
    for j,(x,y) in enumerate([(0,0),(.1,.1),(-.5,-1),(19.25,24.25),(25.125,17.6),(2.125,3.5)]):
        m.m.mem_write(0x92000,pack('<ffi',x,y,0))
        for i,r in enumerate(R[:3]):m.w(r,0x92000+i*4)
        m.w(SP,0xefffc)
        m.run(sym['PDRAW' if j%2 else 'PMOVE'])
        result.append([x,y,*values])
        values.clear()
    return result

def dash(index):
    m=Machine()
    ops=[]
    def plot():
        x,y=[unpack('<f',m.m.mem_read(m.r(r),4))[0] for r in R[:2]]
        ops.append(['L' if m.word(m.r(R[2]))==2 else 'M',x,y])
        m.ret(0,1)
    m.hook('UPLOT',plot)
    m.put(0x9200c,1)
    m.put(0x92010,index)
    m.w(R[0],0x9200c)
    m.w(R[1],0x92010)
    m.run(0x4a19c)
    for x,op in [(0,3),(.37,2),(1.89,2)]:
        m.m.mem_write(0x92000,pack('<ffi',x,1,op))
        for j,r in enumerate(R):m.w(r,0x92000+j*4)
        m.w(SP,0xefff8)
        m.m.mem_write(0xefff8,pack('<II',END,0x92014))
        m.run(sym['UDPLOT'])
    return ops

def overlay():
    counters=[]
    for fresh in (0,1):
        m=Machine()
        m.put(0x6d434,3)
        m.put(0x670d0,fresh)
        m.run(sym['PLOTER'],0x46165)
        counters.append(m.word(0x6d434))
    layers=[]
    for samples in ([1e15,1e16,1e17,1e16,1e15],[1e17,1e16,1e15,1e16,1e17]):
        layers.append(curve(samples,0,4))
    commands=layers[0]+layers[1]
    return dict(counters=counters,layers=layers,primitives=capture(702,1031,commands)['primitives'])

def capture(width,height,commands,zero=False):
    m=Machine()
    ops=[]
    def intercept(name,n,result=1):
        def call():
            args=[m.word(m.r(SP)+4*i) for i in range(n,0,-1)]
            args=[x if x<2**31 else x-2**32 for x in args]
            if name=='TEXTOUT':args[3:]=[m.string(args[3],args[4])]
            ops.append([name,*args])
            m.ret(result,n)
        m.hook(name,call)
    for name,n in dict(CREATEMETAFILE=1,SETWINDOWEXT=3,SETWINDOWORG=3,CREATEPEN=3,
                       SETMAPMODE=2,SETVIEWPORTEXT=3,SETVIEWPORTORG=3,SETBKMODE=2,
                       PLAYMETAFILE=2,MOVETO=3,LINETO=3,SELECTOBJECT=2,TEXTOUT=5).items():
        intercept(name,n)
    # Separate boundary experiment. The unmodified program pushes 1.
    if zero:m.hook(0x11f46,lambda:m.put(m.r(SP),0))
    m.put(0x635ee,1)
    m.run(sym['fnSheet_'],0x11f76)
    sheet=ops.copy()
    ops.clear()
    m.put(0x7e3bc,1+(2<<16))
    for kind,x,y,*label in commands:
        args=pack('<ff',x,y)
        if label:
            m.m.mem_write(0x91000,label[0].encode('ascii')+b'\0')
            args+=pack('<II',0x91000,label[1])
        sp=0xefffc-len(args)
        m.w(SP,sp)
        m.m.mem_write(sp,pack('<I',END)+args)
        m.run(sym[{'M':'fnMove_','L':'fnDraw_','T':'fnSymbl_'}[kind]])
    primitives=ops.copy()
    ops.clear()
    m.w(SP,0xefffc)
    m.w(R[0],1)
    m.put(0x7e3c6,(width<<16)+height)
    m.put(0x7e3c0,3)
    m.run(0x118db,0x1193f)
    return dict(sheet=sheet,primitives=primitives,viewport=ops.copy())

if __name__=='__main__':
    commands=[['M',.25,.25],['L',19.25,.25],['L',19.25,24.25],['L',.25,24.25],['L',.25,.25],
              ['M',2.125,3.5],['L',16.875,3.5],['L',16.875,19.75],
              ['T',2.125,21,'ICECREM',0],['T',1,10,'cm-3',1]]
    for j in range(5):commands+=decade(2.125,3.5+j*4,.4,14+j)
    curves=[]
    for samples,left,right in [([1e15,1e16,-1e16,1e17,1e16,0,1e15],0,6),
                               ([1e15,1e16,1e17,1e16,1e15],.5,3.5)]:
        segments=curve(samples,left,right)
        curves.append(dict(samples=samples,left=left,right=right,segments=segments))
        commands.extend(segments)
    commands.extend([['M',14,14],['L',14,19.5]])
    for i in range(1,7):commands.extend(legend(i,i))
    data={'hpgl':hpgl(),'dashes':[dash(i) for i in range(1,10)],'overlay':overlay(),'curves':curves,'commands':commands,'captures':[],'zeroPens':capture(702,1031,commands,True)['sheet'][4:]}
    for landscape in (False,True):
        for dpi in (96,300,600):
            w,h=(297,210) if landscape else (210,297)
            width,height=[int((v-24)*dpi/25.4) for v in (w,h)]
            data['captures'].append(dict(dpi=dpi,landscape=landscape,width=width,height=height,
                                         **capture(width,height,commands)))
    path=Path('tests/vector_gdi.json')
    payload=json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n'
    if '--write' in sys.argv:path.write_bytes(payload.encode())
    else:assert path.read_text()==payload
    print(len(data['captures']),'Win386 viewport traces matched')
