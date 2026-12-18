"""Read the actual release artifacts back and check architecture and contents."""
import hashlib, io, json, struct, tarfile
from pathlib import Path

root=Path(__file__).resolve().parents[1]
dist=root/'dist'
version=json.loads((root/'desktop/package.json').read_text())['version']
checks={f:sha for sha,f in (line.split() for line in (dist/'SHA256SUMS.txt').read_text().splitlines())}
assert len(checks)==4
for f,sha in checks.items():
    with (dist/f).open('rb') as fp:assert hashlib.file_digest(fp,'sha256').hexdigest()==sha
for cpu in ('x64','arm64'):
    with (dist/f'VLSI-Studio-{version}-Setup-{cpu}.exe').open('rb') as fp:
        assert fp.read(2)==b'MZ' and fp.seek(0,2)>80000000
for arch,machine in [('amd64',62),('arm64',183)]:
    with (dist/f'vlsi-studio_{version}_{arch}.deb').open('rb') as f:
        assert f.read(8)==b'!<arch>\n'
        for key in ['debian-binary','control.tar.gz','data.tar.gz']:
            head=f.read(60)
            assert head[:16].strip().decode()==key and head[58:]==b'\x60\n'
            length=int(head[48:58])
            payload=f.read(length)
            if length%2:assert f.read(1)==b'\n'
            if key=='debian-binary':
                assert payload==b'2.0\n'
                continue
            with tarfile.open(fileobj=io.BytesIO(payload),mode='r:gz') as tar:
                if key=='control.tar.gz':
                    assert f'Architecture: {arch}' in tar.extractfile('./control').read().decode()
                    continue
                base='./opt/vlsi-studio/'
                app=base+'resources/app/'
                for item in tar:
                    assert item.name.startswith(('./opt/','./usr/')) and '..' not in Path(item.name).parts
                    assert item.uid==item.gid==0 and item.isfile()
                    if item.mode&0o4000:assert item.name==base+'chrome-sandbox'
                assert tar.getmember(base+'chrome-sandbox').mode==0o4755
                assert tar.getmember(base+'vlsi-studio').mode==0o755
                hdr=tar.extractfile(base+'vlsi-studio').read(20)
                assert hdr[:4]==b'\x7fELF' and struct.unpack_from('<H',hdr,18)[0]==machine
                for name in ('ICECREM.html','package.json','main.cjs','preload.cjs'):
                    source=root/name if name=='ICECREM.html' else root/'desktop'/name
                    assert tar.extractfile(app+name).read()==source.read_bytes()
                assert b'/opt/vlsi-studio/vlsi-studio %f' in tar.extractfile('./usr/share/applications/vlsi-studio.desktop').read()
        assert not f.read(1)
print('Checksums, Debian metadata, ELF machines, sandbox mode and payloads passed')
