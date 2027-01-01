"""Capture real Win386 PrintWndLine_ records and retain undecoded buffer bytes."""
import json
import subprocess
from pathlib import Path
import sys
from win386 import Machine, R, SP


FIXTURE = Path('examples/training/ice-binary-archive.json')
TEXT = ['БГУ. Кремний', 'B  1.000E+15 cm^-3', '1234567890' * 8]


def capture(lines=TEXT):
    machine = Machine()
    machine.hook('GLOBALALLOC', lambda: machine.ret(1, 2))
    machine.w(R[0], len(lines))
    machine.run(0x5470)
    machine.hook('GLOBALLOCK', lambda: machine.ret(16 << 16 | 0x8000, 1))
    machine.hook('GLOBALUNLOCK', lambda: machine.ret(1, 1))
    size = 81 * len(lines)
    machine.m.mem_write(0x8000, bytes([0xA5]) * size)
    for line in lines:
        machine.m.mem_write(0x90000, line.encode('cp1251').ljust(80) + b'!')
        machine.w(SP, 0xefffc)
        machine.w(R[0], 0x90000)
        machine.run(0x54e8)
    data = bytes(machine.m.mem_read(0x8000, size))
    return data


def compare_records(lines):
    # Keep each Win386 output buffer well clear of the emulated code.
    raw = b''.join(capture(lines[i:i+37]) for i in range(0,len(lines),37))
    js = r"""const print=require('./src/winPrint');
    const lines=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
    process.stdout.write(print.buffer(print(lines.join('\n'),120,12)));"""
    actual = subprocess.check_output(['node','-e',js], input=json.dumps(lines).encode())
    assert len(raw) == len(actual) == len(lines)*81
    for i, control in enumerate(lines):
        begin = 81*i
        end = raw.index(0, begin, begin+81)+1
        assert actual[begin:end] == raw[begin:end], (repr(control), raw[begin:end], actual[begin:end])
        assert not any(actual[end:begin+81])


def main():
    data = capture()
    assert [data[i:i+81].split(b'\0')[0].decode('cp1251') for i in range(0, len(data), 81)] == TEXT
    sample='A · Б — Ё €'
    with_punctuation=capture([sample])
    script="const print=require('./src/winPrint'); process.stdout.write(print.buffer(print(process.argv[1],60,10))); "
    rendered=subprocess.check_output(['node','-e',script,sample])
    stop=with_punctuation.index(0)+1
    assert len(rendered)==len(with_punctuation)==81
    assert rendered[:stop]==with_punctuation[:stop]
    assert not any(rendered[stop:])
    controls = ['   ', '  A   ', 'A  \0hidden', 'A  \0', '\0hidden', '\tA\t ',
                ' '*79+'\0x', 'B  '+' '*77+'\0after field', 'X'*80+'!',
                'БГУ.  \0Рабочий буфер', '  А'+'\0'+' '*75, '—Ё €']
    boundaries = [('A'+fill*position)[:position]+'\0'+'Э'*7
                  for position in range(82) for fill in (' ','\t','Я')]
    compare_records(controls+boundaries)
    print(len(controls)+len(boundaries), 'Win386 records matched across field boundaries')
    specimen = {
        'format':'VLSI.ice-binary-archive/1',
        'version':'ICECREM 4.3 Win386',
        'recordType':'PrintWndLine81',
        'byteOrder':'byte-array',
        'encoding':'cp1251',
        'hex':data.hex(),
        'fixture': {
            'source':'Captured from PrintWndLine_ at 0x54E8 in ICECREM 4.3 Win386',
            'expected':'Three original 81-byte records, names and the unread byte ranges after NUL.',
            'limit':'Print window storage. STA is textual and is read separately. The original clears the unused part of complete records in this fixture.'
        }
    }
    if '--write' in sys.argv:
        FIXTURE.write_bytes((json.dumps(specimen, indent=2)+'\n').encode())
    else:
        assert json.loads(FIXTURE.read_bytes()) == specimen
    print('Win386 PrintWndLine_ captured', len(data), 'original bytes and retained padding')


if __name__ == '__main__':
    main()
