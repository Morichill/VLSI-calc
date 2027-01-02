'use strict';
Object.assign(strings,{
 umodView:'Сверка UMOD|UMOD reference|UMOD 参考',
 umodHelp:'Значения из оригинального x86-кода при десяти концентрациях. По горизонтали показан порядок концентрации. Для каждого столбца приведена подвижность в см²/(В·с).|Original x86 results at ten concentrations. The horizontal axis is log₁₀ of concentration. Each model column shows mobility in cm²/(V·s).|原始 x86 代码在十个浓度下的结果。横轴为浓度的常用对数，各模型列显示迁移率，单位 cm²/(V·s)。'
});
function showMobility(){
  dialog(tr('umodView'),'<div class="scienceLab"><small>'+tr('umodHelp')+'</small><div class="measureTools"><select id="umodDopant">'+['B','P','As'].map(s=>opt(s,s)).join('')+'</select><button id="umodCSV">CSV ↓</button></div><div id="umodData" style="overflow:auto"></div></div>');
  function draw(){
    const dopant=$('umodDopant').value;
    const samples=legacyReference('umodSamples').filter(([a])=>a===dopant[0]);
    const ids=[...new Set(samples.map(v=>v[1]))],colors=['#0058a3','#dd6409','#047561','#ab3686','#6d53be','#6e5a1c'];
    const peak=Math.max(...samples.map(v=>v[3]));
    const rows=Array.from({length:10},(_,i)=>[10**(12+i),...ids.map(id=>samples.find(([a,m,p])=>m===id&&p===12+i)[3])]);
    const paths=ids.map((id,j)=>'<polyline stroke="'+colors[j]+'" fill="none" stroke-width="2" points="'+rows.map((r,i)=>(65+i*70)+','+(205-r[j+1]*180/peak)).join(' ')+'"/>').join('');
    $('umodData').innerHTML='<svg width="100%" viewBox="0 0 730 240"><path d="M60 25V205H700" stroke="#778396" fill="none"/><text x="4" y="26">'+fmt(peak,4)+'</text><text x="30" y="204">0</text>'+paths+rows.map((r,i)=>'<text x="'+(57+i*70)+'" y="225">'+(12+i)+'</text>').join('')+'</svg><table><thead><tr><th>cm⁻³</th>'+ids.map((id,j)=>'<th style="border-top:3px solid '+colors[j]+'">'+modelNames[id]+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((v,j)=>'<td>'+(j?fmt(v,7):exp(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    $('umodCSV').onclick=()=>download('UMOD-'+dopant+'.csv',[['N_cm-3',...ids.map(id=>modelNames[id])],...rows].map(r=>r.join(',')).join('\n'),'text/csv');
  }
  $('umodDopant').onchange=draw;draw();
}
