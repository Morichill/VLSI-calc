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


def scroll_trace(message, request, positions, thumb, control, reported):
    m = Machine()
    stack = 0xefe00
    m.w(SP, stack)
    m.m.mem_write(stack+8, pack('<IIII', thumb, request, message, 42))
    for address, value in [(0x7d8a0,80), (0x7d8a4,24), (0x7d8ac,17), (0x7d8b0,9),
                           (0x7d8b4,positions[0]), (0x7d8b8,positions[1])]:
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
                result = reported[args[1]]
            elif name=='DEFMDICHILDPROC':
                result = 0x4567
            calls.append((name,*args))
            m.ret(result,count)
        m.hook(name,capture)

    for name,count in [('GETCLIENTRECT',2),('GETKEYSTATE',1),('GETSCROLLPOS',2),
                       ('SETSCROLLPOS',4),('INVALIDATERECT',3),('DEFMDICHILDPROC',4)]:
        hook(name,count)
    m.run(sym['PRINTWNDPROC'],{0x100:0x4e65,0x114:0x515f,0x115:0x50e0}[message])
    assert m.r(SP)==stack and m.r(R[0])==(0x4567 if message==0x100 else 0)
    return (m.word(0x7d8b4),m.word(0x7d8b8)),calls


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
            positions = (0,position) if axis else (position,0)
            reports = (0,reported) if axis else (reported,0)
            targets = (0,expected) if axis else (expected,0)
            actual = scroll_trace(0x114+axis,request,positions,thumb|0xabcd0000,control,reports)
            assert actual==(targets,calls),(axis,position,request,thumb,control,actual,targets,calls)
            cases += 1
    print(cases,'PRINTWNDPROC scroll dispatches matched')


def verify_keyboard():
    keys=(0x21,0x22,0x23,0x24,0x25,0x26,0x27,0x28,0x41)
    cases=list(product(keys,((0,0),(7,7),(63,15)),(False,True),(False,True)))
    for key,(x,y),control,matching in cases:
        horizontal = {0x23:63,0x24:0,0x25:max(0,x-1),0x27:min(63,x+1)}
        vertical = {0x21:max(0,y-4),0x22:min(15,y+4),0x23:15 if control else y,
                    0x24:0 if control else y,0x26:max(0,y-1),0x28:min(15,y+1)}
        positions = (horizontal.get(key,x),vertical.get(key,y))
        # Compare both scrollbars even if only one axis changed.
        reported = positions if matching else (positions[0]+1,positions[1]+1)
        calls = [('GETCLIENTRECT',42,'RECT')]
        for axis,position in enumerate(positions):
            if axis and key in (0x23,0x24):
                calls.append(('GETKEYSTATE',0x11))
            calls.append(('GETSCROLLPOS',42,axis))
            if not matching:
                calls.extend([('SETSCROLLPOS',42,axis,position,1),('INVALIDATERECT',42,0,1)])
        calls.append(('DEFMDICHILDPROC',42,0x100,key,0x9abc0055))
        actual = scroll_trace(0x100,key,(x,y),0x9abc0055,control,reported)
        assert actual==(positions,calls),(key,x,y,control,matching,actual,positions,calls)
    print(len(cases),'PRINTWNDPROC keyboard dispatches matched')


def resize_trace(width, character_width, rows, visible_rows, top):
    m = Machine()
    stack = 0xefe00
    m.w(SP, stack)
    size = 317<<16 | width
    m.m.mem_write(stack+8, pack('<IIII', size, 1, 5, 42))
    for address,value in [(0x7d8a4,rows), (0x7d8ac,17), (0x7d8b0,visible_rows), (0x7d8b4,7), (0x7d8b8,top)]:
        m.put(address,value)
    m.m.mem_write(0x7d8c6,pack('<h',character_width))
    calls = []

    def hook(name,count,r=1):
        def capture():
            args = [m.word(m.r(SP)+4*j) for j in range(count,0,-1)]
            if name in ('SETSCROLLRANGE','SETSCROLLPOS'):
                args[-2] = signed_word(args[-2])
            calls.append((name,*args))
            m.ret(r,count)
        m.hook(name,capture)

    hook('SETSCROLLRANGE',5)
    hook('SETSCROLLPOS',4)
    hook('INVALIDATERECT',3)
    hook('DEFMDICHILDPROC',4,0x12345678)
    m.run(sym['PRINTWNDPROC'],0x4e65)
    assert m.r(SP)==stack and m.r(R[0])==0x12345678
    assert m.word(0x7d8b4)==7 and m.word(0x7d8b0)==visible_rows
    return (signed_word(m.word(0x7d8ac)),m.word(0x7d8b8),calls)


def verify_resize():
    states=((0,3,0),(4,7,2),(4,4,0),(4,4,1),(24,9,0),(24,9,15),(24,9,18),(70000,3,70001))
    cases=list(product((0,9,10,153,512,65535),(5,8,17),states))
    for width,char_width,(rows,visible_rows,top) in cases:
        last = max(0,rows-visible_rows)
        # WM_SIZE sets the horizontal range using the previously stored row capacity.
        calls = [('SETSCROLLRANGE',42,0,0,signed_word(last),1)]
        if visible_rows<=rows and top>last:
            calls.extend([('SETSCROLLPOS',42,1,signed_word(last),1),('INVALIDATERECT',42,0,1)])
        calls.append(('DEFMDICHILDPROC',42,5,1,317<<16 | width))
        expected = (trunc((width-10)/char_width),min(top,last),calls)
        actual = resize_trace(width,char_width,rows,visible_rows,top)
        assert actual==expected,(width,char_width,rows,visible_rows,top,actual,expected)
    print(len(cases),'PRINTWNDPROC resize dispatches matched')


def create_trace(first_font, selected_font, size, columns, rows, child_ids):
    m = Machine()
    stack = 0xefe00
    m.w(SP, stack)
    m.m.mem_write(stack+8, pack('<IIII', 0x9800, 0, 1, 42))
    for address,value in [(0x7d832,91), (0x7d8a0,columns), (0x7d8a4,rows), (0x7d8b8,15), (0x7d8b4,7)]:
        m.put(address,value)
    calls = []
    fonts = iter((first_font,selected_font))
    children = iter(child_ids)

    def hook(name,count,r=1):
        def capture():
            args = [m.word(m.r(SP)+4*j) for j in range(count,0,-1)]
            result = r
            if name=='GETTEXTMETRICS':
                height,leading,width = next(fonts)
                m.m.mem_write(args[1],pack('<hhhhhh',height,0,0,0,leading,width))
                args[1] = 'METRICS'
            elif name=='GETCLIENTRECT':
                m.m.mem_write(args[1],pack('<hhhh',0,0,*size))
                args[1] = 'RECT'
            elif name=='CREATEWINDOW':
                args[:2] = map(m.string,args[:2])
                result = next(children)
            calls.append((name,*args))
            m.ret(result,count)
        m.hook(name,capture)

    for name,count,result in [('GETDC',1,7),('GETTEXTMETRICS',2,1),('CREATEWINDOW',11,0),
                              ('GETSTOCKOBJECT',1,21),('SELECTOBJECT',2,19),('RELEASEDC',2,1),
                              ('GETCLIENTRECT',2,1),('SETSCROLLRANGE',5,1)]:
        hook(name,count,result)
    m.run(sym['PRINTWNDPROC'],0x4d9b)
    assert m.r(SP)==stack and m.r(R[0])==0
    assert m.word(0x7d8b8)==m.word(0x7d8b4)==0
    return (m.word(0x7d8ac),m.word(0x7d8b0),m.word(0x7d8e2)&0xffff,m.word(0x7d8e0)&0xffff,calls)


def verify_create():
    cases=list(product(((12,3,7),(13,4,8)),((9,2,6),(12,4,8)),
                       ((0,0),(137,113),(640,480)),((0,0),(6,2),(80,24)),((0x12340031,0xabcd0032),(0,0))))
    for initial,selected,(width,height),(columns,rows),children in cases:
        toolbar = initial[0]+initial[1]
        button_height,button_width = trunc(1.5*toolbar),10*initial[2]
        visible_columns = trunc((width-10)/selected[2])
        visible_rows = trunc((height-10-1.5*toolbar)/(selected[0]+selected[1]))
        calls = [
            ('GETDC',42), ('GETTEXTMETRICS',7,'METRICS'),
            ('CREATEWINDOW','Button','Close',0x50000001,0,0,button_width,button_height,42,1,91,0),
            ('CREATEWINDOW','Button','&Print',0x50000000,button_width,0,button_width,button_height,42,1501,91,0),
            ('GETSTOCKOBJECT',10), ('SELECTOBJECT',7,21), ('GETTEXTMETRICS',7,'METRICS'),
            ('RELEASEDC',42,7), ('GETCLIENTRECT',42,'RECT'),
            ('SETSCROLLRANGE',42,0,0,max(0,columns-visible_columns),0),
            ('SETSCROLLRANGE',42,1,0,max(0,rows-visible_rows),0),
        ]
        expected = (visible_columns&0xffffffff,visible_rows&0xffffffff,
                    children[0]&0xffff,children[1]&0xffff,calls)
        actual = create_trace(initial,selected,(width,height),columns,rows,children)
        assert actual==expected,(initial,selected,width,height,columns,rows,children,actual,expected)
    print(len(cases),'PRINTWNDPROC creation dispatches matched')


def action_trace(message, request, rows, buffer, dialog):
    m = Machine()
    stack = 0xefe00
    payload = 0x9abc0055
    m.w(SP,stack)
    m.m.mem_write(stack+8,pack('<IIII',payload,0xdead0000|request,message,42))
    for address,value in [(0x7d8a4,rows), (0x7d8a8,buffer), (0x7d820,dialog), (0x7d834,93|(91<<16)), (0x7d8aa,0x55440000)]:
        m.put(address,value)
    calls = []

    def hook(name,count,r=1):
        def capture():
            args = [m.word(m.r(SP)+4*j) for j in range(count,0,-1)]
            calls.append((name,*args))
            m.ret(r,count)
        m.hook(name,capture)

    def print_job():
        calls.append(('PrintPrint_',*(m.r(reg) for reg in R[:3])))
        m.ret()

    for name,count,result in [('_COVER_SENDMESSAGE',4,1),('ENABLEWINDOW',2,1),('GLOBALLOCK',1,16<<16|0x8000),
                              ('GLOBALFREE',1,0),('DEFMDICHILDPROC',4,0x1234)]:
        hook(name,count,result)
    m.hook('PrintPrint_',print_job)
    m.run(sym['PRINTWNDPROC'],{0x111:0x4eb0,2:0x5382}.get(message,0x4e65))
    assert m.r(SP)==stack
    assert m.word(0x7d8aa)==(0x55440000|int(message==2))
    return (m.r(R[0]),m.word(0x7d8a4),calls)


def verify_actions():
    actions=((0x111,0),(0x111,1),(0x111,2),(0x111,1501),(0x111,1502),
             (0x102,ord('P')),(0x102,ord('p')),(0x102,ord('Q')),(0x10,0),(0x100,13),(2,0))
    cases=list(product(actions,(0,24,65536),((0,0),(31,71))))
    for (message,request),rows,(buffer,dialog) in cases:
        calls = []
        if message==0x111:
            if request==1:
                calls.append(('_COVER_SENDMESSAGE',42,0x10,0,0))
            elif request==1501:
                calls.append(('PrintPrint_',42,buffer,rows))
            expected = (0,rows,calls)
        elif message==2:
            expected = (0,rows,calls)
        else:
            if message==0x10:
                calls.extend([('ENABLEWINDOW',91,1),('ENABLEWINDOW',dialog,1),
                              ('GLOBALLOCK',buffer),('GLOBALFREE',buffer),
                              ('_COVER_SENDMESSAGE',93,0x223,42,0)])
            elif message==0x100:
                calls.append(('_COVER_SENDMESSAGE',42,0x10,0,0))
            elif request in (ord('P'),ord('p')):
                calls.append(('_COVER_SENDMESSAGE',42,0x111,1501,0))
            calls.append(('DEFMDICHILDPROC',42,message,request,0x9abc0055))
            expected = (0x1234,0 if message==0x10 else rows,calls)
        actual = action_trace(message,request,rows,buffer,dialog)
        assert actual==expected,(message,request,rows,buffer,dialog,actual,expected)
    print(len(cases),'PRINTWNDPROC command, character, close and destroy dispatches matched')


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
    verify_keyboard()
    verify_resize()
    verify_create()
    verify_actions()
