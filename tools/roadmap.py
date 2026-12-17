"""Build the offline roadmap and plain text edition. No third-party dependencies."""
import json
from pathlib import Path
base=Path(__file__).resolve().parents[1]
root=base/'roadmap'
def read(name):
    return (root/name).read_text(encoding='utf-8-sig').strip()
def groups(name):
    return [part.strip().splitlines() for part in read(name).split('#') if part.strip()]
sources={}
for line in read('sources.txt').splitlines():
    k,name,url,feature,proposal,limit=line.split('|')
    assert k not in sources
    sources[k]=dict(name=name,url=url,feature=feature,proposal=proposal,limit=limit)
topics=groups('topics.txt')
actions=groups('actions.txt')
assert len(topics)==len(actions)==15
# Package order within releases. IDs remain stable in the text and web editions.
pilot=[1,2,3,4,5,6,9,11,12,13,14,15,20,31,131]
first=[7,8,10,18,19,21,22,25,28,29,30,32,37,38,40,41,42,43,45,47,51,52,53,54,60,
       61,62,64,65,67,68,69,71,72,73,74,79,101,102,103,104,111,112,114,132,133,134,135,136,140,141,142,143,144,149,150]
advanced=[24,26,27,17,39,49,57,58,77,84,88,94,98,107,110,116,118,119,*range(121,131),148]
second=[j for j in range(1,151) if j not in [*pilot,*first,*advanced]]
waves=[pilot,first,second,advanced]
assert sorted(sum(waves,[]))==list(range(1,151))
road=[]
sections=[]
labels=['Редактор и графики','Физика 1D и практикум','Технология и приборы','Связанные модели и 3D']
for i,(tasks,verbs) in enumerate(zip(topics,actions),1):
    title,owner,links,goal=tasks[0].split('|')
    keys=links.split()
    assert all(k in sources for k in keys)
    assert len(tasks)==len(verbs)==11 and verbs[0]==str(i)
    sections.append(dict(title=title,owner=owner,links=keys,goal=goal))
    for j,line in enumerate(tasks[1:]):
        pkg=(i-1)*10+j+1
        title,check=line.split('|')
        wave=next(k for k,v in enumerate(waves) if pkg in v)
        items=verbs[j+1].split(';')
        assert len(items)==10, title
        for t,action in enumerate(items):
            idx=len(road)+1
            road.append(dict(id=idx,package=pkg,section=i,wave=wave,step=t+1,action=action,
                t=title,ok=check,before=idx-1 if t else None))
assert len(road)==len({r['action'] for r in road})==1500
assert all(r['id']==j+1 and r['id']==10*(r['package']-1)+r['step'] for j,r in enumerate(road))
completed=json.loads(read('completed.json'))
for r in road:
    r['evidence']=completed.get(str(r['package']),'')
    r['status']='yes' if r['evidence'] else 'no'
done=sum(r['status']=='yes' for r in road)
intro="""Это предложения по развитию VLSI Studio для обучения и исследований в Белорусском государственном университете. План не согласован с БГУ. Каждый номер обозначает функцию программы или расширение уже имеющейся возможности ICECREM. Организационные работы и закупки в нумерацию не входят.

Разделы 01–03 охватывают интерфейс, визуализацию и ядро. 04–05 посвящены материалам и химии. 06–10 описывают технологический маршрут. 11–13 связывают его с приборной физикой. 14–15 нужны для обработки экспериментов, практикума и интеграции с RFEStudio.

В каждой группе десять конкретных изменений и общий сценарий приёмки. Четыре очереди и порядок внутри группы предложены для планирования. Трудоёмкость у пунктов разная. Связанные задачи можно объединять. Режим 4.3 остаётся отдельной контрольной точкой. Для новых материалов и моделей нужны источники коэффициентов, диапазоны применимости и независимые измерения. Синтетические тесты проверяют алгоритм, но сами по себе не обосновывают научный вывод. Ссылки на аналоги даны для ориентира по направлению и не приписывают каждому продукту все функции раздела."""
md=['# VLSI Studio для БГУ · 1500 функций программы',f'Выполнено {done} из 1500.',intro,'## Очередь внедрения']
for label,wave in zip(labels,waves):
    md.extend(['### '+label+f' · {10*len(wave)} шагов',
     '\n'.join(f"- {p*10-9:04d}–{p*10:04d} · {road[(p-1)*10]['t']}" for p in wave)])
md.append('## Работы по направлениям')
for r in road:
    s=sections[r['section']-1]
    if r['id']%100==1:
        md.append(f"## {r['section']:02d}. {s['title']}\n\n{s['goal']}. Компонент — {s['owner'].lower()}.")
        md.append('Ориентиры — '+', '.join(f"[{sources[k]['name']}]({sources[k]['url']})" for k in s['links'])+'.')
    if r['step']==1:
        md.append(f"### {r['package']:03d}. {r['t']} · {labels[r['wave']]}\n\nПроверка группы — {r['ok'][0].lower()+r['ok'][1:]}.")
        if r['evidence']:
            md.append('Проверка реализации · '+r['evidence'])
        md.append('| № | Что добавить в программу | Статус |\n|---|---|---|')
    md[-1]+=f"\n| {r['id']:04d} | {r['action']} | {'✓ Готово' if r['status']=='yes' else 'Открыт'} |"
def save(path,text):
    path.write_text(text+'\n',encoding='utf8')
save(root/'1500.md','\n\n'.join(md))
refs=['# Аналоги и ориентиры для БГУ',
      'Обзор от 17 декабря 2026 года. Функции проверялись по опубликованным описаниям. Очный сравнительный тест коммерческих продуктов не проводился. Выбор инструментов для установки в университете потребует отдельного решения.',
      '## Что взять в первую очередь',
      'Для практикума стоит сохранить быстрый автономный расчёт ICECREM и добавить короткие задачи с предсказанием результата, как у BYU. Для проверки численных моделей приоритетнее сравнение с аналитикой и независимыми FiPy и DEVSIM. Следующим этапом стоит освоить управляемые серии и оценку неопределённости. Многомерную геометрию и связь с RFEStudio имеет смысл вводить после согласования единиц, осей и тестовых структур.']
for k,s in sources.items():
    numbers=', '.join(str(i+1) for i,t in enumerate(sections) if k in t['links'])
    refs.extend([f"## [{s['name']}]({s['url']})",s['feature'],f"**Предложение для БГУ.** {s['proposal']}",s['limit']+f" Направления плана — {numbers}."])
save(root/'COMPARISON.md','\n\n'.join(refs))
data=dict(intro=intro,sources=sources,sections=sections,waves=waves,labels=labels,road=road)
save(root/'plan.json',json.dumps(data,ensure_ascii=False,indent=1))
save(root/'BSU-1500.html',read('template.html').replace('/*PLAN*/',json.dumps(data,ensure_ascii=False).replace('<',r'\u003c')))
print('Steps:',len(road),'Waves:',[len(w)*10 for w in waves],'Sources:',len(sources))
