'use strict';

const lessonComparisonTitle='Сравнение моделей на занятии|Compare teaching models|课堂模型比较';

function lessonComparisonAxes(r){
 const {axis,observable}=r.conditions,a=r.models.a,t=labText;
 const axisName=label=>label.slice(0,label.lastIndexOf('(')).trim()||label;
 return {x:{label:axis.quantity==='time'?t('Время|Time|时间'):axisName(a.xLabel),unit:axis.unit},
  y:{label:observable.quantity==='film-thickness'?t('Толщина плёнки|Film thickness|膜厚'):axisName(a.yLabel),unit:observable.unit}};
}

function lessonComparisonView(r){
 const t=labText,{axis,observable,tolerance,source}=r.conditions,{range,summary,models}=r;
 const span=(lo,hi)=>labNumber(lo)+' … '+labNumber(hi)+' '+axis.unit;
 const metrics=labMetrics({
  [t('Источник|Source|来源')]:source.id+' · '+source.revision,
  [t('Запрошенный диапазон|Requested range|请求范围')]:span(axis.start,axis.end),
  [t('Общая сетка|Shared grid|共享网格')]:span(range.start,range.end),
  [t('Допуск Δ|Tolerance Δ|容差 Δ')]:labNumber(tolerance)+' '+observable.unit,
  [t('Узлы в допуске|Nodes within tolerance|容差内节点')]:summary.matching,
  [t('Узлы вне допуска|Nodes outside tolerance|容差外节点')]:summary.differing,
  ['max |Δ| · '+observable.unit]:summary.maxAbsolute
 });
 const modelTable=rsTable(Object.entries(models).map(([key,part])=>({
  [t('Модель|Model|模型')]:key.toUpperCase()+' · '+t(part.title),
  [t('Условия|Conditions|条件')]:part.fixed,
  [t('Свой диапазон|Native range|原始范围')]:labNumber(part.min)+' … '+labNumber(part.max)+' '+part.xUnit,
  [t('Выход модели|Model output|模型输出')]:part.yLabel
 })),2);
 const axes=lessonComparisonAxes(r);
 const chart=labPlot(r.rows,'x',[['a','A'],['b','B']],axes.x.label+' · '+axis.unit,axes.y.label+' · '+observable.unit,NaN);
 const within=t('В допуске|Within tolerance|容差内'),outside=t('Вне допуска|Outside tolerance|容差外');
 const regions='<div id="lessonComparisonBands" role="img" aria-label="'+
  esc(t('Совпадение по узлам сетки|Agreement at grid nodes|网格节点一致性'))+'" style="display:flex;gap:2px;height:12px;margin:6px 0">'+
  r.regions.map(b=>'<span data-within="'+b.within+'" data-from="'+b.from+'" data-to="'+b.to+'" style="flex:'+b.points+
   ';background:'+(b.within?'#00796f':'#bd590b')+'" title="'+esc((b.within?within:outside)+' · '+span(b.from,b.to))+'"></span>').join('')+'</div>';
 const regionTable=r.regions.length?rsTable(r.regions.map(b=>({
  [t('Узлы от и до|First and last nodes|首末节点')]:span(b.from,b.to),
  [t('Число узлов|Nodes|节点数')]:b.points,[t('Разность B − A|Difference B − A|差值 B − A')]:b.within?within:outside
 })),r.regions.length):'';
 return '<div id="lessonComparisonSummary" data-start="'+range.start+'" data-end="'+range.end+'" data-matching="'+summary.matching+
  '" data-differing="'+summary.differing+'" data-max-delta="'+summary.maxAbsolute+'">'+metrics+'</div>'+modelTable+
  (range.clipped?'<p role="status">'+t('Расчёт ограничен общей областью моделей.|Calculation is limited to the shared domain.|计算仅限于模型的共同范围。')+'</p>':'')+
  '<div id="lessonComparisonPlot">'+chart+'</div>'+
  '<h3>'+t('Области совпадения по узлам|Agreement regions at grid nodes|网格节点的一致区段')+'</h3>'+regions+
  '<small>'+esc(within)+' · '+esc(outside)+'</small>'+regionTable;
}

function saveLessonComparison(r){
 const t=labText,title=t(lessonComparisonTitle);
 const payload=JSON.stringify(r,null,2).replace(/</g,'\\u003c');
 const table=rsTable(r.rows.map(({x,a,b,delta,within})=>({
  [t('Параметр|Parameter|参数')+' · '+r.conditions.axis.unit]:x,
  ['A · '+r.conditions.observable.unit]:a,['B · '+r.conditions.observable.unit]:b,
  ['Δ · '+r.conditions.observable.unit]:delta,
  [t('В допуске|Within tolerance|容差内')]:within?t('Да|Yes|是'):t('Нет|No|否')
 })),r.rows.length);
 const html='<!doctype html><html lang="'+['ru','en','zh'][lang]+'"><meta charset="utf-8"><title>'+esc(title)+
  '</title><style>body{font:16px/1.5 system-ui;color:#162f48;max-width:980px;margin:2em auto;padding:0 1em}'+
  '.labMetrics{display:flex;flex-wrap:wrap;gap:14px}table{font-variant-numeric:tabular-nums}'+
  'th,td{padding:5px 8px}tbody tr:nth-child(even){background:#edf3f7}</style><main><h1>'+esc(title)+'</h1>'+
  lessonComparisonView(r)+'<h2>'+t('Точки общей сетки|Shared grid rows|共享网格数据')+'</h2>'+table+'</main>'+
  '<script type="application/json" id="lessonComparisonData">'+payload+'</scr'+'ipt></html>';
 download('lesson-model-comparison.html',html,'text/html');
}

function openLessonComparison(){
 const name='lessonComparison',t=labText;
 const example=JSON.parse(/*LESSON_COMPARISON_EXAMPLE*/'{}');
 let source=example.source,xUnit=example.axis.unit,yUnit=example.observable.unit;
 const modelOptions=lessonModels.map(([label],i)=>[String(i),label]);
 const unitOptions=unit=>lessonComparisonUnitOptions(unit).map(u=>[u,u]);
 const field=key=>$(name+'_'+key);
 const setOptions=(element,options,value)=>{
  element.innerHTML=options.map(([key,label])=>opt(key,t(label))).join('');
  element.value=options.some(([key])=>key===String(value))?value:options[0][0];
 };
 function resetModelSelectors(mode,other,axisUnit,valueUnit){
  const a=lessonComparisonDescriptor(mode);
  setOptions(field('b'),modelOptions.filter(([key])=>lessonComparisonMatch(a,lessonComparisonDescriptor(Number(key)))),other);
  setOptions(field('xUnit'),unitOptions(a.xUnit),axisUnit);
  setOptions(field('yUnit'),unitOptions(a.yUnit),valueUnit);
  xUnit=field('xUnit').value;yUnit=field('yUnit').value;
 }
 labSheet({
  name,title:lessonComparisonTitle,course:true,
  hint:'Выберите модели с общей наблюдаемой величиной. График строится на пересечении их диапазонов. Совпадение оценивается по узлам сетки.|Choose models with a shared observable. The plot uses the overlap of their domains. Agreement is assessed at sampled nodes.|选择具有共同观测量的模型。曲线使用其定义域的交集，按采样节点判定一致性。',
  fields:[
   ['a','Модель A|Model A|模型 A',modelOptions],['b','Модель B|Model B|模型 B',modelOptions],
   ['xUnit','Единица параметра|Parameter unit|参数单位',unitOptions(xUnit)],
   ['yUnit','Единица наблюдения|Observable unit|观测单位',unitOptions(yUnit)],
   ['start','Начало диапазона|Range start|区间起点',example.axis.start,-1e15,1e15],
   ['end','Конец диапазона|Range end|区间终点',example.axis.end,-1e15,1e15],
   ['intervals','Интервалы|Intervals|区间数',example.intervals,8,256],
   ['tolerance','Допуск B − A|Tolerance for B − A|B − A 容差',example.tolerance,0,1e15]
  ],
  run(p){
   const a=lessonComparisonDescriptor(Number(p.a));
   const input={format:lessonComparisonFormat,source,models:{a:a.mode,b:Number(p.b)},
    axis:{quantity:a.axis,unit:p.xUnit,start:p.start,end:p.end},observable:{quantity:a.observable,unit:p.yUnit},
    intervals:p.intervals,tolerance:p.tolerance};
   try{return {...solveLessonComparison(JSON.stringify(input)),input:undefined}}
   catch(error){
    if(error.message==='axis.overlap')throw new RangeError(t('Нет общей области внутри выбранного диапазона.|No shared domain in the selected range.|所选范围内无共同定义域。')+' '+error.message);
    throw error;
   }
  },
  view:r=>lessonComparisonView(r)+'<button id="lessonComparisonHTML">'+
   t('Страница отчёта HTML|HTML report page|HTML 报告页')+' ↓</button> <button id="lessonComparisonReadable">'+
   t('График для печати|Print-ready plot|打印图表')+'</button>',
  mount(r){
   $('lessonComparisonHTML').onclick=()=>saveLessonComparison(r);
   $('lessonComparisonReadable').onclick=()=>{
    const palette=[{color:'#174986',line:'solid',marker:'circle'},{color:'#855420',line:'dashed',marker:'square'}];
    const series=Object.entries(r.models).map(([id,model],i)=>({
     id,label:id.toUpperCase()+' · '+t(model.title).slice(0,44),role:'model',style:palette[i],
     points:r.rows.map(row=>[row.x,row[id]])
    }));
    openScientificGraph({format:scientificGraphFormat,source:r.conditions.source,title:t(lessonComparisonTitle),
     axes:lessonComparisonAxes(r),series,monochrome:true});
   };
  },
  setup({calculate,invalidate}){
   field('a').value=example.models.a;
   resetModelSelectors(example.models.a,example.models.b,xUnit,yUnit);
   field('a').onchange=()=>{
    const descriptor=lessonComparisonDescriptor(Number(field('a').value));
    resetModelSelectors(descriptor.mode,field('b').value,descriptor.xUnit,descriptor.yUnit);
    field('start').value=descriptor.min;field('end').value=descriptor.max;
   };
   field('xUnit').onchange=()=>{
    const next=field('xUnit').value,scale=lessonComparisonFactor(xUnit,next);
    for(const key of ['start','end'])if(Number.isFinite(field(key).valueAsNumber))field(key).value=field(key).valueAsNumber*scale;
    xUnit=next;
   };
   field('yUnit').onchange=()=>{
    const next=field('yUnit').value;
    if(Number.isFinite(field('tolerance').valueAsNumber))field('tolerance').value=field('tolerance').valueAsNumber*lessonComparisonFactor(yUnit,next);
    yUnit=next;
   };
   const open=document.createElement('input');open.type='file';open.accept='.json';open.id='lessonComparisonOpen';
   open.setAttribute('aria-label',t('Открыть сравнение JSON|Open comparison JSON|打开比较 JSON'));
   $('sheetRun').after(open);
   open.onchange=async()=>{
    const file=open.files[0];if(!file)return;
    try{
     if(file.size>lessonComparisonBytes)throw new RangeError('size');
     const data=readLessonComparison(await file.text());
     if(!open.isConnected||open.files[0]!==file)return;
     source=data.source;field('a').value=data.models.a;
     resetModelSelectors(data.models.a,data.models.b,data.axis.unit,data.observable.unit);
     field('start').value=data.axis.start;field('end').value=data.axis.end;
     field('intervals').value=data.intervals;field('tolerance').value=data.tolerance;
     calculate();
    }catch(error){
     if(!open.isConnected||open.files[0]!==file)return;
     invalidate();
     $('sheetError').textContent=t('Ошибка открытия сравнения|Cannot open comparison|无法打开比较')+' · '+error.message;
    }finally{
     if(open.isConnected&&open.files[0]===file)open.value='';
    }
   };
  }
 });
}

courseLab({name:'lessonComparison',title:lessonComparisonTitle,open:openLessonComparison});
