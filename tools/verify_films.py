"""Check the Win386 oxide grid, profile signs and interface factors after DEPOS and ETCH."""
from struct import unpack
from verify import check
from math import isclose

ions=('B','P','Sb','As','Ga','Al')

def snapshot(state,name,uc,n,count):
    def read(a,fmt='f'):
        return unpack('<'+fmt,uc.mem_read(a,4))[0]
    no=read(0x749a0,'i')
    ratio=read(0x68a74)
    rows=[]
    for slot in range(count):
        a=0x6f820+1600*slot
        rows.append([read(0x749ac+4*slot,'i'),read(a)*ratio,read(a+4*no),read(0x74320+4*slot)])
    state.append((name,read(0x74978)/ratio,read(0x74994),rows))

def run(recipe):
    state=[]
    check(recipe,film=lambda *args:snapshot(state,*args))
    return state

def sources(order,scale):
    return ' '.join(f'ELEM{k}={el} CONC{k}={(ions.index(el)+1)*scale}'
                    for k,el in enumerate(order,1))

def mixed_layers():
    # ELPOS must reuse slots by element ID, regardless of input order.
    for i in range(len(ions)):
        rotation=ions[i:]+ions[:i]
        for order in (rotation,rotation[::-1]):
            state=run('GRID DXSI=.005 XMAX=1;SUBSTR ELEM=B CONC=1e15;'
                      f'DEPOSIT OXTHI=.1 {sources(order,1e18)};'
                      f'DEPOSIT OXTHI=.2 {sources(order[::-1],1e17)};'
                      'ETCH OXTHI=.05;PLOT')
            assert [x[0] for x in state]==['DEPOS','DEPOS','ETCH']
            for (_,_,_,rows),scale in zip(state,(1e18,1e17,1e18)):
                assert sorted(row[0] for row in rows)==list(range(1,7))
                for ident,concentration,_,_ in rows:
                    sign=-1 if ident in (2,3,4) else 1
                    assert isclose(concentration,ident*scale*sign,rel_tol=1e-6)

if __name__=='__main__':
    for dx in (.005,.01,.02):
        for ion in ions:
            state=run(f'GRID DXSI={dx} XMAX=1;SUBSTR ELEM=B CONC=1e15;'
                  f'DEPOSIT OXTHI=.08 ELEM1={ion} CONC1=3e18;'
                  'DEPOSIT OXTHI=.16 ELEM1=P CONC1=4e17;'
                  'ETCH OXTHI=.06;ETCH OXTHI=0;ETCH SIDIS=.05;PLOT')

            assert [x[0] for x in state]==['DEPOS']*2+['ETCH']*3
            for (_,actual,_,_),expected in zip(state,(.08,.16,.06,.001/.44,.001/.44)):
                assert isclose(actual,expected,rel_tol=2e-6)
            sign=-1 if ion in ('P','Sb','As') else 1
            for index in (0,2):
                assert isclose(state[index][3][int(ion!='B')][1],sign*3e18,rel_tol=1e-6)
            p=next(q for q in state[1][3] if q[0]==2)
            assert isclose(p[1],-4e17,rel_tol=1e-6)
            assert isclose(state[3][2]-state[4][2],.05,abs_tol=1e-6)
    mixed_layers()
    print('30 routes including 12 six-element stacks, 60 DEPOS, 66 ETCH passed')
