"""Verify an interrupted in-place install against a real previous Windows build."""
import argparse
import hashlib
import json
import subprocess
import tempfile
import time
import winreg
from pathlib import Path

import win32con
import win32file


ROOT = Path(__file__).resolve().parents[1]
KEY = r'Software\Microsoft\Windows\CurrentVersion\Uninstall\Morichill.VLSIStudio'


def release():
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, KEY) as key:
            return (Path(winreg.QueryValueEx(key, 'InstallLocation')[0]),
                    winreg.QueryValueEx(key, 'DisplayVersion')[0])
    except FileNotFoundError:
        return None


def run_setup(exe, argument, expected, report_dir=None):
    p = subprocess.run(f'"{exe}" /S {argument}', timeout=300, creationflags=subprocess.CREATE_NO_WINDOW)
    if p.returncode != expected and report_dir:
        for log in report_dir.glob('*-failed.txt'):
            print(log.name, log.read_text(encoding='utf-8',errors='replace'), flush=True)
    assert p.returncode == expected, (exe.name, p.returncode, expected)


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def current_payload(path):
    return {entry.relative_to(path).as_posix(): digest(entry)
            for entry in path.rglob('*') if entry.is_file() and entry.name != '.vlsi-update.json'}


def smoke(folder, profile, version):
    subprocess.run(['node', 'tests/installation_rollback_app.cjs', str(folder/'VLSIStudio.exe'),
                    str(profile), version], cwd=ROOT, timeout=100, check=True)


def wait_for_closed_image(path):
    # Electron can exit before Windows releases the executable mapping.
    image = path/'VLSIStudio.exe'
    deadline = time.monotonic()+90
    while True:
        try:
            with image.open('r+b'):
                return
        except PermissionError:
            if time.monotonic()>=deadline:
                raise
            time.sleep(.2)


def run(args):
    if release() is not None:
        raise SystemExit('Existing VLSI Studio installation. Use a clean Windows test profile.')
    old, candidate = args.previous.resolve(strict=True), args.candidate.resolve(strict=True)
    with tempfile.TemporaryDirectory(dir=ROOT/'.analysis', ignore_cleanup_errors=True) as scratch:
        temp = Path(scratch)
        path = temp/'Тест атомарности'
        run_setup(old, '/D='+str(path), 0)
        assert release() == (path, args.from_version)
        try:
            user = path/'my-lab.vlsi'
            user.write_bytes(b'protected user project')
            before = current_payload(path)
            target = path/'resources/app/package.json'
            lock = win32file.CreateFile(str(target), win32con.GENERIC_READ, win32con.FILE_SHARE_READ,
                                        None, win32con.OPEN_EXISTING, win32con.FILE_ATTRIBUTE_NORMAL, None)
            try:
                run_setup(candidate, '/D='+str(path), 3, path/'.vlsi-backup')
            finally:
                lock.Close()
            assert current_payload(path) == before
            assert release() == (path, args.from_version)
            assert not (path/'.vlsi-stage').exists() and not (path/'.vlsi-backup').exists()
            receipt = path/'.vlsi-update.json'
            if args.receipt:
                failed = json.loads(receipt.read_bytes())
                assert (failed['outcome'],failed['installed']) == ('rolled-back',args.from_version)
            smoke(path, temp/'old-profile', args.from_version)
            wait_for_closed_image(path)
            run_setup(candidate, '/D='+str(path), 0)
            assert release() == (path, args.to_version)
            assert user.read_bytes() == b'protected user project'
            assert (path/'.vlsi-studio').read_text() == args.to_version
            if args.receipt:
                success = json.loads(receipt.read_bytes())
                assert (success['outcome'],success['previous'],success['installed']) == (
                    'installed',args.from_version,args.to_version)
            smoke(path, temp/'new-profile', args.to_version)
        finally:
            wait_for_closed_image(path)
            run_setup(path/'Uninstall.exe', '_?='+str(path), 0)
        assert release() is None and user.read_bytes() == b'protected user project'
    print('Locked payload interrupted update, every previous byte survived, both versions launched')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('previous', type=Path)
    parser.add_argument('candidate', type=Path)
    parser.add_argument('from_version')
    parser.add_argument('to_version')
    parser.add_argument('--receipt', action='store_true')
    run(parser.parse_args())
