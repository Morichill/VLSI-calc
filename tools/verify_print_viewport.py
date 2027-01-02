"""Replay the print window's WM_PAINT against the original Win386 code."""
from itertools import product
from math import trunc
from struct import pack

from win386 import Machine, R, SP, sym


LINES = (b'', b'  Si: 1.25E+15', 'БГУ.  '.encode('cp1251'), b'0123456789'*8, b'last')


def signed_word(value):
    return (value + 32768) % 65536 - 32768


def trace(row, column, metrics, toolbar):
    height, leading, width = metrics
    m = Machine()
    stack = 0xefe00
    m.w(SP, stack)
    m.m.mem_write(stack+8, pack('<IIII', 0, 0, 0x0f, 42))
    for address, value in [(0x7d8a4,len(LINES)), (0x7d8b8,row), (0x7d8b4,column),
                           (0x7d8a8,31), (0x7d8dc,toolbar)]:
        m.put(address,value)
    m.m.mem_write(0x8000,b''.join(s.ljust(81,b'\0') for s in LINES))
    calls = []

    def hook(name, count, result=1):
        def capture():
            args = [m.word(m.r(SP)+4*j) for j in range(count,0,-1)]
            if name in ('BEGINPAINT','ENDPAINT'):
                assert args[0]==42
                calls.append((name,))
            elif name=='GETTEXTMETRICS':
                assert args[0]==7
                m.m.mem_write(args[1],pack('<hhhhhh',height,0,0,0,leading,width))
                calls.append((name,))
            elif name=='TEXTOUT':
                dc,x,y,record,size = args
                assert dc==7
                calls.append((name,signed_word(x),signed_word(y),bytes(m.m.mem_read(record,size)) if size else b''))
            else:
                calls.append((name,*args))
            m.ret(result,count)
        m.hook(name,capture)

    for name,count,result in [('BEGINPAINT',2,7),('GETSTOCKOBJECT',1,21),('SELECTOBJECT',2,1),
                              ('GLOBALLOCK',1,16<<16|0x8000),('GETTEXTMETRICS',2,1),
                              ('TEXTOUT',5,1),('GLOBALUNLOCK',1,1),('ENDPAINT',2,1)]:
        hook(name,count,result)
    m.run(sym['PRINTWNDPROC'],0x52fe)
    assert m.r(SP)==stack and m.r(R[0])==0
    return calls


def scroll_trace(axis, request, position, thumb, control, reported):
    m = Machine()
    stack = 0xefe00
    m.w(SP, stack)
    m.m.mem_write(stack+8, pack('<IIII', thumb, request, 0x114+axis, 42))
    target = 0x7d8b8 if axis else 0x7d8b4
    for address, value in [(0x7d8a0,80), (0x7d8a4,24), (0x7d8ac,17), (0x7d8b0,9), (target,position)]:
        m.put(address,value)
    m.m.mem_write(0x7d8bc,pack('<hhhhhh',13,0,0,0,3,8))
    m.m.mem_write(0x7d8dc,pack('<h',19))
    calls = []

    def hook(name, count):
        def capture():
            args = [m.word(m.r(SP)+4*j) for j in range(count,0,-1)]
            result = 1
            if name=='GETCLIENTRECT':
                assert args[0]==42
                m.m.mem_write(args[1],pack('<hhhh',0,0,137,113))
                args[1] = 'RECT'
            elif name=='GETKEYSTATE':
                result = 0x8000 if control else 0
            elif name=='GETSCROLLPOS':
                result = reported
            calls.append((name,*args))
            m.ret(result,count)
        m.hook(name,capture)

    for name,count in [('GETCLIENTRECT',2),('GETKEYSTATE',1),('GETSCROLLPOS',2),
                       ('SETSCROLLPOS',4),('INVALIDATERECT',3)]:
        hook(name,count)
    m.run(sym['PRINTWNDPROC'],0x50e0 if axis else 0x515f)
    assert m.r(SP)==stack and m.r(R[0])==0
    return m.word(target),calls


def verify_scroll():
    cases = 0
    for axis,position,control,thumb,matching in product((0,1),(0,7,15),(False,True),(3,81),(False,True)):
        maximum, page = (15,4) if axis else (63,16)
        actions = {0:max(0,position-1), 1:min(maximum,position+1),
                   2:max(0,position-page), 3:min(maximum,position+page), 4:thumb}
        # In a Win16 scroll message the position is the low word. Track is ignored.
        keys = {} if not axis else {0x21:actions[2],0x22:actions[3],0x23:maximum if control else position,
                                    0x24:0 if control else position,0x26:actions[0],0x28:actions[1]}
        if not axis:
            keys = {0x23:maximum,0x24:0,0x25:actions[0],0x27:actions[1]}
        for request in sorted(set(actions)|set(keys)|{5,6,7,8,0x7fff}):
            expected = (actions | keys).get(request,position)
            reported = expected if matching else (expected+1)
            calls = [('GETCLIENTRECT',42,'RECT')]
            if axis and request in (0x23,0x24):
                calls.append(('GETKEYSTATE',0x11))
            calls.append(('GETSCROLLPOS',42,axis))
            if not matching:
                calls.extend([('SETSCROLLPOS',42,axis,expected,1),('INVALIDATERECT',42,0,1)])
            actual = scroll_trace(axis,request,position,thumb|0xabcd0000,control,reported)
            assert actual==(expected,calls),(axis,position,request,thumb,control,actual,expected,calls)
            cases += 1
    print(cases,'PRINTWNDPROC scroll dispatches matched')


if __name__=='__main__':
    cases=list(product((0,1,3,5),(0,1,8,79),((9,0,5),(13,3,8)),(0,7,19)))
    for row,column,(height,leading,width),toolbar in cases:
        y=trunc(1.5*toolbar+5)
        expected=[('BEGINPAINT',),('GETSTOCKOBJECT',10),('SELECTOBJECT',7,21),
                  ('GLOBALLOCK',31),('GETTEXTMETRICS',)]
        expected.extend(('TEXTOUT',5-column*width,y+i*(height+leading),line)
                        for i,line in enumerate(LINES[row:]))
        expected.extend([('GLOBALUNLOCK',31),('ENDPAINT',)])
        actual=trace(row,column,(height,leading,width),toolbar)
        assert actual==expected,(row,column,height,leading,width,toolbar,actual,expected)
    print(len(cases),'PRINTWNDPROC paint traces matched')
    verify_scroll()
