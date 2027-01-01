from pathlib import Path
import json
from statistics import median

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np

root=Path(__file__).resolve().parent
modes=['control','window','lock']
labels=['Окно без действий','Скрытие и показ','Блокировка']
colors=['#2f5574','#176c80','#a34a15']
files=[['auto-07487.jsonl','auto-07488.jsonl'],['software-07487.jsonl','software-07488.jsonl']]
fig,axes=plt.subplots(2,2,figsize=(11,6),sharex=True,sharey=True,layout='constrained')
fig.set_facecolor('#ffffff')
for i,name in enumerate(['Аппаратная графика','Программная графика']):
    for j,version in enumerate(['0.74.87','0.74.88']):
        data=[json.loads(line) for line in (root/files[i][j]).read_text('utf8').splitlines()]
        ax=axes[i,j]
        for k,mode in enumerate(modes):
            rows=[w['cpu'] for tr in data if tr.get('mode')==mode for w in tr['intervals']
                  if 3<=w['second']<=6 and 'cpu' in w]
            assert len(rows)>=20
            positions=k + np.linspace(-.24,.24,len(rows))
            ax.scatter(positions,sorted(rows),s=16,color=colors[k],alpha=.62,zorder=3)
            ax.hlines(median(rows),k-.29,k+.29,color=colors[k],linewidth=3,zorder=4)
        ax.axhline(5,color='#5d6673',ls=(0,(4,4)),linewidth=.9,zorder=2)
        ax.set_title(f'{version} · {name}',fontsize=12,weight='semibold',loc='left',pad=10)
        ax.set_xlim(-.48,2.48)
        ax.set_ylim(-.9,29)
        ax.spines[['top','right']].set_visible(False)
        ax.spines[['bottom','left']].set_color('#c3cdd5')
        ax.set_xticks(range(3),labels,fontsize=9)
        ax.grid(axis='y',color='#dce4ea',zorder=0)
fig.suptitle('Загрузка ЦП при изменении состояния окна Studio',fontsize=17,weight='bold',x=.012,ha='left')
fig.supylabel('Проценты одного логического ядра',fontsize=11)
fig.savefig(root/'lock-cpu-07488.png',dpi=150)
