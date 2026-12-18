"""Trace the search interval of each RESDEP junction inside the original SESTRT."""
from pathlib import Path
from struct import unpack_from, pack
from itertools import product
import subprocess
import json
import tempfile
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ESP, UC_X86_REG_EBP, UC_X86_REG_EIP, UC_X86_REG_FPCW, UC_X86_REG_FPTAG
from lift import sym, data

JS = """
const simulate=require('./src/engine');
const r=simulate(process.argv[1].replaceAll(';','\\n'),{},()=>{},require('./src/kernel')).plots.at(-1).electric;
console.log(JSON.stringify([r.junctionTrace,r.junctions]));
"""


def original(state):
    uc = Uc(UC_ARCH_X86, UC_MODE_32)
    uc.mem_map(0, 1 << 20)
    uc.mem_write(0, data)
    uc.mem_write(0x67000, state)
    for name in ('RT@Move', 'SetSensiInfo_', 'SENOUT', 'EndAbortDialog_', 'StartErrDialog_'):
        uc.mem_write(sym[name], b'\xc3')
    uc.mem_write(0xefffc, pack('<I', 0xffff0))
    uc.reg_write(UC_X86_REG_ESP, 0xefffc)
    uc.reg_write(UC_X86_REG_FPCW, 0x37f)
    uc.reg_write(UC_X86_REG_FPTAG, 0xffff)
    trace = []

    def sample(em, addr, size, unused):
        sp = em.reg_read(UC_X86_REG_ESP)
        trace.append(pack('<i', em.reg_read(UC_X86_REG_EBP)) + em.mem_read(0x749a0, 4) +
                     b''.join(em.mem_read(sp + offset, 4) for offset in (0x114, 0xa4, 0xf4, 0x98, 0x16c)))

    uc.hook_add(UC_HOOK_CODE, sample, begin=0x42e84, end=0x42e84)
    uc.emu_start(sym['SESTRT'], 0xffff0, timeout=15000000)
    assert uc.reg_read(UC_X86_REG_EIP) == 0xffff0
    count = unpack_from('<I', uc.mem_read(0x75418, 4))[0]
    return trace, uc.mem_read(0x75680, 4*count)


def verify(folder):
    steps = junctions = 0
    widths = set()
    for dx, dopant in product(('.002', '.005', '.01', '.02', '.03'), ('B', 'P')):
        other = 'P' if dopant == 'B' else 'B'
        recipe = (f'GRID DXSI={dx} XMAX=2;SUBSTR ELEM={dopant} CONC=1e15;'
                  f'IMPLANT ELEM={other} ENERGY=100 DOSE=1e14;OXIDIZE TEMP=1000 TIME=10;PLOT')
        calls = subprocess.check_output(['node', 'tests/capture.js', folder, recipe], text=True)
        index = max(j for j, row in enumerate(calls.splitlines()) if json.loads(row)['name']=='SESTRT')
        trace, depths = original((folder / f'{index}.in').read_bytes())
        actual, results = json.loads(subprocess.check_output(['node', '-e', JS, recipe]))
        assert len(trace) == len(actual) > 0
        assert depths == pack('<' + 'f'*len(results), *results)
        for ref, row in zip(trace, actual):
            assert ref == pack('<iifffff', *(row[k] for k in ('node','no','dx','lo','hi','fraction','tolerance')))
            assert row['fraction'] == (row['lo'] + row['hi'])/2
            widths.add(row['tolerance'])
        junctions += len(results)
        steps += len(trace)
    assert len(widths) > 1
    print('RESDEP', junctions, 'junctions,', steps, 'iteration records matched', sorted(widths))


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        verify(Path(folder))
