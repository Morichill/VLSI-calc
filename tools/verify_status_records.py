"""Pass STA files in both directions through Win386 DSSTAT and DLSTAT."""
import base64
import json
from pathlib import Path
import subprocess
import sys
from struct import pack, unpack
from verify_fortran import sequential_unit, watcom
from win386 import R, sym


HEADER=(0x74978,0x74994,0x749a0,0x749a4,0x749a8)
UNIT=4
STATUS=0x9a000
REPORT=Path('docs/status-records-07481.json')


def invoke(machine,name):
    machine.put(0x69654,UNIT)
    machine.put(STATUS,0)
    machine.w(R[0],STATUS)
    machine.run(sym[name],timeout=60000000,count=90000000)
    assert machine.word(STATUS)==0,name


def recorded_state(machine):
    header=[machine.word(address) for address in HEADER]
    nodes,elements=header[3:]
    assert 0<nodes<=400 and 0<elements<=6
    slots=[machine.word(0x749ac+4*i) for i in range(elements)]
    profiles=[
        list(unpack(f'<{nodes}I',machine.m.mem_read(base+1600*slot,4*nodes)))
        for base in (0x6f820,0x71da0) for slot in range(elements)
    ]
    return dict(header=header,slots=slots,profiles=profiles)


def load_native(rows):
    machine=watcom()
    sequential_unit(machine,UNIT,records=rows)
    invoke(machine,'DLSTAT')
    return recorded_state(machine)


def numbers(state):
    return [*state['header'][:2],*[value for row in state['profiles'] for value in row]]


def ulp_distance(a,b):
    if (a^b)&0x80000000:
        assert not ((a|b)&0x7fffffff),(hex(a),hex(b))
        return 0
    return abs(a-b)


def main():
    captured=json.loads(subprocess.check_output(['node','tests/legacy_status.cjs','--capture']))
    native_records=[]
    results=[]
    for i,case in enumerate(captured,1):
        studio=case['text'].splitlines()
        assert max(map(len,studio))<=80
        print(f'Checking status deck {i}',flush=True)
        saved=watcom()
        saved.m.mem_write(0x67000,base64.b64decode(case['image']))
        native=sequential_unit(saved,UNIT)
        invoke(saved,'DSSTAT')
        original=load_native(native)
        from_studio=load_native(studio)
        assert from_studio['header'][2:]==original['header'][2:]==case['expected']['header'][2:]
        assert from_studio['slots']==original['slots']==case['expected']['slots']
        imported=numbers(from_studio)
        expected=numbers(case['expected'])
        reference=numbers(original)
        differences=[ulp_distance(a,b) for a,b in zip(imported,expected,strict=True)]
        native_round_trip=[ulp_distance(a,b) for a,b in zip(reference,expected,strict=True)]
        assert imported==expected,(i,max(differences))
        worst=max(range(len(native_round_trip)),key=native_round_trip.__getitem__)
        as_real=lambda bits:unpack('<f',pack('<I',bits))[0]
        native_records.append(dict(text='\r\n'.join(native)+'\r\n',state=original))
        results.append(dict(case=i,nodes=original['header'][3],elements=len(original['slots']),
            nativeRecords=len(native),studioRecords=len(studio),maxStudioColumns=max(map(len,studio)),
            comparedStateWords=len(expected),studioExportMaxUlp=max(differences),
            nativeRoundTripMaxUlp=native_round_trip[worst],
            nativeRoundTripWorst=[as_real(expected[worst]),as_real(reference[worst])]))
    reopened=json.loads(subprocess.check_output(['node','tests/legacy_status.cjs','--read'],
        input=json.dumps([item['text'] for item in native_records]).encode()))
    for result,source,actual in zip(results,native_records,reopened,strict=True):
        expected=source['state']
        assert actual['header'][2:]==expected['header'][2:] and actual['slots']==expected['slots']
        differences=[ulp_distance(a,b) for a,b in zip(numbers(actual),numbers(expected),strict=True)]
        result['studioImportMaxUlp']=max(differences)
        assert numbers(actual)==numbers(expected),(result['case'],max(differences))
    data=dict(format='VLSI.win386-status-check/1',original='ICECREM 4.3 Win386',
              unit=UNIT,unitWidth=80,results=results)
    if '--write' in sys.argv:
        REPORT.write_bytes((json.dumps(data,indent=2)+'\n').encode())
    else:
        assert json.loads(REPORT.read_bytes())==data
    print(len(results),'native STA exchanges;',sum(r['comparedStateWords'] for r in results),'state words per direction')
    for result in results:
        print(result)


if __name__=='__main__':
    main()
