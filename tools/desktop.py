"""Package a pinned Electron runtime. No network access at application startup."""
import argparse, hashlib, io, json, os, shutil, struct, subprocess, sys, tarfile, tempfile, urllib.request, zipfile
from pathlib import Path

from training_examples import TRAINING_EXAMPLES, TRAINING_REPORTS

root=Path(__file__).resolve().parents[1]
app=root/'desktop'
cache=root/'.analysis/desktop'
dist=root/'dist'
version=json.loads((app/'package.json').read_text())['version']
electron='45.8.2'
digests={
    'win32-x64':'995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3',
    'win32-arm64':'5d12016a128e277d8f765daccd6102ceae349f526b6f77879fb7b75fe8a55e94',
    'linux-x64':'fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3',
    'linux-arm64':'95495383472fad0dd0ad369db46ec53b59ec74b47ce44efc3f67011b8b31eecc',
}
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def fetch(url,digest):
    p=cache/url.split('/')[-1]
    if not p.is_file() or sha(p)!=digest:
        tmp=p.with_suffix(p.suffix+'.part')
        with urllib.request.urlopen(url,timeout=240) as response,tmp.open('wb') as out:
            shutil.copyfileobj(response,out)
        if sha(tmp)!=digest:raise ValueError('SHA-256 mismatch '+p.name)
        tmp.replace(p)
    return p
def prepare(stage,target):
    z=fetch(f'https://github.com/electron/electron/releases/download/v{electron}/electron-v{electron}-{target}.zip',digests[target])
    with zipfile.ZipFile(z) as archive:
        for f in archive.namelist():
            if f!='resources/default_app.asar':archive.extract(f,stage)
    dest=stage/'resources/app'
    dest.mkdir(parents=True,exist_ok=True)
    for name in ['main.cjs','package.json','preload.cjs','runtime.cjs','studio.png','externalRun.cjs','externalContract.cjs','referenceResistor.cjs','atomicExport.cjs','printPdf.cjs']:
        shutil.copyfile(app/name,dest/name)
    shutil.copyfile(root/'ICECREM.html',dest/'ICECREM.html')
    # Keep the HTML self-contained for portable use and replay diagnostics.
    html=(dest/'ICECREM.html').read_text(encoding='utf8')
    worker=html.split('<script id="worker" type="text/plain">',1)[1].split('</script>',1)[0]
    (dest/'solver.js').write_bytes(worker.encode('utf8'))
    for name in ['README.md','GUIDE.md','REVERSE.md','PRINT-TEST.md','PERFORMANCE.md','tools/EPIDGL.md','src/vendor/NOTICE.md','preview.png','roadmap/BSU-1500.html', 'docs/sic-barriers.md','roadmap/fab/BSU-22500.html','roadmap/fab/sic.md','docs/verification-061.md','docs/verification-073.md','docs/verification-074.md','docs/instruments-074.md','docs/grid-073.md','roadmap/BSU-7500.html', 'roadmap/1501-7500.md', 'roadmap/next.json','roadmap/1500.md','roadmap/plan.json','roadmap/COMPARISON.md','roadmap/22531-23530.md','examples/passport/oxidation.vlsi','examples/provenance/profile.csv','examples/branches/oxidation.json','examples/archive/two-stages.vlsi','api/profile_archive.py','examples/templates/dry-oxidation.json','examples/templates/dry-oxidation-r2.json','examples/recovery/dry-oxidation.json','examples/units/profile-um.csv','examples/units/profile-m.csv','src/profileUnits.js','examples/training/private-profile.csv',*TRAINING_EXAMPLES,*TRAINING_REPORTS,'examples/batch/oxidation.json','examples/diffusion/closed-boron.json','examples/segregation/moving-stack.json','examples/anneal/radial-budget.json','examples/mbe/shutter-switch.json','examples/cvd/depleted-channel.json','examples/carbonization/silicon-budget.json','examples/pvd/magnetron-trench.json','examples/pvd/ebeam-rotation.json','examples/films/porous-anneal.json','examples/films/grain-texture.json','examples/devices/mos-interface.json','examples/devices/sic-contact-iv.json','examples/devices/bolometer-membrane.json','examples/devices/diode-feedback.json','examples/devices/mos-self-heat.json','examples/devices/contact-noise.json','examples/devices/photodiode-ac.json','examples/devices/piezoresistive-bridge.json','examples/devices/wafer-variation.json','examples/devices/model-corners.json','examples/devices/joint-calibration.json','examples/devices/sensitivity-spectrum.json','examples/devices/likelihood-profile.json','examples/devices/correlated-monte-carlo.json','examples/devices/global-sensitivity.json','examples/devices/robust-optimization.json','examples/devices/active-experiment.json','examples/devices/multi-fidelity-oxidation.json','examples/devices/timed-optimization.json','examples/devices/calibration-transfer.json','examples/devices/wafer-registration.json','examples/devices/spectrum-background.json','examples/devices/sims-depth.json','examples/devices/ellipsometry-fit.json','examples/devices/dislocation-map.json','examples/devices/afm-roughness.json','examples/devices/temperature-iv.json','examples/devices/detection-limits.json','examples/devices/method-reproducibility.json','examples/devices/measurement-protocol.json','examples/exchange/thermal-field.json','examples/exchange/circuit-port.json','examples/exchange/em-package-heat.json','examples/exchange/dielectric-dispersion.json','examples/exchange/irradiation-lot.json','examples/exchange/assembly-qualification.json','examples/exchange/false-alarm-threshold.json','examples/exchange/single-events.json','examples/exchange/nonuniform-dose.json','examples/exchange/tid-drift.json','examples/exchange/interlayer-defects.json','examples/exchange/interface-deformation.json','examples/exchange/mesh-assembly.json','examples/devices/barrier-study.json','examples/exchange/accelerated-life.json','examples/exchange/competing-risks.json','examples/exchange/thermal-cycling.json','examples/exchange/shared-components.json','examples/exchange/material-passport.json','examples/exchange/external-resistor.json','examples/exchange/spectral-coating.json']:
        path=stage/'docs'/name
        path.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(root/name,path)
    (stage/'.vlsi-studio').write_bytes(version.encode())
    return sum(p.stat().st_size for p in stage.rglob('*') if p.is_file())//1024
def windows(stage,arch,kib):
    editor=fetch('https://github.com/electron/rcedit/releases/download/v2.0.0/rcedit-x64.exe',
      '3e7801db1a5edbec91b49a24a094aad776cb4515488ea5a4ca2289c400eade2a')
    nsis=fetch('https://github.com/electron-userland/electron-builder-binaries/releases/download/nsis-3.0.4.1/nsis-3.0.4.1.7z',
      '9877df902530f96357d13a7a31ae2b9df67f48b11ffc9a1700a7c961574ec5fa')
    compiler=cache/'nsis/Bin/makensis.exe'
    if not compiler.exists():
        tool=shutil.which('7z') or r'C:\Program Files\7-Zip\7z.exe'
        subprocess.run([tool,'x',str(nsis),'-o'+str(cache/'nsis'),'-y'],check=True)
    exe=stage/'VLSIStudio.exe'
    (stage/'electron.exe').rename(exe)
    args=[editor,exe,'--set-icon',app/'studio.ico','--set-file-version',version,'--set-product-version',version]
    for key,value in {'ProductName':'VLSI Studio','FileDescription':'VLSI Studio','OriginalFilename':exe.name,'InternalName':'VLSIStudio','CompanyName':'VLSI Studio'}.items():
        args+=['--set-version-string',key,value]
    subprocess.run(args,check=True)
    with exe.open('rb') as src:
        src.seek(60);pos=struct.unpack('<I',src.read(4))[0];src.seek(pos+4)
        assert struct.unpack('<H',src.read(2))[0]=={'x64':0x8664,'arm64':0xaa64}[arch]
    remove=stage.parent/'remove.nsh'
    lines=[]
    for p in sorted(stage.rglob('*'),reverse=True):
        if p==exe:continue
        cmd='RMDir' if p.is_dir() else 'Delete'
        lines.append(f'{cmd} "$INSTDIR\\{p.relative_to(stage)}"')
    remove.write_text('\n'.join(lines)+'\n',encoding='utf-8-sig')
    transaction=stage.parent/'transaction.nsh'
    rollback=stage.parent/'rollback.nsh'
    directories=sorted(str(p.relative_to(stage)).replace('$','$$') for p in stage.rglob('*') if p.is_dir())
    paths=sorted(str(p.relative_to(stage)).replace('$','$$') for p in stage.rglob('*') if p.is_file() and p!=exe)
    paths.append('Uninstall.exe')
    tx=[]
    for folder in directories:
        tx.extend((f'CreateDirectory "$INSTDIR\\{folder}"','IfErrors txFailed',
                   f'CreateDirectory "$BackupPath\\{folder}"','IfErrors txFailed'))
    for entry in [*paths,exe.name]:
        tx.extend((f'Push "{entry}"','Call TxnPromote','IfErrors txFailed'))
    transaction.write_text('\n'.join(tx)+'\n',encoding='utf-8-sig')
    entries=(*reversed(paths),exe.name)
    rollback.write_text('\n'.join(f'Push "{entry}"\nCall TxnRestore' for entry in entries)+'\n',encoding='utf-8-sig')
    out=dist/f'VLSI-Studio-{version}-Setup-{arch}.exe'
    subprocess.run([compiler,'/V2','/INPUTCHARSET','UTF8',f'/DARCH={arch}',f'/DVER={version}',f'/DKIB={kib}',
        f'/DSTAGE={stage}',f'/DOUT={out}',f'/DREMOVE_LIST={remove}',f'/DTXN_LIST={transaction}',
        f'/DROLLBACK_LIST={rollback}',app/'setup.nsi'],cwd=app,check=True)
    return out

def add(tar,name,data,mode=0o644):
    # dpkg extracts in stream order. Include each parent before the first child.
    from pathlib import PurePosixPath
    for parent in reversed(PurePosixPath(name).parents):
        if str(parent)=='.':continue
        key='./'+str(parent)
        if any(entry.name==key for entry in tar.members):continue
        folder=tarfile.TarInfo(key)
        folder.type=tarfile.DIRTYPE
        folder.mode=0o755
        tar.addfile(folder)
    info=tarfile.TarInfo('./'+name)
    info.mode=mode
    if isinstance(data,Path):
        info.size=data.stat().st_size
        with data.open('rb') as src:tar.addfile(info,src)
    else:
        raw=data.encode();info.size=len(raw);tar.addfile(info,io.BytesIO(raw))
def linux(stage,arch,kib):
    debarch={'x64':'amd64','arm64':'arm64'}[arch]
    binary=stage/'vlsi-studio'
    (stage/'electron').rename(binary)
    with binary.open('rb') as f:
        hdr=f.read(20)
        assert hdr[:4]==b'\x7fELF' and int.from_bytes(hdr[18:20],'little')=={'x64':62,'arm64':183}[arch]
    ctrl=stage.parent/'control.tar.gz'
    data=stage.parent/'data.tar.gz'
    with tarfile.open(ctrl,'w:gz') as tar:
        add(tar,'control',f"""Package: vlsi-studio
Version: {version}
Architecture: {debarch}
Section: science
Priority: optional
Maintainer: Morichill <Morichill@users.noreply.github.com>
Installed-Size: {kib}
Depends: libc6 (>= 2.31), libgtk-3-0, libnss3, libasound2, libatk-bridge2.0-0, libdrm2, libgbm1, libxkbcommon0, libxss1, libx11-xcb1, libxshmfence1, libxrandr2, libxdamage1, libxfixes3, libxcomposite1, libxtst6, libcups2, libdbus-1-3, libnspr4, libstdc++6, xdg-utils
Description: Offline ICECREM simulations and semiconductor process labs
""")
    with tarfile.open(data,'w:gz',compresslevel=6) as tar:
        for p in sorted(stage.rglob('*')):
            if not p.is_file():continue
            mode={'chrome-sandbox':0o4755,'vlsi-studio':0o755,'chrome_crashpad_handler':0o755}.get(p.name,0o644)
            add(tar,'opt/vlsi-studio/'+p.relative_to(stage).as_posix(),p,mode)
        add(tar,'usr/share/icons/hicolor/256x256/apps/vlsi-studio.png',app/'studio.png')
        add(tar,'usr/share/applications/vlsi-studio.desktop',"""[Desktop Entry]
Name=VLSI Studio
Type=Application
Exec=/opt/vlsi-studio/vlsi-studio %f
Terminal=false
Icon=vlsi-studio
Categories=Science;Education;
MimeType=application/x-vlsi-studio;
""")
        add(tar,'usr/share/mime/packages/vlsi-studio.xml','<mime-info xmlns="http://www.freedesktop.org/standards/shared-mime-info"><mime-type type="application/x-vlsi-studio"><comment>VLSI Studio</comment><glob pattern="*.vlsi"/></mime-type></mime-info>')
    out=dist/f'vlsi-studio_{version}_{debarch}.deb'
    with out.open('wb') as dst:
        dst.write(b'!<arch>\n')
        for name,p in [('debian-binary',None),(ctrl.name,ctrl),(data.name,data)]:
            n=p.stat().st_size if p else 4
            dst.write(f'{name:<16}{0:<12}{0:<6}{0:<6}{"100644":<8}{n:<10}\x60\n'.encode())
            if p:
                with p.open('rb') as src:shutil.copyfileobj(src,dst)
            else:dst.write(b'2.0\n')
            if n%2:dst.write(b'\n')
    return out
if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('targets',nargs='*',default=list(digests))
    args=cli.parse_args()
    cache.mkdir(parents=True,exist_ok=True);dist.mkdir(exist_ok=True)
    subprocess.run([sys.executable,root/'tools/package.py'],cwd=root,check=True)
    for target in args.targets:
        osname,arch=target.split('-')
        with tempfile.TemporaryDirectory(dir=cache) as tmp:
            stage=Path(tmp)/'stage'
            kib=prepare(stage,target)
            out=(windows if osname=='win32' else linux)(stage,arch,kib)
            print(out,sha(out),flush=True)
    files=sorted([*dist.glob(f'*-{version}-Setup-*.exe'),*dist.glob(f'*_{version}_*.deb')])
    (dist/'SHA256SUMS.txt').write_bytes(''.join(f'{sha(f)}  {f.name}\n' for f in files).encode())
