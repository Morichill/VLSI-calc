"""Check the Win386 oxide grid, profile signs and interface factors after DEPOS and ETCH."""
from struct import unpack
from verify import check
from math import isclose

def snapshot(name,uc,n,count):
    def read(a,fmt='f'):
        return unpack('<'+fmt,uc.mem_read(a,4))[0]
    no=read(0x749a0,'i')
    ratio=read(0x68a74)
    rows=[]
    for slot in range(count):
        a=0x6f820+1600*slot
        rows.append([read(0x749ac+4*slot,'i'),read(a)*ratio,read(a+4*no),read(0x74320+4*slot)])
    state.append((name,read(0x74978)/ratio,read(0x74994),rows))

if __name__=='__main__':
    for dx in (.005,.01,.02):
        for ion in ('B','P','Sb','As','Ga','Al'):
            state=[]
            check(f'GRID DXSI={dx} XMAX=1;SUBSTR ELEM=B CONC=1e15;'
                  f'DEPOSIT OXTHI=.08 ELEM1={ion} CONC1=3e18;'
                  'DEPOSIT OXTHI=.16 ELEM1=P CONC1=4e17;'
                  'ETCH OXTHI=.06;ETCH OXTHI=0;ETCH SIDIS=.05;PLOT',film=snapshot)

            assert [x[0] for x in state]==['DEPOS']*2+['ETCH']*3
            for (_,actual,_,_),expected in zip(state,(.08,.16,.06,.001/.44,.001/.44)):
                assert isclose(actual,expected,rel_tol=2e-6)
            sign=-1 if ion in ('P','Sb','As') else 1
            for index in (0,2):
                assert isclose(state[index][3][int(ion!='B')][1],sign*3e18,rel_tol=1e-6)
            p=next(q for q in state[1][3] if q[0]==2)
            assert isclose(p[1],-4e17,rel_tol=1e-6)
            assert isclose(state[3][2]-state[4][2],.05,abs_tol=1e-6)
    print('18 routes, 36 DEPOS, 54 ETCH passed')
