"""Sample Win386 number and byte-string formatting without host I/O."""
from win386 import Machine,SP,END,R,sym,pack
from pathlib import Path
import json,sys
from struct import unpack
m=Machine()
src=0x90200
m.m.mem_write(src,b'Alpha \xe0\xff\0')
examples=[]
def case(fmt,*values):
    m.m.mem_write(0x90000,fmt.encode('ascii')+b'\0')
    m.m.mem_write(0x91000,b'~'*256)
    m.w(SP,0xe0000)
    args=(END,0x91000,0x90000,*values)
    m.m.mem_write(0xe0000,pack('<'+'I'*len(args),*(i&0xffffffff for i in args)))
    m.run(sym['sprintf_'])
    n=m.r(R[0])
    assert n<255 and m.r(SP)==0xe0004
    buf=bytes(m.m.mem_read(0x91000,256))
    assert buf[n:]==b'\0'+b'~'*(255-n)
    examples.append([fmt,values,buf[:n].hex()])
for x in [0,1,7,16,32768,65535,0x7fffffff,0x80000000,0xfffc1234,-1]:
    for spec in ['d','i','+d',' d','08ld','+012.6d','-10d','.0d','hd','u','lu','hu','08u','+u',
                 'o','#o','#.0o','#.6o','x','X','#08x','#.0x','-#12X','hX','p','c','5c','-4c']:
        case('['+'%'+spec+']',x)
    case('A=%.5d, B=%#x / %%',x,x)
for w in [-14,0,3,14]:
    for prec in [-1,0,3,12]:
        case('%*.*s',w,prec,src)
        case('%*.*d',w,prec,-42)
for spec in ['s','-10s','12.3s','08s','.0s','10%']:
    case('%'+spec,src)
for width in ['12','012','-012','1']:
    for precision in ['','.0','.3','.11']:
        for spec in 'csp':
            case('%'+width+precision+spec,src)
for size in ['','h','l']:
    for count in [0,1,7,63]:
        m.m.mem_write(0x90301,b'~'*6)
        case('x'*count+'%'+size+'n:%d',0x90301,42)
        examples[-1].append(bytes(m.m.mem_read(0x90301,6)).hex())
# The Win386 startup routine installs the E/F/G dispatch before formatted I/O.
m=Machine()
m.run(sym['__setEFGfmt_'])
def words(v):
    return unpack('<II',pack('<d',v))
for v in [0.,-0.,.5,1.5,2.5,3.5,1.125,-1.125,1.005,1.015,2.675,.125,.99,.012345,
          .123456789,.000123456,1e-5,-1e-5,9.9999e-5,9.9999,999.99,1000.,1234.,
          -1.23,1.2345678901234567,1234567.89,1e-12,1e20,1e-100,1e100]:
    for spec in ['f','.0f','+.2f',' 012.3f','-#10.0f','e','E','#.0e','+012.3E','.15e',
                 'g','G','#.3g','.0g','+010.3g',' .9G','lg','lf']:
        case('%'+spec,*words(v))
    case('[%*.*g] %d',-12,4,*words(v),42)
    case('%.1f, %e',*words(v),*words(-v))
# Sweep decimal boundaries independently of the hand-picked cases.
from random import Random
rng=Random(73)
for i in range(512):
    v=rng.uniform(-1,1)*10.**rng.randrange(-40,41)
    case('%+014.'+str(i%13)+'f/%#.6g/%.9E',*words(v),*words(v),*words(v))
for high in (0x7ff00000,0xfff00000,0x7ff80000,0xfff80000):
    for fmt in ['%f','%+.2f','%+010e','%E','%g','%G','%#.0g','%-10.4f','% 8G']:
        case(fmt,0,high)
path=Path('tests/watcom_sprintf.json')
data=(json.dumps(examples)+'\n').encode()
if '--write' in sys.argv:path.write_bytes(data)
assert path.read_bytes()==data
print(len(examples),'Watcom sprintf calls')
