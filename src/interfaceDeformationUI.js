'use strict';

function interfaceDeformationOverlay({originalPoints,mesh}){
 const t=labText;
 const project=points=>points.map(([x,y,z])=>[x+.42*y,z+.25*y]);
 const before=project(originalPoints),after=project(mesh.points);
 const combined=before.concat(after),xs=combined.map(p=>p[0]),ys=combined.map(p=>p[1]);
 const x0=Math.min(...xs),y0=Math.min(...ys),width=Math.max(...xs)-x0,height=Math.max(...ys)-y0;
 const zoom=Math.min(560/(width||1),240/(height||1));
 const x=v=>300+(v-x0-width/2)*zoom,y=v=>140-(v-y0-height/2)*zoom;
 const draw=(positions,id,color,dash='')=>'<g id="'+id+'" stroke="'+color+'" stroke-width="1.7" fill="none" '+dash+'>'+
  mesh.triangles.map(triangle=>'<polygon points="'+triangle.map(i=>{
   const [u,v]=positions[i];
   return x(u).toFixed(3)+','+y(v).toFixed(3);
  }).join(' ')+'"/>').join('')+'</g>';
 const label=t('Наложение исходной и деформированной сеток|Original and deformed mesh overlay|原始网格与变形网格叠加');
 return '<h4>'+label+'</h4><div>'+t('Синяя пунктирная · исходная|Blue dashed · original|蓝色虚线 · 原始')+' · '+
  t('Оранжевая · деформированная|Orange · deformed|橙色 · 变形')+'</div>'+
  '<svg id="interfaceDeformationOverlay" role="img" aria-label="'+label+'" viewBox="0 0 600 280" width="100%" style="max-height:300px">'+
  draw(before,'interfaceOriginal','#1858a5','stroke-dasharray="6 4"')+draw(after,'interfaceDeformed','#c2471b')+'</svg>';
}

researchLab({
 name:'interfaceDeformation',title:'Деформация интерфейсов|Interface deformation|界面变形',
 hint:'Перенос узловых перемещений на геометрию чувствительной области.|Transfer nodal displacements to the sensitive region mesh.|将节点位移传递到敏感区域网格。',
 fields:[['spec','Поверхность и сетка · JSON|Surface and mesh · JSON|表面与网格 · JSON',/*INTERFACE_DEFORMATION_EXAMPLE*/'']],
 file:'spec',
 run:({spec})=>({...solveInterfaceDeformation(spec),input:undefined}),
 view(result){
  const t=labText;
  const rows=result.rows.map(row=>({
   [t('Узлы|Nodes|节点')]:row.a+' → '+row.b,
   [t('До · мкм|Before · µm|变形前 · µm')]:row.beforeUm,
   [t('После · мкм|After · µm|变形后 · µm')]:row.afterUm
  }));
  return '<div id="interfaceDeformationSummary">'+labMetrics({
   [t('Узлы|Nodes|节点')]:result.mesh.points.length,
   [t('Макс. перемещение · мкм|Maximum displacement · µm|最大位移 · µm')]:result.maximumDisplacementUm,
   [t('Макс. изменение толщины · мкм|Maximum thickness change · µm|最大厚度变化 · µm')]:result.maximumThicknessChangeUm
  })+'</div>'+interfaceDeformationOverlay(result)+'<div id="interfaceDeformationThickness">'+rsTable(rows)+'</div>';
 }
});
