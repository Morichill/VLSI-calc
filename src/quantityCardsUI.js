'use strict';

courseLab({
 name:'quantityCards',title:'Трёхъязычные карточки величин|Trilingual quantity cards|三语物理量卡片',
 hint:'Ищите по формуле, обозначению или названию на любом из трёх языков.|Search by formula, symbol or name in any of the three languages.|按公式、符号或任意一种语言的名称搜索。',
 fields:[['spec','Таблица величин · JSON|Quantity table · JSON|物理量表 · JSON',/*QUANTITY_CARDS_EXAMPLE*/'']],
 file:'spec',fileLimit:quantityCardsLimit,
 run({spec}){return {...readQuantityCards(spec),input:undefined}},
 view(){
  const t=labText;
  return '<div class="measureTools" id="quantityCardsControls"><label>'+t('Поиск|Search|搜索')+
   ' <input id="quantityCardSearch" type="search" maxlength="120"></label><label>'+
   t('Язык карточек|Card language|卡片语言')+' <select id="quantityCardLang">'+
   '<option value="ru">Русский</option><option value="en">English</option><option value="zh">中文</option></select></label>'+
   '<span id="quantityCardsStatus" role="status"></span></div><table id="quantityCardsResult"><thead><tr>'+
   [t('Величина|Quantity|物理量'),t('Символ|Symbol|符号'),t('Формула|Formula|公式'),t('Единица|Unit|单位')]
    .map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody></tbody></table>';
 },
 mount(r){
  const status=$('quantityCardsStatus'),search=$('quantityCardSearch'),select=$('quantityCardLang');
  const table=$('quantityCardsResult').tBodies[0];
  select.value=quantityCardLanguages[lang];
  const render=()=>{
   const matches=findQuantityCards(r.rows,search.value,select.value);
   status.textContent=matches.length?matches.length+' / '+r.rows.length:labText('Совпадений нет|No matches|没有匹配项');
   table.innerHTML=matches.map(row=>'<tr data-quantity-id="'+esc(row.id)+'">'+
    [row.label,row.symbol,row.formula,row.unit].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('');
  };
  $('quantityCardsControls').oninput=e=>{e.stopPropagation();render()};
  select.onchange=render;
  render();
 }
});
