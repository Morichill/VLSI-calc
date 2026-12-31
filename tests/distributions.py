"""Read the actual release artifacts back and check architecture and contents."""
import hashlib, io, json, shutil, struct, subprocess, tarfile, tempfile
from pathlib import Path

root=Path(__file__).resolve().parents[1]
dist=root/'dist'
version=json.loads((root/'desktop/package.json').read_text())['version']
checks={f:sha for sha,f in (line.split() for line in (dist/'SHA256SUMS.txt').read_text().splitlines())}
assert set(checks)=={f'VLSI-Studio-{version}-Setup-{arch}.exe' for arch in ('x64','arm64')} | {
    f'vlsi-studio_{version}_{arch}.deb' for arch in ('amd64','arm64')}
seven=shutil.which('7z') or r'C:\Program Files\7-Zip\7z.exe'
plans=['roadmap/22531-23530.md','examples/passport/oxidation.vlsi','examples/provenance/profile.csv','examples/branches/oxidation.json','examples/archive/two-stages.vlsi','api/profile_archive.py','examples/templates/dry-oxidation.json','examples/templates/dry-oxidation-r2.json','examples/recovery/dry-oxidation.json','examples/units/profile-um.csv','examples/units/profile-m.csv','src/profileUnits.js','examples/training/private-profile.csv','examples/training/teaching-chain.json','examples/training/preliminary-forecast.json','examples/training/lesson-model-comparison.json','examples/training/assignment-variants.json','examples/training/lab-grading.json','examples/training/offline-course.json','examples/training/quantity-cards.json','examples/training/keyboard-guide.json','examples/training/scientific-graph.json','examples/training/classroom-profile.json','examples/training/low-resource-pc.json','examples/training/power-journal.json','examples/training/visualization-soak.json','examples/training/deferred-labs.json','examples/training/route-history.json','examples/training/tabular-export.json','examples/training/large-map.json','examples/training/installation-policy.json','examples/training/release-manifest.json','examples/training/local-diagnostics.json','examples/training/ice-lexical.json','examples/training/ice-syntax.json','examples/training/ice-macro-trace.json','examples/training/ice-recording.json','examples/training/ice-binary-archive.json','examples/training/ice-numeric.json','examples/training/ice-print-audit.json','examples/batch/oxidation.json','examples/diffusion/closed-boron.json','examples/segregation/moving-stack.json','examples/anneal/radial-budget.json','examples/mbe/shutter-switch.json','examples/cvd/depleted-channel.json','examples/carbonization/silicon-budget.json','examples/pvd/magnetron-trench.json','examples/pvd/ebeam-rotation.json','examples/films/porous-anneal.json','examples/films/grain-texture.json','examples/devices/mos-interface.json','examples/devices/sic-contact-iv.json','examples/devices/bolometer-membrane.json','examples/devices/diode-feedback.json','examples/devices/mos-self-heat.json','examples/devices/contact-noise.json','examples/devices/photodiode-ac.json','examples/devices/piezoresistive-bridge.json','examples/devices/wafer-variation.json','examples/devices/model-corners.json','examples/devices/joint-calibration.json','examples/devices/sensitivity-spectrum.json','examples/devices/likelihood-profile.json','examples/devices/correlated-monte-carlo.json','examples/devices/global-sensitivity.json','examples/devices/robust-optimization.json','examples/devices/active-experiment.json','examples/devices/multi-fidelity-oxidation.json','examples/devices/timed-optimization.json','examples/devices/calibration-transfer.json','examples/devices/wafer-registration.json','examples/devices/spectrum-background.json','examples/devices/sims-depth.json','examples/devices/ellipsometry-fit.json','examples/devices/dislocation-map.json','examples/devices/afm-roughness.json','examples/devices/temperature-iv.json','examples/devices/detection-limits.json','examples/devices/method-reproducibility.json','examples/devices/measurement-protocol.json','examples/exchange/thermal-field.json','examples/exchange/circuit-port.json','examples/exchange/em-package-heat.json','examples/exchange/dielectric-dispersion.json','examples/exchange/irradiation-lot.json','examples/exchange/assembly-qualification.json','examples/exchange/false-alarm-threshold.json','examples/exchange/single-events.json','examples/exchange/nonuniform-dose.json','examples/exchange/tid-drift.json','examples/exchange/interlayer-defects.json','examples/exchange/interface-deformation.json','examples/exchange/mesh-assembly.json','examples/devices/barrier-study.json','examples/exchange/accelerated-life.json','examples/exchange/competing-risks.json','examples/exchange/thermal-cycling.json','examples/exchange/shared-components.json','examples/exchange/material-passport.json','examples/exchange/external-resistor.json','examples/exchange/spectral-coating.json','README.md','GUIDE.md','PRINT-TEST.md','PERFORMANCE.md','docs/sic-barriers.md','roadmap/fab/BSU-22500.html','roadmap/fab/sic.md','docs/verification-061.md','docs/verification-073.md','docs/verification-074.md','docs/instruments-074.md','docs/grid-073.md','roadmap/BSU-7500.html','roadmap/1501-7500.md','roadmap/next.json']
def expected_resource(name):
    if name=='solver.js':
        html=(root/'ICECREM.html').read_text(encoding='utf8')
        return html.split('<script id="worker" type="text/plain">',1)[1].split('</script>',1)[0].encode()
    return (root/name if name=='ICECREM.html' else root/'desktop'/name).read_bytes()
resources=('solver.js','ICECREM.html','package.json','main.cjs','preload.cjs','externalRun.cjs','externalContract.cjs','referenceResistor.cjs','atomicExport.cjs','printPdf.cjs')
for f,sha in checks.items():
    with (dist/f).open('rb') as fp:assert hashlib.file_digest(fp,'sha256').hexdigest()==sha
for cpu in ('x64','arm64'):
    installer=dist/f'VLSI-Studio-{version}-Setup-{cpu}.exe'
    with installer.open('rb') as fp:
        assert fp.read(2)==b'MZ' and fp.seek(0,2)>80000000
    with tempfile.TemporaryDirectory() as temp:
        files=['resources/app/'+name for name in resources]+['docs/'+name for name in plans]
        inventory=subprocess.check_output([seven,'l','-slt','-sccUTF-8',installer]).decode('utf-8')
        members={line.removeprefix('Path = ').replace('\\','/') for line in inventory.splitlines()
                 if line.startswith('Path = ')}
        sentinel='resources/app/ICECREM.html'
        roots=[name.removesuffix(sentinel) for name in members if name.endswith(sentinel)]
        assert len(roots)==1, roots
        prefix=roots[0]
        assert all(prefix+name in members for name in ['VLSIStudio.exe',*files])
        subprocess.run([seven,'x',installer,'-o'+temp,
                        *(prefix+name for name in ['VLSIStudio.exe',*files]),'-y'],stdout=subprocess.DEVNULL,check=True)
        folder=Path(temp)/prefix
        for name in plans:assert (folder/'docs'/name).read_bytes()==(root/name).read_bytes()
        for name in resources:
            assert (folder/'resources/app'/name).read_bytes()==expected_resource(name)
        with (folder/'VLSIStudio.exe').open('rb') as ex:
            ex.seek(60)
            ex.seek(struct.unpack('<I',ex.read(4))[0])
            assert ex.read(4)==b'PE\0\0'
            assert struct.unpack('<H',ex.read(2))[0]=={'x64':0x8664,'arm64':0xaa64}[cpu]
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
                    control=tar.extractfile('./control').read().decode().splitlines()
                    assert f'Architecture: {arch}' in control and f'Version: {version}' in control
                    continue
                base='./opt/vlsi-studio/'
                app=base+'resources/app/'
                directories={'.'}
                for item in tar:
                    assert item.name.split('/')[1] in ('opt','usr') and '..' not in Path(item.name).parts
                    assert item.uid==item.gid==0
                    assert item.name.rsplit('/',1)[0] in directories,item.name
                    if item.isdir():
                        assert item.mode==0o755 and item.name not in directories
                        directories.add(item.name)
                        continue
                    assert item.isfile()
                    if item.mode&0o4000:assert item.name==base+'chrome-sandbox'
                assert tar.getmember(base+'chrome-sandbox').mode==0o4755
                assert tar.getmember(base+'vlsi-studio').mode==0o755
                hdr=tar.extractfile(base+'vlsi-studio').read(20)
                assert hdr[:4]==b'\x7fELF' and struct.unpack_from('<H',hdr,18)[0]==machine
                for name in plans:assert tar.extractfile(base+'docs/'+name).read()==(root/name).read_bytes()
                for name in resources:
                    assert tar.extractfile(app+name).read()==expected_resource(name)
                assert b'/opt/vlsi-studio/vlsi-studio %f' in tar.extractfile('./usr/share/applications/vlsi-studio.desktop').read()
        assert not f.read(1)
print('Checksums, Windows PE machines and resources, Debian metadata, ELF machines, sandbox mode and payloads passed')
