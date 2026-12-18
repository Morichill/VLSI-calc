from science import studio
import math,json
with studio() as p:
    p.click('#chemLab')
    def snapshot():
        with p.expect_download() as dl:p.click('#cellExport')
        return json.loads(dl.value.path().read_text())
    c=snapshot()
    p.click('#cellPrim')
    b=snapshot()
    assert (c['sites'],b['sites'])==(8,2)
    assert math.isclose(c['volume_A3'],4*b['volume_A3']) and math.isclose(c['spacing_A'],5.431/math.sqrt(3))
    for r in (c,b):
        assert r['coord'][0]['count']==4 and r['coord'][1]['count']==12
        assert math.isclose(r['coord'][0]['r'],5.431*math.sqrt(3)/4)
        assert len(r['cut'])==3 and len(r['voids'])>0
    p.click('#cellFull')
    p.fill('#cellHKL','1 0 0')
    p.fill('#cellRepeat','2 1 3')
    p.press('#cellRepeat','Tab')
    q=snapshot()
    assert len(q['positions'])==48 and math.isclose(q['plane_cm2'],2e16/5.431**2)
    cif=b"""data_example
_cell_length_a 3.0(2)
_cell_length_b 4
_cell_length_c 5
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
_space_group_name_H-M_alt 'P 1'
loop_
_atom_site_label
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
Na1 0 0 0
Cl1 .5 .5 .5
"""
    def load(buf):
        p.set_input_files('#cellCIF',dict(name='cell.cif',mimeType='text/plain',buffer=buf))
    load(cif)
    p.wait_for_function("document.querySelector('#cellBasis').value.startsWith('Na ')")
    z=snapshot()
    assert math.isclose(z['volume_A3'],60) and math.isclose(z['reciprocal'][1][1],.25)
    load(cif.replace(b'P 1',b'P -1'))
    p.wait_for_selector('#cellExport:disabled')
    assert 'P1' in p.inner_text('#cellData')
print('Crystal 0401–0410 passed')
