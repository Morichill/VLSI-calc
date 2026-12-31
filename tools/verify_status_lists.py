"""Compare abbreviated sequential READ statements with ICECREM 4.3 DLSTAT."""
import json
import subprocess

from verify_status_records import load_native, numbers


def main():
    test = ['node', 'tests/legacy_status.cjs']
    cases = json.loads(subprocess.check_output([*test, '--lists']))
    valid, invalid = cases['valid'], cases['invalid']
    studio = json.loads(subprocess.check_output(
        [*test, '--read'], input=json.dumps(valid).encode()))
    compared = 0
    for i, (text, actual) in enumerate(zip(valid, studio, strict=True), 1):
        expected = load_native(text.splitlines())
        assert actual == expected, f'list-directed input {i}'
        compared += len(numbers(expected))
    for i, text in enumerate(invalid, 1):
        try:
            load_native(text.splitlines())
        except AssertionError as error:
            assert str(error) == 'Watcom I/O error 0x1706 on unit 4', error
        else:
            raise AssertionError(f'Watcom accepted malformed record {i}')
    print(f'{len(valid)} STA lists, {compared} REAL*4 words matched, '
          f'{len(invalid)} native errors 0x1706')


if __name__ == '__main__':
    main()
