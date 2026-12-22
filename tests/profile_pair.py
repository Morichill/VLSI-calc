"""Paired comparison of the 20-profile workload in one Windows session."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from startup import trial
sys.path.insert(0,str(Path('tools').resolve()))
from desktop import prepare

def compare():
    old='7576f7a26b1a9fb07573cae9cb6e3d175ef3790f'
    sources=[subprocess.check_output(['git','show',old+':ICECREM.html']),Path('ICECREM.html').read_bytes()]
    results=[]
    with tempfile.TemporaryDirectory() as tmp:
        stage=Path(tmp)/'stage'
        prepare(stage,'win32-x64')
        dest=stage/'resources/app'
        for i in [0,1,1,0]:
            html=sources[i]
            (dest/'ICECREM.html').write_bytes(html)
            worker=html.split(b'<script id="worker" type="text/plain">',1)[1].split(b'</script>',1)[0]
            (dest/'solver.js').write_bytes(worker)
            row=trial(stage/'electron.exe','compact','profiles',1024)
            assert len(row['samples'])==5 and row['compact']
            result=dict(htmlSHA256=hashlib.sha256(html).hexdigest(),
                        peakMiB=row['peakMiB'],commitMiB=row['commitMiB'],numeric=row['numeric'])
            results.append(result)
            print(i,result,flush=True)
    assert len({r['numeric'] for r in results})==1
    return results

if __name__=='__main__':
    Path(sys.argv[1]).write_bytes((json.dumps(compare(),indent=2)+'\n').encode())
