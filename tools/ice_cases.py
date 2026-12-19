"""Capture ReadProcessFile_ tokens and diagnostics before any Unicode conversion."""
import json,sys
from pathlib import Path
from win386 import parse
def read(path):
    return Path(path).read_text(encoding='utf8')
pairs=json.loads(read('tests/ice_pairs.json'))
codes={'Command found':'TRAIL','Command trailed':'ASSIGN','Unrecognizable command':'CMD',
       'Unrecognizable key':'KEY','Real value':'REAL','Duplicate':'DUP','Argument too':'LONG_ARG'}
cases=[]
for i,pair in enumerate(pairs):
    encoding='cp866' if i==13 else 'cp1251'
    variants=[]
    for index,source in enumerate(pair):
        raw=source.encode(encoding)
        status,records,errors=parse(raw.decode('latin1'))
        assert status==index*3,(i,status,errors)
        first=None
        if errors:
            msg,*span=errors[0]
            first=[next(code for k,code in codes.items() if msg.split(': ')[-1].startswith(k)),*span]
        variants.append(dict(hex=raw.hex(),records=json.loads(json.dumps(records,ensure_ascii=False).encode('latin1').decode(encoding)),error=first))
    cases.append(dict(id=1501+i*10,encoding=encoding,variants=variants))
data='const iceCases='+json.dumps(cases,ensure_ascii=False,separators=(',',':'))+';\n'
if '--write' in sys.argv:Path('src/iceCases.js').write_bytes(data.encode())
else:assert data==read('src/iceCases.js')
print(len(cases)*2,'original streams')
