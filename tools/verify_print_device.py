"""Run GetPrintDC_ with in-memory WIN.INI and simulated GDI calls."""
import json
from itertools import product
from pathlib import Path
import subprocess
import sys
from win386 import Machine, R, SP, sym


CASES = (
    ('Generic / Text Only,TTY,LPT1:', 'cp1252'),
    ('HP LaserJet, WINSPOOL, FILE:', 'cp1252'),
    ('Принтер БГУ, ДРАЙВЕР, LPT1:', 'cp1251'),
    ('Étalon,DRV,LPT2:', 'cp1252'),
    ('P,\t  D  ,,\t PORT extra suffix', 'cp1252'),
    ('P,,,LPT3:', 'cp1252'),
    ('P, D,COM1,9600', 'cp1252'),
    ('Printer without driver', 'cp1252'),
    ('', 'cp1252'),
    (',drv,port', 'cp1252'),
    ('P,D\x00,P', 'cp1252'),
    ('A'*79+', D, LPT1:', 'cp1252'),
    ('P,D,'+'B'*150, 'cp1252'),
    ('P,D\x1fPORT', 'cp1252')
)


def trace(profile, encoding, create_dc):
    machine = Machine()
    events = []
    fields = {}
    owner = 42
    machine.put(0x7d836, owner)
    args = lambda n: [machine.word(machine.r(SP)+4*j) for j in range(n, 0, -1)]

    def read_profile():
        section, key, fallback, destination, maximum = args(5)
        events.append(['GETPROFILESTRING', machine.string(section), machine.string(key),
                       machine.string(fallback), maximum])
        data = profile.encode(encoding).split(b'\0', 1)[0][:maximum-1]
        machine.m.mem_write(destination, data+b'\0')
        machine.ret(len(data), 5)

    def dc():
        driver, printer, port, init = args(4)
        assert init == 0
        read = lambda pointer: machine.string(pointer,80).encode('latin1').decode(encoding)
        fields.update(printer=read(printer), driver=read(driver), port=read(port))
        events.append(['CREATEDC', fields['driver'], fields['printer'], fields['port'], None])
        machine.ret(7 if create_dc else 0, 4)

    def message():
        handle, detail, title, flags = args(4)
        assert handle == owner
        events.append(['MESSAGEBOX',machine.string(detail),machine.string(title),flags])
        machine.ret(1,4)

    machine.hook('GETPROFILESTRING', read_profile)
    machine.hook('CREATEDC', dc)
    machine.hook('MESSAGEBOX', message)
    machine.run(sym['GetPrintDC_'])
    assert machine.r(R[0]) == (7 if create_dc else 0)
    return dict(**fields, createDC=create_dc, calls=events)


def main():
    records = [
        dict(profile=profile, encoding=encoding, createDC=create_dc,
             result=trace(profile,encoding,create_dc))
        for profile, encoding in CASES for create_dc in (True,False)
    ]
    path=Path('tests/print_device.json')
    if '--write' in sys.argv:
        path.write_bytes((json.dumps(records,ensure_ascii=False,indent=2)+'\n').encode())
    else:
        assert json.loads(path.read_bytes())==records
    print(len(records),'original printer profile traces matched')
    delimiters = (',', ', ', ',\t', ',,', ',\r', ',\x1f', ',\xa0', ' ', ',\0', ',  ')
    extended = ['P'+first+'D'+second+'LPT1' for first, second in product(delimiters, repeat=2)]
    extended += ['P,D,LPT1', *['P'*n+',D,X' for n in (77,78,79)], 'P,D,'+'B'*75+'TAIL',
                 'Принтер, ДРАЙВЕР, LPT1:', 'P,,LPT1', 'P,\tD,FILE:']
    probes = [(profile, 'cp1251' if profile.startswith('Принтер') else 'cp1252', created)
              for profile in extended for created in (True,False)]
    js = """const p=require('./src/winPrint');
    const cases=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
    console.log(JSON.stringify(cases.map(c=>p.device(...c))));"""
    predictions = json.loads(subprocess.check_output(['node','-e',js], input=json.dumps(probes).encode()))
    for args, result in zip(probes,predictions,strict=True):
        assert trace(*args) == result, args
    print(len(probes),'additional Win386 device traces matched')


if __name__ == '__main__':
    main()
