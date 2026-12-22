"""Generate independent numerical checks, never experimental measurements.
Run from repository root with NumPy and SciPy. Node supplies parameters only.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.linalg import expm
from scipy.optimize import brentq

def optics(p, nm, continuous=False):
    # Simultaneous boundary conditions on E and H in every medium. Backward
    # amplitudes are defined on right faces to keep evanescent waves bounded.
    films=np.array([list(map(float,row.split())) for row in p['stack'].splitlines()])
    d,n,k,n2,k2,active=films.T
    f=(nm-p['lo'])/(p['hi']-p['lo'])
    index=np.r_[1,n+1j*k+f*(n2-n+1j*(k2-k)),p['ns']]
    normal=np.sqrt(index**2-np.sin(np.deg2rad(p['angle']))**2)
    wave=2*np.pi*normal/nm
    phase=np.exp(1j*wave*np.r_[0,d,0])
    size=len(index)
    j=1+int(np.argmax(active))
    depth=d[j-1]
    result=[]
    for adm in (normal,index**2/normal):
        M=np.zeros((2*size,2*size),complex)
        M[0,0]=M[1,-1]=1
        for i in range(size-1):
            a,b=adm[i:i+2]
            left,right=phase[i:i+2]
            M[2*i+2,2*i:2*i+4]=[left,1,-1,-right]
            M[2*i+3,2*i:2*i+4]=[a*left,-a,-b,b*right]
        sol=np.linalg.solve(M,np.eye(2*size)[0])
        R=abs(sol[1])**2
        T=abs(sol[-2])**2*adm[-1].real/adm[0].real
        z=np.linspace(0,depth,1+97*int(p.get('refine',1)))
        forward=sol[2*j]*np.exp(1j*wave[j]*z)
        back=sol[2*j+1]*np.exp(1j*wave[j]*(depth-z))
        flux=((forward+back)*np.conj(adm[j]*(forward-back))).real/adm[0].real
        # Integral of the piecewise-constant absorption via cumulative flux.
        edges=np.linspace(0,depth,p['cells']+1)
        bins=-np.diff(np.interp(edges,z,flux))
        collection=np.exp(-(edges[1:]+edges[:-1])/(2000*p['L']))/(1+p['S']/p['velocity'])
        eqe=bins@collection
        if continuous:
            # Integrate -P'(z) exp(-cz) by parts. Evaluate each exponential
            # from its two endpoint values to avoid growing evanescent waves.
            c=1/(1000*p['L'])
            beta=1j*wave[j]
            field=(forward,back)
            integral=0j
            for u,du in enumerate((beta,-beta)):
                for v,dv in enumerate((beta,-beta)):
                    rate=du+dv.conjugate()-c
                    first=field[u][0]*field[v][0].conjugate()
                    last=field[u][-1]*field[v][-1].conjugate()*np.exp(-c*depth)
                    term=(last-first)/rate if abs(rate*depth)>1e-5 else first*depth*sum(
                        (rate*depth)**n/f for n,f in enumerate((1,2,6,24,120)))
                    integral+=term*(1-2*v)*adm[j].conjugate()
            eqe=(flux[0]-flux[-1]*np.exp(-c*depth)-c*integral.real/adm[0].real)/(1+p['S']/p['velocity'])
        result.append([R,T,flux[0]-flux[-1],eqe])
    return dict(nm=nm,**dict(zip(['R','T','Aactive','EQE'],np.mean(result,axis=0))))

def heat(p):
    # Direct propagation of the affine heat equation with augmented matrices.
    n=16*int(p.get('refine',1))
    dx=p['length']*1e-6/n
    area=p['area']*1e-12
    C=p['cv']*1e6*dx*area
    g=p['k']*area/dx
    x=(np.arange(n)+.5)/n
    shape=lambda pos:np.exp(-.5*((x-pos)/p['width'])**2)
    w=.1+shape(p['x'])
    if p['x2']:w+=shape(p['x2'])
    w/=sum(w)
    power=w*p['R']*(p['I']/1000)**2
    D=np.diff(np.eye(n),axis=0)
    K=g*D.T@D
    for i,side in [(0,'left'),(-1,'right')]:K[i,i]+=1/(p[side]+.5/g)
    A=np.zeros((n+1,n+1))
    A[:n,:n]=np.diag(power*p['alpha'])-K
    A[:n,-1]=power
    on=expm(A*p['on']*1e-6/C)
    off=expm(-K*p['off']*1e-6/C)
    temp=np.zeros(n)
    for _ in range(p['cycles']):
        peak=(on@np.r_[temp,1])[:-1]
        temp=off@peak
    duration=p['off']-p.get('exposure',0)
    if p.get('exposure'):
        # Integral of the matrix exponential over the camera exposure.
        dt=p['exposure']*1e-6
        window=C/dt*np.linalg.solve(K,np.eye(n)-expm(-K*dt/C))
        observed=window@peak
    else:
        observed=peak
    tau=brentq(lambda f:w@expm(-K*f*duration*1e-6/C)@observed-w@observed/np.e,0,1,xtol=1e-14)*duration
    return dict(Rth=w@np.linalg.solve(K,w),peak=p['T']+max(peak),avg=w@peak,tau=tau)

def main():
    cases=json.loads(subprocess.check_output(['node','tests/physics_cases.cjs','--dump']))
    ref=[]
    errors={}
    for case in cases:
        p=case['input']
        light=case['id']<5310
        data=[optics(p,float(nm)) for nm in np.linspace(p['lo'],p['hi'],9)] if light else [heat(p)]
        ref.append(dict(id=case['id'],values=data if light else data[0]))
        for actual,expected in zip(case['values'] if light else [case['values']],data):
            for key,v in expected.items():
                diff=abs(actual[key]-v)/(1 if light else abs(v))
                errors[key]=max(errors.get(key,0),diff)
    print('Optical absolute / thermal relative maxima',errors)
    assert len(ref)==40 and all(v<1e-8 for v in errors.values())
    if '--write' in sys.argv:
        Path('tests/physics_reference.json').write_bytes((json.dumps(ref,indent=1,allow_nan=False)+'\n').encode())

    else:
        stored=json.loads(Path('tests/physics_reference.json').read_text())
        assert len(stored)==len(ref)
        for actual,expected in zip(ref,stored):
            assert actual['id']==expected['id']
            for row,base in zip(np.atleast_1d(actual['values']),np.atleast_1d(expected['values']),strict=True):
                for key,value in row.items():
                    np.testing.assert_allclose(value,base[key],rtol=1e-8,atol=1e-12)
if __name__=='__main__':main()
