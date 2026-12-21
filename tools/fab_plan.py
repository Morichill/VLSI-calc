"""Compile the BSU fabrication programme. Python 3.10+, no third-party packages."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'roadmap' / 'fab'
START = 7501
END = 22500


def groups(name):
    parts = (ROOT / name).read_text(encoding='utf8').split('# ')[1:]
    if len(parts) != 10:
        raise ValueError(name)
    return [part.strip().splitlines() for part in parts]


def catalog():
    waves = []
    for i, (objects, tasks) in enumerate(zip(groups('objects.txt'), groups('tasks.txt'), strict=True)):
        if len(objects) != 11 or len(tasks) != 16 or int(tasks[0]) != i + 1:
            raise ValueError(objects[0])
        pairs = [line.split('|') for line in tasks[1:]]
        modules = []
        for j in range(1, 11, 2):
            name, method, control, feature = objects[j].split('|')
            cases = [item.split('=') for item in objects[j+1].split(';')]
            if len(cases) != 10 or any(len(c) != 2 or not all(c) for c in cases):
                raise ValueError(name)
            modules.append(dict(name=name, method=method, control=control, feature=feature, cases=cases))
        waves.append(dict(title=objects[0], modules=modules, pairs=pairs))
    return waves


def steps(waves, done):
    number = START
    for wave in waves:
        for module in wave['modules']:
            for case, metric in module['cases']:
                for feature, check in wave['pairs']:
                    feature = feature.format(**module, metric=metric)
                    check = check.format(**module, metric=metric)
                    for test, action in enumerate((feature, check)):
                        yield dict(id=number, wave=wave['title'], section=module['name'],
                                   topic=case, metric=metric, model=module['method'],
                                   kind='test' if test else 'feature', action=action,
                                   requires=number-1 if test else None,
                                   acceptance=check, evidence=done.get(str(number), ''),
                                   status='completed' if str(number) in done else 'proposed')
                        number += 1


def render(waves, done):
    rows = list(steps(waves, done))
    if [r['id'] for r in rows] != list(range(START, END+1)):
        raise ValueError('Numbering')
    if len({(r['section'],r['topic'],r['action']) for r in rows}) != len(rows):
        raise ValueError('Duplicate task')
    if any(not v.strip() or str(int(k)) != k or not START <= int(k) <= END for k,v in done.items()):
        raise ValueError('Invalid evidence')
    if any(r['kind']=='test' and r['evidence'] and str(r['requires']) not in done for r in rows):
        raise ValueError('Missing prerequisite')
    for i, wave in enumerate(waves):
        part = rows[i*1500:(i+1)*1500]
        lines = [f"# {part[0]['id']}–{part[-1]['id']} · {wave['title']}", '',
                 '[Все этапы](README.md) · Нечётные номера обозначают функции, чётные — их автоматические проверки. Каждая пара относится к указанному объекту и его контрольной величине.', '']
        for j, mod in enumerate(wave['modules']):
            lines += [f"## {mod['name']}", '', 'Метод — '+mod['method']+'. '+mod['control']+'.', '']
            for k, (case, metric) in enumerate(mod['cases']):
                pos = j*300+k*30
                lines += [f"### {case} · {metric}", '']
                for row in part[pos:pos+30]:
                    state='x' if row['evidence'] else ' '
                    desc=('Автотест · ' if row['kind']=='test' else '')+row['action']
                    proof=' · '+row['evidence'] if row['evidence'] else ''
                    lines.append(f"- [{state}] {row['id']} {desc}{proof}")
                lines.append('')
        yield f'{i+1:02}.md', '\n'.join(lines)
    data = json.dumps(dict(waves=waves,done=done),ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    yield 'BSU-22500.html', (ROOT/'template.html').read_text(encoding='utf8').replace('/*CATALOG*/',data)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--json',type=Path,help='Export all 15000 records')
    args=parser.parse_args()
    waves=catalog()
    done=json.loads((ROOT/'completed.json').read_bytes())
    for name, text in render(waves,done):
        path=ROOT/name
        if not path.exists() or path.read_bytes()!=text.encode():
            if args.check:
                raise SystemExit('Out of date: '+name)
            path.write_bytes(text.encode())
    if args.json:
        with args.json.open('x',encoding='utf8',newline='\n') as out:
            json.dump(list(steps(waves,done)),out,ensure_ascii=False,indent=1)
    print(f'{START}–{END} · {len(done)}/15000')


if __name__ == '__main__':
    main()
