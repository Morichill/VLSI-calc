'use strict';
const sharedComponentsTitle='Общие компоненты интерфейса|Shared interface components|通用界面组件';
function openSharedComponents(){
 dialog(labText(sharedComponentsTitle),'<div id="sharedComponentsSheet" class="scienceLab"><div id="sharedComponentsRoot"></div></div>');
 researchMenu($('sharedComponentsSheet'));
 $('sharedComponentsLab').setAttribute('aria-current','page');
 StudyPanels.mount($('sharedComponentsRoot'),/*SHARED_COMPONENTS_EXAMPLE*/'',{
  locale:['ru','en','zh'][lang],download
 });
 $('content').scrollTop=0;
}
researchSheets.sharedComponentsLab={title:sharedComponentsTitle,open:openSharedComponents};
