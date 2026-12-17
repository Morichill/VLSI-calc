from science import studio
from itertools import combinations
from collections import Counter
from pathlib import Path
from math import isclose

with studio() as p:
    p.click('#profiles')
    p.click('#mesh3')
    p.fill('#block_oxide','200')
    p.fill('#block_amplitude','150')
    p.press('#block_amplitude','Tab')
    assert p.locator('#blockView polygon').count()>12*17
    for prism in (True,False):
        mesh=p.evaluate("""prisms=>structuredMesh({width:3,length:1,oxide:.2,depth:3,nx:8,ny:2,nz:3,amplitude:.15,prisms,refine:true})""",prism)
        assert mesh['invalid']==0 and 0<mesh['minAngle']<=60 and len(mesh['xs'])>9
        faces=Counter()
        volume=0
        nodes=mesh['nodes']
        for el in mesh['elements']:
            ids=el['id']
            if el['type']==2:continue
            for f in (combinations(ids,3) if el['type']==4 else (ids[:3],ids[3:])):
                faces[el['tag'],tuple(sorted(f))]+=1
            # Independent integration over tetrahedra, including each vertical prism.
            parts=[(0,1,2,3)] if len(ids)==4 else [(0,1,2,3),(1,4,2,3),(2,4,5,3)]
            for indices in parts:
                a,*rest=[nodes[ids[i]-1] for i in indices]
                u,v,w=([x-y for x,y in zip(b,a)] for b in rest)
                det=sum(u[i]*(v[(i+1)%3]*w[(i+2)%3]-v[(i+2)%3]*w[(i+1)%3]) for i in range(3))
                assert det>0
                volume+=det/6
        assert isclose(volume,3*3.2)
        counts=Counter()
        for el in mesh['elements']:
            if el['type']!=2:continue
            counts[el['tag']]+=1
            f=tuple(sorted(el['id']))
            for tag in (1,2):
                assert faces[tag,f]==int(el['tag'] in (100+tag,103))
        assert counts=={tag:4*(len(mesh['xs'])-1) for tag in (101,102,103)}
    with p.expect_download() as dl:p.click('#writeMSH')
    path=Path('.analysis/test.msh')
    path.parent.mkdir(exist_ok=True)
    dl.value.save_as(path)
    data=path.read_text()
    assert '2.2 0 8' in data and '2 103 "SiO2-Si"' in data and data.rstrip().endswith('$EndElements')
    p.fill('#block_amplitude','200')
    p.press('#block_amplitude','Tab')
    assert p.is_disabled('#writeMSH')
print('Mesh 0251–0260 passed')

