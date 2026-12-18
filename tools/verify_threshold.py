"""Exercise Win386 UTH directly on a pre-SESTRT snapshot, independent of RESDEP.

Run from repository root with the original ICECREM files and verify.py dependencies.
The perturbation of NSS is made only in a copy of the input state. Compare the
single-precision return value and three complete 400-REAL buffers.
"""
from itertools import product
import json
import math
from pathlib import Path
from struct import pack, pack_into, unpack_from
import subprocess
import tempfile

from unicorn import Uc, UC_ARCH_X86, UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_FPCW, UC_X86_REG_FPTAG
from lift import data, sym

BUFFERS = (0x770e0, 0x77720, 0x783a0)
JS = """
const fs=require('node:fs'), k=require('./src/kernel')();
new Uint8Array(k.I.buffer).set(fs.readFileSync(process.argv[1]),0x67000);
const v=k.invoke('UTH',[]);
const addresses=JSON.parse(process.argv[2]);
const result=Buffer.alloc(4);
result.writeFloatLE(v);
process.stdout.write(Buffer.concat([result,...addresses.map(a=>Buffer.from(k.I.buffer,a,1600))]));
"""


def original(state):
    uc = Uc(UC_ARCH_X86, UC_MODE_32)
    uc.mem_map(0, 1 << 20)
    uc.mem_write(0, data)
    uc.mem_write(0x67000, bytes(state))
    # Watcom returns the threshold in ST(0). Store it with FSTP m32real.
    uc.mem_write(0xefffc, pack('<I', 0xfffea))
    uc.mem_write(0xfffea, bytes([0xd9, 0x1d]) + pack('<I', 0x90010))
    uc.reg_write(UC_X86_REG_ESP, 0xefffc)
    uc.reg_write(UC_X86_REG_FPCW, 0x37f)
    uc.reg_write(UC_X86_REG_FPTAG, 0xffff)
    uc.emu_start(sym['UTH'], 0xffff0, timeout=5000000)
    assert uc.reg_read(UC_X86_REG_EIP) == 0xffff0
    return uc.mem_read(0x90010, 4) + b''.join(uc.mem_read(a, 1600) for a in BUFFERS)


def verify(folder):
    cases = {}
    for dopant, oxide in product(('B', 'P', 'As'), (0.01, 0.05, 0.15)):
        recipe = f'GRID DXSI=.01 XMAX=2;SUBSTR ELEM={dopant} CONC=1e16;DEPOSIT OXTHI={oxide}'
        calls = subprocess.check_output(['node', 'tests/capture.js', folder, recipe], text=True)
        index, = [j for j, row in enumerate(calls.splitlines()) if json.loads(row)['name'] == 'SESTRT']
        state = bytearray((folder / f'{index}.in').read_bytes())
        for nss in (0, -1e10, 1e10, 1e11):
            pack_into('<f', state, 0x6db78 - 0x67000, nss)
            snapshot = folder / 'uth.in'
            snapshot.write_bytes(state)
            actual = subprocess.check_output(['node', '-e', JS, snapshot, json.dumps(BUFFERS)])
            ref = original(state)
            case = dopant, oxide, nss
            assert len(actual) == len(ref) == 4804
            if ref != actual:
                offset = next(i for i in range(0, len(ref), 4) if ref[i:i+4] != actual[i:i+4])
                slot, pos = divmod(offset - 4, 1600)
                address = 'ST(0)' if not offset else hex(BUFFERS[slot] + pos)
                raise AssertionError((case, address, ref[offset:offset+4].hex(), actual[offset:offset+4].hex()))
            value = unpack_from('<f', ref)[0]
            assert math.isfinite(value) and value != 0, case
            cases[case] = value
    for oxide in (0.01, 0.05, 0.15):
        assert cases['B', oxide, 0] == -cases['P', oxide, 0] == -cases['As', oxide, 0]
        assert cases['B', oxide, -1e10] > cases['B', oxide, 0] > cases['B', oxide, 1e10]
    print('UTH', len(cases), 'thresholds and', 1200 * len(cases), 'buffer words matched')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        verify(Path(tmp))
