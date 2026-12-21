"""Open outputs with independent readers. Optional arg 2 points to RFEStudio."""
import sys,json,subprocess
from pathlib import Path
import numpy as np
import klayout.db as db
import h5py, meshio, nbformat
from scipy.io import netcdf_file
from PySpice.Spice.Parser import SpiceParser
import skrf as rf
from xml.etree import ElementTree as ET
p=Path(sys.argv[1])
for ext in ('gds','oas','cif','dxf'):
    l=db.Layout()
    l.read(str(p/('top.'+ext)))
    print(ext,l.dbu,l.top_cell().dbbox(),l.layer_infos())
    reg=db.Region(l.top_cell().begin_shapes_rec(l.find_layer(1,0)))
    assert abs(reg.area()*l.dbu**2-5)<1e-8
svg=ET.parse(p/'top.svg')
assert len(svg.getroot())==2
for ext in ('stl','obj','vtu','xdmf','msh'):
    obj=meshio.read(p/('surface.'+ext))
    triangles=obj.points[obj.cells_dict['triangle']]
    assert np.allclose(triangles,[[[0,0,0],[2,0,0],[0,2,0]],[[0,0,0],[0,0,1],[2,0,0]]])
    print(ext,'triangles OK')
a=np.load(p/'profile.npy',allow_pickle=False)
assert np.allclose(a,np.column_stack([np.arange(16)/10,np.arange(16)**2+300]))
with h5py.File(p/'profile.h5') as f:assert np.array_equal(a,f['x_um_T_K'][:])
with netcdf_file(p/'profile.nc',mmap=False) as f:assert np.array_equal(a,f.variables['x_um_T_K'][:])
for ext,sep in [('csv',','),('tsv','\t')]:
    assert np.array_equal(a,np.loadtxt(p/('profile.'+ext),delimiter=sep,skiprows=1))
assert json.loads((p/'route.vlsi').read_text())['routes'][0]['source'].endswith('PLOT')
net=SpiceParser(path=str(p/'passive.cir')).build_circuit()
assert set(net.element_names)=={'R1','C1'}
s=rf.Network(str(p/'reflection.s1p'))
assert np.allclose(s.s[:,0,0],[.1+.2j,.2+.3j,.3+.1j])
nbformat.validate(nbformat.read(p/'report.ipynb',as_version=4))
subprocess.run([sys.executable,str(Path(sys.argv[2])/'app/resonance_width.py'),str(p/'resonance_rf.csv'),'--axis','frequency_Hz','--power','S21_power','--baseline','0'],check=True)
print('Independent exchange checks passed')
