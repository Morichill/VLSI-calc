"""Replay local ICECREM 4.3 comparisons without regenerating reference fixtures."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import time


ROOT = Path(__file__).resolve().parents[1]
GROUPS = {
    'routes': ('historical', 'experimental_profiles', 'reference_limits', 'htii_route', 'oxidation_constraints'),
    'electrical': ('electrical',),
    'parser': ('reader', 'writer', 'macro_records', 'macoff'),
    'watcom': ('fortran', 'status_records', 'status_lists'),
    'windows': ('windows', 'doc_window', 'print_window', 'binary_archive'),
    'print': ('print_device', 'print', 'print_job', 'print_viewport', 'print_message', 'vector', 'plotter_sheet', 'plotter_gdi'),
}


def check(name, timeout):
    start = time.monotonic()
    # These probes use assertions to compare raw words and original call traces.
    env = dict(os.environ, PYTHONOPTIMIZE='0', PYTHONUTF8='1')
    try:
        result = subprocess.run([sys.executable, f'tools/verify_{name}.py'],
                                cwd=ROOT, timeout=timeout, env=env)
        status = 'passed' if result.returncode == 0 else 'failed'
    except subprocess.TimeoutExpired:
        status = 'timeout'
    return dict(check=name, status=status, seconds=round(time.monotonic() - start, 3))


def run(groups, timeout):
    probes = [name for group in groups for name in GROUPS[group]]
    results = []
    for i, name in enumerate(probes, 1):
        print(f'[{i}/{len(probes)}] {name}', flush=True)
        result = check(name, timeout)
        print(name, result['status'], flush=True)
        results.append(result)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--group', choices=GROUPS, action='append', help='Repeat to select groups')
    parser.add_argument('--timeout', type=int, default=600, help='Seconds per probe')
    parser.add_argument('--report', type=Path, help='Write a new JSON file with no local paths or input data')
    args = parser.parse_args()
    if args.timeout <= 0:
        parser.error('Timeout must be positive')
    if args.report and args.report.exists():
        parser.error('The report already exists')
    original = ROOT / 'Icecrem/icecrem.exe'
    if not original.is_file():
        parser.error('Missing local Icecrem/icecrem.exe. For offline regression tests run tests/clean_build.py.')
    groups = list(dict.fromkeys(args.group or GROUPS))
    # lift.py may write CRLF on Windows. Compare the same text as in the repository.
    kernel = (ROOT / 'src/kernel.js').read_text('utf8').encode('utf8')
    report = dict(format='VLSI.icecrem-checks/1', groups=groups,
                  originalSHA256=hashlib.sha256(original.read_bytes()).hexdigest(),
                  kernelTextSHA256=hashlib.sha256(kernel).hexdigest(),
                  htmlSHA256=hashlib.sha256((ROOT / 'ICECREM.html').read_bytes()).hexdigest())
    report['results'] = run(groups, args.timeout)
    failed = [row['check'] for row in report['results'] if row['status'] != 'passed']
    if args.report:
        with args.report.open('x', encoding='utf8', newline='\n') as stream:
            json.dump(report, stream, indent=2)
            stream.write('\n')
    if failed:
        raise SystemExit('Unsuccessful probes: ' + ', '.join(failed))
    print(len(report['results']), 'ICECREM comparisons passed')


if __name__ == '__main__':
    main()
