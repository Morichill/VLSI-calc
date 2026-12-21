"""Generate independent small exchange fixtures. Run from repository root."""
from pathlib import Path
import csv,json,sys
from xml.etree import ElementTree as ET
import klayout.db as db
import numpy as np
import h5py, meshio, nbformat
from scipy.io import netcdf_file
from PySpice.Spice.Netlist import Circuit
import skrf as rf

folder=Path('examples/exchange')
folder.mkdir(exist_ok=True,parents=True)
def write(name,text):
    (folder/name).write_bytes(text.encode())
layout=db.Layout()
layout.dbu=.001
cell=layout.create_cell('TOP')
for box in [(0,0,2000,1000),(3000,500,4500,2500)]:
    cell.shapes(layout.layer(1,0)).insert(db.Box(*box))
for ext in ['gds','oas','cif','dxf']:
    options=db.SaveLayoutOptions()
    options.set_format_from_filename('top.'+ext)
    if ext=='oas':
        options.oasis_compression_level=0
        options.oasis_write_cblocks=False
        options.oasis_write_std_properties=False
    layout.write(str(folder/('top.'+ext)),options)
svg=ET.Element('svg',xmlns='http://www.w3.org/2000/svg',width='0.01mm',height='0.006mm',viewBox='0 0 10 6')
for x,y,w,h in [(0,0,2,1),(3,.5,1.5,2)]:
    ET.SubElement(svg,'rect',x=str(x),y=str(6-y-h),width=str(w),height=str(h))
write('top.svg',ET.tostring(svg,encoding='unicode'))
xyz=np.array([[0,0,0],[2,0,0],[0,2,0],[0,0,1]],dtype='float64')
mesh=meshio.Mesh(xyz,[('triangle',np.array([[0,1,2],[0,3,1]],dtype='int32'))])
for ext,opt in [('stl',dict(binary=False)),('obj',{}),('vtu',dict(binary=False)),('xdmf',dict(data_format='XML')),('msh',dict(file_format='gmsh22',binary=False))]:
    mesh.write(folder/('surface.'+ext),**opt)
a=np.column_stack([np.arange(16)/10,np.arange(16)**2+300]).astype('<f8')
with h5py.File(folder/'profile.h5','w') as f:
    d=f.create_dataset('x_um_T_K',data=a,track_times=False)
    print('HDF5 offset',d.id.get_offset())
with netcdf_file(folder/'profile.nc','w') as f:
    f.createDimension('node',16)
    f.createDimension('column',2)
    f.createVariable('x_um_T_K','d',('node','column'))[:]=a
np.save(folder/'profile.npy',a)
for ext,sep in [('csv',','),('tsv','\t')]:
    np.savetxt(folder/('profile.'+ext),a,delimiter=sep,header='x_um'+sep+'T_K',comments='')
route={'name':'Sample','source':'GRID DXSI=.01 XMAX=3\nSUBSTR ELEM=B CONC=1e15\nPLOT','files':{}}
write('route.vlsi',json.dumps(dict(format='VLSI-Studio',version=1,name='Example',active=0,routes=[route])))
c=Circuit('VLSI')
c.R(1,1,0,1000)
c.C(1,1,0,1e-9)
write('passive.cir',str(c)+'.end\n')
network=rf.Network(frequency=rf.Frequency(1,3,3,'ghz'),s=np.array([.1+.2j,.2+.3j,.3+.1j]),z0=50)
network.write_touchstone('reflection',dir=folder,form='ri',write_noise=False)
with (folder/'resonance_rf.csv').open('w',newline='') as f:
    w=csv.writer(f,delimiter=';',lineterminator='\n')
    w.writerow(['frequency_Hz','S21_power'])
    for i in range(-50,51):w.writerow([10000000000+i*200000,.5/(1+(i/15)**2)])
nb=nbformat.v4.new_notebook(cells=[nbformat.v4.new_markdown_cell('# VLSI Studio\n\nThermal profile in K')])
nb.cells[0].id='report'
nbformat.write(nb,folder/'report.ipynb')
