'use strict';

const keyboardLabels={
 workspace:'Рабочее окно|Workspace|工作区',sheet:'Лист расчёта|Calculation sheet|计算页',
 dialog:'Диалог|Dialog|对话框',saveProject:'Сохранить проект|Save project|保存项目',
 calculate:'Рассчитать|Calculate|计算',nextFocus:'Следующий элемент|Next control|下一个控件',
 previousFocus:'Предыдущий элемент|Previous control|上一个控件',input:'Поле ввода|Input field|输入字段',
 report:'Выгрузка результата|Result download|导出结果',tool:'Инструмент|Tool|工具'
};
const keyboardLabel=id=>keyboardLabels[id]?labText(keyboardLabels[id]):tr(id);

courseLab({
 name:'keyboardGuide',title:'Управление с клавиатуры|Keyboard operation|键盘操作',
 hint:'В таблице показаны действующие сочетания клавиш. Tab перемещает фокус по доступным элементам, Escape закрывает диалог.|The table lists active shortcuts. Tab moves through available controls and Escape closes the dialog.|此表显示当前快捷键。Tab 移动到可用控件，Escape 关闭对话框。',
 fields:[['spec','Памятка курса · JSON|Course reference · JSON|课程速查 · JSON',/*KEYBOARD_GUIDE_EXAMPLE*/'']],
 file:'spec',
 run({spec}){return {...keyboardTable(spec,access.keys),input:undefined}},
 view(r){
  const rows=r.rows.map(({scope,command,key})=>'<tr data-scope="'+scope+'" data-command="'+command+'">'+
   '<td>'+esc(keyboardLabel(scope))+'</td><td>'+esc(keyboardLabel(command))+'</td><td><kbd>'+
   esc(key.replace(/\b(?:Key|Digit)(?=[A-Z0-9])/g,''))+'</kbd></td></tr>').join('');
  const focus=r.conditions.focus.map(id=>'<li>'+esc(keyboardLabel(id))+'</li>').join('');
  const t=labText;
  return '<table id="keyboardGuideTable"><thead><tr>'+
   [t('Область|Scope|范围'),t('Действие|Action|操作'),t('Сочетание|Shortcut|快捷键')]
    .map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+rows+
   '</tbody></table><h3>'+t('Порядок фокуса на листе|Sheet focus order|计算页焦点顺序')+
   '</h3><ol id="keyboardGuideFocus">'+focus+'</ol>';
 }
});
