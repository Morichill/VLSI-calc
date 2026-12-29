'use strict';
researchLab({
 name:'meshAssembly',title:'Согласованное представление сеток|Mesh assembly|网格拼接',
 hint:'Тетраэдры и призмы. Укажите общие узлы в порядке Gmsh с 1. Нормаль грани направлена из первого материала. Исправьте ошибки перед экспортом.|Tetrahedra and prisms. Use shared node IDs in Gmsh order from 1. Face normals point out of the first material. Resolve issues before export.|四面体和棱柱。按 Gmsh 顺序从 1 开始共享节点编号。面法向指向第一种材料的外部。导出前请修正错误。',
 fields:[['spec','Области и грани · JSON|Regions and faces · JSON|区域与面 · JSON',/*MESH_ASSEMBLY_EXAMPLE*/'']],
 file:'spec',
 run:({spec})=>({...checkMeshAssembly(spec),input:undefined}),
 view(r){
  const t=labText,labels={
   ok:'OK',inverted:'Инверсия|Inverted|反转',degenerate:'Вырождение|Degenerate|退化',duplicate:'Дубликат|Duplicate|重复',
   gap:'Разрыв границы|Boundary gap|边界缺口',orphan:'Нет ячейки|Orphan face|孤立面',repeated:'Повтор грани|Repeated face|重复面',
   nonmanifold:'Более двух соседей|Nonmanifold|非流形',mismatch:'Не совпадают области|Region mismatch|区域不匹配',
   orientation:'Ориентация соседей|Neighbor orientation|相邻面方向',winding:'Обход грани|Face winding|面绕序'
  };
  const cell=t('Ячейка|Cell|单元'),volume='V · '+r.volumeUnit,material=t('Материал|Material|材料');
  const names=new Map(r.conditions.materials.map(m=>[m.tag,m.name]));
  const bad=r.rows.filter(c=>c.status!=='ok');
  const cells=(bad.length?bad:r.rows).map(c=>({[cell]:c.cell,[material]:names.get(c.material),
   [t('Тип|Type|类型')]:c.type,[volume]:c.volume,'min J':c.minimumJacobian,[t('Проверка|Check|检查')]:t(labels[c.status])}));
  const problems=r.issues.map(p=>({[t('Граница|Boundary|边界')]:t(labels[p.kind]),[t('Узлы|Nodes|节点')]:p.vertices,[cell]:p.cells||'—'}));
  return '<div id="meshAssemblySummary">'+labMetrics({
   [t('Смежных пар|Adjacent pairs|相邻对')]:r.adjacent,[t('Проблемных ячеек|Bad cells|问题单元')]:bad.length,
   [t('Ошибок границ|Boundary errors|边界错误')]:problems.length,[volume]:r.totalVolume
  })+'</div><button id="assemblyExport" '+(r.valid?'':'disabled')+'>Gmsh ↓</button> '+
   (r.valid?t('Проверка пройдена|Checks passed|检查通过'):t('Экспорт заблокирован|Export blocked|禁止导出'))+
   '<div id="assemblyCells">'+rsTable(cells,cells.length)+'</div><div id="assemblyIssues">'+rsTable(problems,problems.length)+'</div>';
 },
 mount(r){$('assemblyExport').onclick=()=>download('assembly.msh',assemblyMSH(r))}
});
