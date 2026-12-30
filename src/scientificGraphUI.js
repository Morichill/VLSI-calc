'use strict';

const scientificGraphLabels={
 reference:'Эталон|Reference|参考',model:'Модель|Model|模型',measurement:'Измерение|Measurement|测量',
 solid:'Сплошная|Solid|实线',dashed:'Штриховая|Dashed|虚线',dotted:'Точечная|Dotted|点线',dashDot:'Штрихпунктирная|Dash-dot|点划线',
 none:'Без маркера|No marker|无标记',circle:'Круг|Circle|圆',square:'Квадрат|Square|方形',triangle:'Треугольник|Triangle|三角形'
};

function openScientificGraph(input){
 const sheet=courseSheets.scientificGraphLab;
 const fields=sheet.fields.map(([key,label])=>[key,label,JSON.stringify(input,null,2)]);
 labSheet({...sheet,fields});
}

courseLab({
 name:'scientificGraph',title:'Читаемые научные графики|Readable scientific plots|易读科学图表',
 hint:'Проверьте подписи осей, линии и маркеры. В чёрно-белом SVG остаются все точки, единицы и легенда.|Check axis labels, lines and markers. The monochrome SVG retains all points, units and its legend.|检查轴标签、线型及标记。黑白 SVG 保留所有数据点、单位和图例。',
 fields:[['spec','Данные графика · JSON|Plot data · JSON|图表数据 · JSON',/*SCIENTIFIC_GRAPH_EXAMPLE*/'']],
 file:'spec',fileLimit:scientificGraphLimit,
 run({spec}){return {...readScientificGraph(spec),input:undefined}},
 view(r){
  const t=labText,byId=new Map(r.conditions.series.map(s=>[s.id,s.label]));
  const rows=r.conditions.series.map(({id,label,role,style})=>'<tr data-graph-series="'+id+'">'+
   '<td>'+esc(label)+'</td><td>'+t(scientificGraphLabels[role])+'</td><td>'+
   '<span style="display:inline-block;width:12px;height:12px;background:'+style.color+'"></span> '+style.color+'</td>'+
   '<td>'+t(scientificGraphLabels[style.line])+'</td><td>'+t(scientificGraphLabels[style.marker])+'</td></tr>').join('');
  const issues=r.issues.map(({code,series})=>'<li data-check="'+code+'">'+
   (code==='contrast'?t('Слабый контраст с белым фоном|Low contrast against white|白底对比度不足'):
    t('Совпадают линия и маркер|Identical line and marker|线型和标记相同'))+
   ' · '+esc(series.map(id=>byId.get(id)).join(' / '))+'</li>').join('');
  const status=issues?'<ul>'+issues+'</ul>':t('Серии различимы по линии или маркеру.|Series have distinct lines or markers.|各系列线型或标记不同。');
  return '<table id="scientificGraphLegend"><thead><tr>'+
   [t('Серия|Series|系列'),t('Назначение|Role|用途'),t('Цвет|Colour|颜色'),t('Линия|Line|线型'),t('Маркер|Marker|标记')]
    .map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table>'+
   '<div id="scientificGraphCheck" role="status" data-issues="'+r.issues.length+'">'+status+'</div>'+
   '<div class="measureTools"><label><input id="scientificGraphMono" type="checkbox"'+
   (r.conditions.monochrome?' checked':'')+'> '+t('Чёрно-белый режим|Monochrome|黑白模式')+
   '</label><button id="scientificGraphExport">SVG ↓</button></div><div id="scientificGraphPlot"></div>';
 },
 mount(r){
  const mode=$('scientificGraphMono');
  const render=()=>{
   r.conditions.monochrome=mode.checked;
   $('scientificGraphPlot').innerHTML=scientificGraphSVG(r);
  };
  mode.oninput=e=>{e.stopPropagation();render()};
  $('scientificGraphExport').onclick=()=>download(r.conditions.source.id+'.svg',scientificGraphSVG(r,mode.checked),'image/svg+xml');
  render();
 }
});
