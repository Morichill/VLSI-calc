"""Compare intermediate EPIDGL arrays and capture the original phosphorus profile in the Si part of the mesh. See EPIDGL.md."""
from verify import check
from struct import unpack
from pathlib import Path
import json
rows=[]
def capture(uc,count):
    def read(a,fmt='f'):return unpack('<'+fmt,uc.mem_read(a,4))[0]
    n,no=read(0x749a4,'I'),read(0x749a0,'I')
    si=read(0x74978)
    dx=(read(0x74994)-si)/(n-no-.5)
    assert count>0 and read(0x749b0,'I')==2
    profile=[[i*dx,read(0x6f820+1600+4*(no+i))] for i in range(n-no)]
    rows.append(dict(time=time,calls=count,profile=profile))
    print('EPIDGL',count,profile[0],profile[20])
for time in (1,2,3):
    check('GRID DXSI=.01 XMAX=3;SUBSTR ELEM=B CONC=1e15;'
          f'EPITAXY ELEM=P TEMP=1050 TIME={time} GROWTHR=.2 DOTPRES=1e-6;PLOT',epitaxy=capture)
assert [r['calls'] for r in rows]==[169,251,287]
Path('src/epiRef.json').write_bytes((json.dumps(rows,separators=(',',':'))+'\n').encode())
