"""Sample the two oxidation models using the original procedure and compare the full time histories."""
from struct import unpack
import json
from pathlib import Path
from verify import check

def run():
    values=[]
    for orientation in (100,111):
        for gas in ('Dry','Wet'):
            group=(3 if orientation==100 else 6)+(1 if gas=='Dry' else 2)
            for temperature in (900,1000,1100):
                for mode,model in enumerate(('Deal-Grove oxidation model','Power-law oxidation'),1):
                    recipe=(f'GRID DXSI=.01 XMAX=3;SUBSTR ELEM=B CONC=1e15 ORNT={orientation};'
                            f'XMODEL MODE="{gas} oxidation" MODEL="{model}";'
                            f'OXIDIZE MODE="{gas} oxidation" TEMP={temperature} TIME=10')
                    def capture(uc,times):
                        def f(addr):return unpack('<f',uc.mem_read(addr,4))[0]
                        assert unpack('<I',uc.mem_read(0x6d624+4*group,4))[0]==mode
                        ratio=f(0x68a74)
                        values.append(dict(orientation=orientation,gas=gas,T_C=temperature,mode=mode,
                            DG=[f(0x6db54+44*group+4*i) for i in range(11)],
                            power=[f(0x6dccc+52*group+4*i) for i in range(13)],
                            ratio=ratio,nm=f(0x74978)*1000/ratio,
                            steps=[[(t+dt),x*1000/ratio] for t,dt,x in times]))
                    check(recipe,capture)
    assert len(values)==24
    print(len(values),'runs',sum(len(r['steps']) for r in values),'triples verified')
    Path('src/oxidationRef.json').write_bytes((json.dumps(values,separators=(',',':'))+'\n').encode())

if __name__=='__main__':run()
