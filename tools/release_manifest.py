"""Verify package bytes, architectures and build provenance without installing them."""
import argparse
import hashlib
import io
import json
import re
import shutil
import struct
import subprocess
import tarfile
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

from desktop import digests, electron


ROOT = Path(__file__).resolve().parents[1]
FORMAT = 'VLSI.release-manifest/1'


def describe_version(version):
    if not re.fullmatch(r'\d{1,4}\.\d{1,4}\.\d{1,4}', version):
        raise ValueError('release version')
    return {
        f'VLSI-Studio-{version}-Setup-x64.exe': ('windows', 'x64', 'nsis'),
        f'VLSI-Studio-{version}-Setup-arm64.exe': ('windows', 'arm64', 'nsis'),
        f'vlsi-studio_{version}_amd64.deb': ('linux', 'x64', 'deb'),
        f'vlsi-studio_{version}_arm64.deb': ('linux', 'arm64', 'deb'),
        'ICECREM-portable.zip': ('portable', 'any', 'zip'),
    }


def archive_architecture(path, package_kind, version):
    if package_kind == 'zip':
        with ZipFile(path) as archive:
            names = archive.namelist()
            if ('ICECREM.html' not in names or 'roadmap/22531-23530.md' not in names
                    or any(PurePosixPath(n).is_absolute() or '..' in PurePosixPath(n).parts for n in names)
                    or archive.testzip() is not None):
                raise ValueError(f'Portable archive contents: {path.name}')
            html = archive.read('ICECREM.html').decode('utf-8')
            marker = re.search(r'const calculationBuild=(\{[^\n]+?\});', html)
            if not marker or json.loads(marker[1]).get('version') != version:
                raise ValueError(f'Portable build version: {path.name}')
        return 'any'
    if package_kind == 'deb':
        with path.open('rb') as stream:
            if stream.read(8) != b'!<arch>\n':
                raise ValueError(f'Debian header: {path.name}')
            for expected in ('debian-binary', 'control.tar.gz', 'data.tar.gz'):
                header = stream.read(60)
                if header[:16].decode().strip() != expected or header[-2:] != b'`\n':
                    raise ValueError(f'Debian member: {path.name}')
                length = int(header[48:58])
                if expected == 'debian-binary':
                    if stream.read(length)!=b'2.0\n':
                        raise ValueError(f'Debian package format: {path.name}')
                elif expected == 'control.tar.gz':
                    if length > 1024*1024:
                        raise ValueError(f'Debian control size: {path.name}')
                    with tarfile.open(fileobj=io.BytesIO(stream.read(length)), mode='r:gz') as archive:
                        control=archive.extractfile('./control').read().decode('utf-8')
                    fields=dict(line.split(': ',1) for line in control.splitlines() if ': ' in line)
                    if (fields.get('Version') != version or fields.get('Package') != 'vlsi-studio'
                            or fields.get('Architecture') not in ('amd64','arm64')):
                        raise ValueError(f'Debian package metadata: {path.name}')
                    if length%2:
                        stream.seek(1,1)
            with tarfile.open(fileobj=stream, mode='r|gz') as archive:
                for member in archive:
                    if member.name == './opt/vlsi-studio/vlsi-studio':
                        elf = archive.extractfile(member).read(20)
                        if elf[:5] != b'\x7fELF\x02':
                            raise ValueError(f'Linux executable header: {path.name}')
                        architecture={62: 'x64', 183: 'arm64'}.get(int.from_bytes(elf[18:20], 'little'))
                        if architecture != {'amd64':'x64','arm64':'arm64'}[fields['Architecture']]:
                            raise ValueError(f'Debian executable architecture: {path.name}')
                        return architecture
        raise ValueError(f'Linux executable missing: {path.name}')
    seven = shutil.which('7z') or shutil.which('7zz') or r'C:\Program Files\7-Zip\7z.exe'
    listed = subprocess.check_output([seven, 'l', '-slt', '-sccUTF-8', str(path)]).decode('utf-8')
    payloads = [line.removeprefix('Path = ') for line in listed.splitlines()
                if line.startswith('Path = ') and line.lower().endswith('vlsistudio.exe')]
    if len(payloads) != 1:
        raise ValueError(f'Windows payload inventory: {path.name}')
    package_files = [line.removeprefix('Path = ') for line in listed.splitlines()
                     if line.startswith('Path = ') and line.replace('\\','/').endswith('resources/app/package.json')]
    if len(package_files) != 1:
        raise ValueError(f'Windows application metadata missing: {path.name}')
    package_json = subprocess.check_output([seven, 'e', '-so', str(path), package_files[0]])
    if json.loads(package_json).get('version') != version:
        raise ValueError(f'Windows application version: {path.name}')
    with subprocess.Popen([seven, 'e', '-so', str(path), payloads[0]], stdout=subprocess.PIPE) as process:
        head = process.stdout.read(64)
        if head[:2] != b'MZ' or len(head) != 64:
            raise ValueError(f'PE header: {path.name}')
        offset = struct.unpack_from('<I', head, 60)[0]
        if not 64 <= offset <= 1024*1024:
            raise ValueError(f'PE offset: {path.name}')
        process.stdout.read(offset-64)
        pe = process.stdout.read(6)
        for _ in iter(lambda: process.stdout.read(1024*1024), b''):
            pass
        if process.wait() or pe[:4] != b'PE\x00\x00':
            raise ValueError(f'PE signature: {path.name}')
        return {0x8664: 'x64', 0xaa64: 'arm64'}.get(struct.unpack_from('<H', pe, 4)[0])


def file_metadata(path):
    with path.open('rb') as stream:
        return {'size': path.stat().st_size, 'sha256': hashlib.file_digest(stream, 'sha256').hexdigest()}


def artifact_path(name, dist, portable):
    return portable if name == 'ICECREM-portable.zip' else dist/name


def create(dist, portable):
    version = json.loads((ROOT/'desktop/package.json').read_bytes())['version']
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    artifacts = []
    for name, (platform, architecture, kind) in describe_version(version).items():
        path = artifact_path(name, dist, portable).resolve(strict=True)
        if archive_architecture(path, kind, version) != architecture:
            raise ValueError(f'Package architecture: {name}')
        artifacts.append({'filename': name, 'platform': platform, 'architecture': architecture,
                          'kind': kind, **file_metadata(path)})
    return {'format': FORMAT, 'version': version, 'revision': revision, 'runtime': {
        'electron': electron, 'nsis': '3.0.4.1', 'dependencies': dict(digests)}, 'artifacts': artifacts}


def verify(manifest, dist, portable, *, inspect=False):
    if manifest.get('format') != FORMAT or not re.fullmatch('[0-9a-f]{40}', manifest.get('revision','')):
        raise ValueError('release identity')
    known = describe_version(manifest['version'])
    runtime = manifest.get('runtime', {})
    if set(runtime.get('dependencies', {})) != set(digests):
        raise ValueError('runtime dependencies')
    if not all(re.fullmatch('[0-9a-f]{64}', sha) for sha in runtime['dependencies'].values()):
        raise ValueError('runtime dependency checksum')
    if runtime.get('electron') == electron and runtime['dependencies'] != digests:
        raise ValueError('runtime dependency differs from the pinned checksums')

    seen = set()
    for record in manifest.get('artifacts', []):
        name = record.get('filename')
        if name not in known or name in seen:
            raise ValueError(f'artifact list: {name}')
        seen.add(name)
        if (record.get('platform'), record.get('architecture'), record.get('kind')) != known[name]:
            raise ValueError(f'artifact metadata: {name}')
        path = artifact_path(name, dist, portable).resolve(strict=True)
        actual = file_metadata(path)
        if any(record.get(field) != value for field, value in actual.items()):
            raise ValueError(f'artifact size or checksum: {name}')
        if inspect and archive_architecture(path, record['kind'], manifest['version']) != record['architecture']:
            raise ValueError(f'artifact architecture: {name}')
    if seen != set(known):
        raise ValueError('missing artifacts')
    return {'format':'VLSI.release-verification/1','version':manifest['version'],'revision':manifest['revision'],
            'artifacts':len(seen),'inspectedArchitectures':inspect,'manifest':manifest}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('create','verify'))
    parser.add_argument('--manifest', type=Path, default=ROOT/'dist/RELEASE-MANIFEST.json')
    parser.add_argument('--dist', type=Path, default=ROOT/'dist')
    parser.add_argument('--portable', type=Path, default=ROOT/'ICECREM-portable.zip')
    parser.add_argument('--report', type=Path)
    parser.add_argument('--inspect', action='store_true')
    args = parser.parse_args()
    if args.action=='create':
        manifest=create(args.dist,args.portable)
        args.manifest.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
    else:
        manifest=json.loads(args.manifest.read_bytes())
    report=verify(manifest,args.dist,args.portable,inspect=args.inspect)
    if args.report:
        args.report.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    print(f"Verified {report['artifacts']} package checksums for {report['version']} ({report['revision'][:12]})")


if __name__=='__main__':
    main()
