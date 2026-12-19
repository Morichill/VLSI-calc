"""Compile the second BSU programme without changing completion of steps 1–1500."""
import json
from pathlib import Path

root=Path(__file__).resolve().parents[1]/'roadmap'
def save(name,text):
    (root/name).write_bytes(text.encode('utf8'))

lines=iter((root/'next.txt').read_text(encoding='utf8').splitlines())
waves,steps,groups=[],[],[]
md=['# БГУ · предложения 1501–7500','',
    'Все пункты предложены для разработки. Каждая тема объединяет десять работ. '
    'Внутри раздела сравниваются разные объекты по общей методике. '
    'Для закрытия пункта приложите проверяемый результат и ссылку на тест, данные или протокол.','']
for title in lines:
    if title.startswith('# '):
        wave=title[2:]
        waves.append(wave)
        md+=['## '+wave,'']
        continue
    topics,actions=next(lines).split('|'),next(lines).split('|')
    assert len(set(topics))==20 and len(set(actions))==10,title
    md+=['### '+title,'']
    groups.append([wave,title,topics,actions])
    for topic in topics:
        md+=['#### '+topic,'']
        for action in actions:
            number=1501+len(steps)
            steps.append(dict(id=number,wave=wave,section=title,topic=topic,action=f"{topic} · {action}",status='proposed'))
            md.append(f'- [ ] {number} {action}')
        md.append('')
assert len(waves)==6 and len(groups)==30 and len(steps)==6000
assert len({s['action'] for s in steps})==6000
save('1501-7500.md','\n'.join(md))
save('next.json',json.dumps(steps,ensure_ascii=False,indent=1)+'\n')
data=json.dumps(groups,ensure_ascii=False).replace('<','\\u003c')
save('BSU-7500.html',(root/'next.html').read_text(encoding='utf8').replace('/*DATA*/',data))
print('BSU 1501–7500,',len(steps),'proposals')
