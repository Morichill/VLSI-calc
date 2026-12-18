"""Exercise a clean per-user x64 installation on Windows. Skip existing installations."""
import json, os, subprocess, tempfile, winreg
from pathlib import Path

root=Path(__file__).resolve().parents[1]
key=r'Software\Microsoft\Windows\CurrentVersion\Uninstall\Morichill.VLSIStudio'
def location():
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER,key) as k:
            return Path(winreg.QueryValueEx(k,'InstallLocation')[0])
    except FileNotFoundError:return None
if location() is not None:raise SystemExit('Existing VLSI Studio installation. Use a clean Windows test profile.')
version=json.loads((root/'desktop/package.json').read_text())['version']
setup=root/'dist'/f'VLSI-Studio-{version}-Setup-x64.exe'
def run(exe,args):
    # NSIS expects /D and _?= unquoted and last, including when the directory contains spaces.
    subprocess.run(f'"{exe}" /S {args}',check=True,timeout=150,creationflags=subprocess.CREATE_NO_WINDOW)
with tempfile.TemporaryDirectory(dir=root/'.analysis') as tmp:
    folder=Path(tmp)/'Тест VLSI'
    run(setup,'/D='+str(folder))
    assert location()==folder,location()
    try:
        marker=folder/'leave-this.vlsi'
        marker.write_bytes(b'user')
        run(setup,'/D='+str(folder))
        assert marker.read_bytes()==b'user'
        exe=folder/'VLSIStudio.exe'
        assert (folder/'resources/app/ICECREM.html').read_bytes()==(root/'ICECREM.html').read_bytes()
        subprocess.run(['node','tests/desktop.cjs',exe,tmp],cwd=root,check=True,timeout=80)
    finally:
        run(folder/'Uninstall.exe','_?='+str(folder))
    assert location() is None and marker.read_bytes()==b'user' and not (folder/'VLSIStudio.exe').exists()
print('Installation, in-place update and uninstall passed')
