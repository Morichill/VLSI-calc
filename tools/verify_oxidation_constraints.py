"""Replay ICECREM 4.3's ReadProcessFile_, INPOXI and OXIDI on controlled grids."""
import base64
import json
import math
from pathlib import Path
from struct import pack, unpack
import subprocess
import sys

from verify_experimental_profiles import digest, recorded_words
from verify_fortran import watcom
from win386 import END, PC, R, SP, parse, sym


FIXTURE = Path('tests/oxidation_constraints.json')
KIT = ['node', 'tests/oxidation_constraints.cjs']
INPUT_ERRORS = {
    '* The intrinsic concentration NI': 'NI',
    '* Only two of the three': 'TIME / OXTHI / PRES|oxidationPair',
    '* The process time': 'TIME',
    '* The oxidant gas partial pressure': 'PRES',
    '* The value given to the oxidant gas': 'PRES',
    '* The specified oxide thickness': 'OXTHI',
    '* The oxide thickness OXTHI must not be smaller': 'OXTHI',
    '* An HCl partial pressure': 'HCL',
    '* The concentration CONC1': 'CONC1',
    '* No element given for the concentration CONC1': 'ELEM1 / CONC1',
}
SOLVER_ERRORS = {
    0x4f039: ('* No oxide growth', 'oxideNoGrowth'),
    0x4f629: ('* No oxide growth', 'oxideNoGrowth'),
    0x510fd: ('* The silicon has been transformed completely', 'siliconConsumed'),
    0x51f12: ('* Temperatures above 1400oC', 'oxidationTemperature'),
}


def message(m):
    rows = m.word(0x76db0)
    assert 0 < rows <= 10
    return ' '.join(m.string(0x76dc0 + 80*i, 80).strip() for i in range(rows))


def input_command(m, params):
    # Project the original packed key numbers into OXIDIZE COMMON slots.
    # 3 is the status for an explicitly supplied value without [S].
    for start, end in ((0x670c4, 0x670f0), (0x6982c, 0x69914), (0x69a70, 0x69b00)):
        m.m.mem_write(start, bytes(end-start))
    for key, value, sensitivity in params:
        assert not sensitivity
        if key == 144:
            m.put(0x698f4, int(value))
            m.put(0x69910, 3)
            continue
        if 151 <= key <= 168:
            slot, field = divmod(key - 151, 3)
            if field == 0:
                m.put(0x698dc + 4*slot, int(value))
                m.put(0x698f8 + 4*slot, 3)
                continue
            offset = 4*slot + (28 if field == 1 else 56)
        else:
            offset = {140: 4, 141: 8, 142: 20, 143: 16, 145: 12, 146: 24, 147: 52, 148: 0}[key]
        m.put(0x6982c + offset, 3)
        m.m.mem_write(0x69a70 + offset, pack('<f', value))
    # Request a complete consistency check, with an existing mesh.
    args = [0x90000 + j*4 for j in range(8)]
    for reg, ptr in zip(R, args):
        m.w(reg, ptr)
    m.put(args[1], 1)
    m.put(args[3], 1)
    m.w(SP, 0xeffec)
    for i, address in enumerate((END, *args[4:])):
        m.put(0xeffec + 4*i, address)
    m.run(sym['INPOXI'])
    if m.word(args[6]):
        text = message(m)
        if text == '* The same element is specified for ELEM1 and ELEM2':
            assert m.word(0x698dc) == m.word(0x698e0) == 1
            return 'ELEMENT|B'
        for prefix, field in INPUT_ERRORS.items():
            if text.startswith(prefix):
                return 'VALUE|' + field
        raise AssertionError(text)


def run_solver(m, accepted):
    m.hook(0x51b36, accepted)
    for reg, addr in zip(R, (0x90000, 0x90004)):
        m.put(addr, 0)
        m.w(reg, addr)
    m.w(SP, 0xefffc)
    m.put(0xefffc, END)
    m.run(sym['OXIDI'], timeout=60000000, count=500000000)


def oxidize(m, steps):
    errors = []

    def dialog():
        # Return address follows the five-byte CALL to StartErrDialog_.
        site = m.word(m.r(SP)) - 5
        prefix, reason = SOLVER_ERRORS[site]
        assert message(m).startswith(prefix)
        errors.append(reason)
        m.ret()

    def accepted():
        steps.extend(map(m.word, (0x69a78, 0x7d79c, 0x74978)))

    m.hook('StartErrDialog_', dialog)
    run_solver(m, accepted)
    assert m.word(0x90000) == len(errors) <= 1
    return 'MODEL|OXIDI|' + errors[0] if errors else 'ok'


def check_nonfinite(case):
    """Deliberate difference. Stop native execution after 128 invalid steps."""
    m = watcom()
    m.m.mem_write(0x67000, base64.b64decode(case['initial']))
    packed = []
    _, _, errors = parse(case['command'] + '\r\n', packed)
    assert not errors and input_command(m, packed[0][1]) is None
    visits = 0

    def accepted():
        nonlocal visits
        assert math.isnan(unpack('<f', m.m.mem_read(0x74978, 4))[0])
        visits += 1
        if visits == 128:
            m.w(PC, END)

    run_solver(m, accepted)
    assert visits == 128
    print(case['id'], 'Win386: 128 NaN steps observed, Studio: stopped on the first')


def replay(case, pressures):
    name = case['id']
    image = base64.b64decode(case['initial'])
    steps, output = [], []
    for command in case['commands']:
        packed = []
        _, _, errors = parse(command + '\r\n', packed)
        if errors:
            assert name == 'pressure-unit' and 'Real value expected' in errors[0][0]
            status = 'UNIT|PRES bar'
            break
        assert len(packed) == 1 and packed[0][0] == 13
        m = watcom()
        m.m.mem_write(0x67000, image)
        status = input_command(m, packed[0][1])
        if status:
            break
        inverse = m.word(0x69834) and m.word(0x69838)
        if inverse:
            assert not m.word(0x69844)
        if name.endswith('-forward'):
            assert m.word(0x69a88) == pressures[name.removesuffix('-forward')]
        count, = unpack('<f', m.m.mem_read(0x69a70, 4))
        assert 0 <= count <= 6 and count.is_integer()
        for i in range(int(count)):
            output.extend(m.word(a + 4*i) for a in (0x698dc, 0x69a8c, 0x69aa8))
        status = oxidize(m, steps)
        if status != 'ok':
            break
        output.extend(map(m.word, (0x69a78, 0x7d69c)))
        if inverse:
            pressures[name] = m.word(0x69a88)
            output.append(pressures[name])
        output.extend(recorded_words(m, 1))
        image = bytes(m.m.mem_read(0x67000, 0x16e00))
    return dict(status=status, steps=len(steps)//3, output=len(output), digest=digest(steps+output))


def main():
    cases = subprocess.check_output(KIT + ['--capture']).splitlines()
    pressures, rows, mismatches = {}, {}, []
    for case in map(json.loads, cases):
        name = case['id']
        assert name not in rows
        expected = replay(case, pressures)
        rows[name] = expected
        if expected != case['actual']:
            mismatches.append((name, expected, case['actual']))
        print(name, expected['status'], expected['steps'])
    assert not mismatches, mismatches
    if '--write' in sys.argv:
        FIXTURE.write_bytes((json.dumps(rows, indent=2)+'\n').encode())
    else:
        assert rows == json.loads(FIXTURE.read_bytes())
    total = sum(row['steps'] for row in rows.values())
    words = sum(row['output'] for row in rows.values()) + 3*total
    print(len(rows), 'Win386 routes,', total, 'steps,', words, 'state words,',
          sum(row['status'] != 'ok' for row in rows.values()), 'matching rejections')
    invalid = subprocess.check_output(['node', 'tests/oxidation_nonfinite.cjs', '--capture'])
    assert len(invalid.splitlines()) == 2
    for case in map(json.loads, invalid.splitlines()):
        check_nonfinite(case)


if __name__ == '__main__':
    main()
