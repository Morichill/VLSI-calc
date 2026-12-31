"""Exercise Watcom's coroutine-based formatted I/O with a memory-only unit."""
from win386 import Machine, R, PC, SP, sym
import base64,json,subprocess

def watcom():
    # _InitIO_ and DoWrite_ use two stacks, an IOCB and a format buffer.
    m=Machine()
    m.put(0x7e758,0x90080)
    m.hook(0x90080,lambda:m.ret(1)) # single-byte character width
    m.put(0x7e680,0x13eed)
    m.put(0x7e69c,0x88000)
    m.put(0x64544,0xde000)
    m.put(0x7e6a8,0x91000)
    m.m.mem_write(0x647c9,b'\1')
    m.m.mem_write(0x64eb4,b'\1')
    m.hook('malloc_',m.malloc)
    m.hook('free_',lambda:m.ret())
    m.hook(0,lambda:m.m.emu_stop())
    return m

def sequential_unit(machine,unit,width=80,records=None):
    """Provide Watcom a connected sequential unit and replace its host record I/O."""
    control=0xa0000
    machine.put(0x7e690,control)  # head of the connected-unit list
    for offset,value in {4:0xa0080,0x10:0xa1000,0x14:1,0x28:width,0x30:unit}.items():
        machine.put(control+offset,value)
    written=[]
    def write():
        handle,buffer,length,_=map(machine.r,R)
        assert handle==0xa0080 and 0<=length<=width,(handle,length,width)
        written.append(bytes(machine.m.mem_read(buffer,length)).decode('latin1'))
        machine.ret(0)
    machine.hook('FPutRec_',write)
    if records is not None:
        incoming=iter(records)
        def read():
            handle,buffer,limit,_=map(machine.r,R)
            record=next(incoming,None)
            assert record is not None,'premature end of input'
            data=record.encode('latin1')
            assert handle==0xa0080 and len(data)<=limit,(len(data),limit)
            machine.m.mem_write(buffer,data)
            machine.ret(len(data))
        machine.hook('FGetRec_',read)
    def io_error():
        code=machine.word(machine.r(SP)+4)
        raise AssertionError(f'Watcom I/O error {code:#x} on unit {unit}')
    machine.hook('IOErr_',io_error)
    return written


def original(image,export):
    m=watcom()
    m.m.mem_write(0x67000,image)
    lines=[]
    if export:
        # Redirect the external logical unit to an 80-column internal file.
        m.put(0x90200,0x90210)
        m.put(0x90204,80)
        def unit():
            if lines or m.word(0x90210):lines.append(m.string(0x90210,80).rstrip(' '))
            m.w(R[0],0x90200)
            m.w(R[1],1)
            m.w(PC,sym['RT@SetIntl'])
        m.hook('RT@SetUnit',unit)
        m.hook('MACHIN',lambda:m.ret())
        m.w(R[0],0x90000)
        m.run(sym['EXPFMT'])
        lines.append(m.string(0x90210,80).rstrip(' '))
    else:
        m.hook('InitPrintWnd_',lambda:m.ret())
        m.hook('OpenPrintWnd_',lambda:m.ret())
        m.hook('PrintWndLine_',lambda:(lines.append(m.string(m.r(R[0]),80).rstrip(' ')),m.ret()))
        m.run(sym['PRIOUT'])
    return lines

def verify():
    js=r"""const k=require('./src/kernel')(),run=require('./src/engine');
    const src='GRID DXSI=.05 XMAX=2\nSUBSTR ELEM=B CONC=1e15\n'+process.argv[1];
    const printed=run(src,{},undefined,()=>k).saved.at(-1).text;
    k.io.start();k.io.now=new Date(1998,0,21,9,46,59);k.invoke('EXPFMT',[0x90000]);
    const image=Buffer.from(k.I.buffer,0x67000,0x15600).toString('base64');
    console.log(JSON.stringify({image,printed,out:k.io.text()}));"""
    counts=[0,0]
    for route in ['PRINT ALL=TRUE','DEPOSIT OXTHI=.035\nPRINT B-ACT=TRUE',
                  'IMPLANT ELEM=P ENERGY=80 DOSE=1e14\nPRINT ALL=TRUE',
                  'IMPLANT ELEM=As ENERGY=150 DOSE=1e13\nOXIDIZE TEMP=1000 TIME=15\nPRINT SUM=TRUE SUM-ACT=TRUE']:
        case=json.loads(subprocess.check_output(['node','-e',js,route]))
        image=base64.b64decode(case['image'])
        for j,key in enumerate(['printed','out']):
            expected=original(image,j)
            actual=[s.rstrip(' ') for s in case[key].splitlines()]
            diff=[(i,x,y) for i,(x,y) in enumerate(zip(expected,actual)) if x!=y]
            assert len(expected)==len(actual) and not diff,(key,len(expected),len(actual),len(diff),diff[:4])
            counts[j]+=len(actual)
    print('Original Watcom formatted records matched, PRIOUT and EXPFMT',counts)
if __name__=='__main__':verify()
