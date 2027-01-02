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
