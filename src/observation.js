'use strict';
// A field record never certifies a roadmap entry. Keep measurement columns
// empty on export so model predictions cannot be mistaken for observations.
function observationPanel(r,light){
 const t=labText,p=r.input,index=Number(p.mode),id=(light?5110:5310)+index*10;
 const title=(light?psModes:etDevices)[index].name;
 const axis=light?r.rows.map(row=>row.nm):r.cooling.map(row=>row[0]);
 const raw=labNumericLines(p.data,2);
 const info=light?'λ (nm), EQE (0…1)':'t (µs), T (K)';
 const metric=light?'RMSE (EQE)':'|Δτ| (µs)';
 const score=light?r.rmse:r.delta===null?null:Math.abs(r.delta);
 const complete=light?new Set(raw.map(row=>row[0])).size>=3:raw.length>=3&&score!==null;
 const panel=document.createElement('section');
 panel.id='obsPanel';
 panel.innerHTML='<h3>'+id+' · '+esc(t(title))+'</h3><div class="measureTools"><button id="obsBlank">'+t('Шаблон CSV|CSV template|CSV 模板')+' ↓</button><b>'+info+'</b><span>N = '+raw.length+'</span></div>'+
 '<small>'+t('Заполните второй столбец измерениями без заголовка. Загрузите CSV в поле данных выше. Замена образца очищает данные.|Fill the second column with readings, no header. Load the CSV above. Changing sample clears readings.|第二列填写实测值，不要表头。请在上方导入 CSV。切换样品会清空数据。')+'</small>'+
 (light?'':labMetrics({'τ (µs)':r.tau,[t('По узлам графика, мкс|Chart interpolation, µs|曲线插值，µs')]:r.sampledTau}))+
 '<div class="labGrid"><label>'+t('Образец|Sample|样品')+' <input id="obsSample" maxlength="96"></label><label>'+t('Прибор|Instrument|仪器')+' <input id="obsDevice" maxlength="96"></label><label>'+t('Дата опыта|Test date|实验日期')+' <input id="obsDate" type="date"></label><label>'+metric+' ≤ <input id="obsLimit" type="number" step="any" min="0"></label></div>'+
 '<div class="measureTools"><button id="obsSave" disabled>'+t('Протокол сверки|Comparison record|比对记录')+' JSON ↓</button><span id="obsState" role="status"></span></div>';
 $('sheetResult').prepend(panel);
 const update=()=>{
  const ready=complete&&$('obsSample').value.trim()&&$('obsDevice').value.trim()&&$('obsDate').value&&$('obsLimit').valueAsNumber>=0;
  $('obsSave').disabled=!ready;
  $('obsState').textContent=!complete?(light?t('Нужны три разные длины волны.|Three distinct wavelengths required.|需要三个不同波长。'):t('Нужны ≥3 точки и пересечение 1/e для обеих кривых.|Need ≥3 points and a 1/e crossing on both curves.|需要至少三点且两条曲线均经过 1/e。')):
   !ready?t('Заполните реквизиты и допуск.|Enter metadata and tolerance.|填写信息和容差。'):
   metric+' = '+labNumber(score)+' · '+(score<=$('obsLimit').valueAsNumber?t('В допуске|Within tolerance|符合容差'):t('Вне допуска|Out of tolerance|超出容差'));
 };
 panel.oninput=e=>{e.stopPropagation();update()};
 $('obsBlank').onclick=()=>download(id+(light?'-nm-EQE.csv':'-us-K.csv'),axis.map(v=>v+',').join('\n')+'\n','text/csv');
 $('obsSave').onclick=()=>{
  update();if($('obsSave').disabled)return;
  const limit=$('obsLimit').valueAsNumber;
  const record={format:'VLSI-observation/1',id,title,sample:$('obsSample').value.trim(),instrument:$('obsDevice').value.trim(),
   date:$('obsDate').value,units:info,source:'user-supplied',input:p,comparison:r.comparison,metric,score,limit,within:score<=limit,
   ...(light?{bias:trSum(r.comparison.map(v=>v.residual))/raw.length,span_nm:[r.comparison[0].nm,r.comparison.at(-1).nm]}:
    {model_us:r.tau,observed_us:r.observed,delta_us:r.delta,ambient_K:p.T})};
  download('observation-'+id+'.json',JSON.stringify(record,null,2),'application/json');
 };
 update();
}
