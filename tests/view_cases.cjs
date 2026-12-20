'use strict';
const assert=require('node:assert/strict');
const names=['cancel','history','wafer','section','profiles'];

async function exercise(p,scenario){
  if(scenario==='cancel'){
    await p.click('#research');
    await p.click('#seriesLabLab');
    await p.fill('#seriesLab_memory','32');
    await p.fill('#seriesLab_a',Array.from({length:16},(_,i)=>40+i).join(' '));
    await p.fill('#seriesLab_b',Array.from({length:16},(_,i)=>1e12*(i+1)).join(' '));
    await p.click('#sheetRun');
    const state=await p.evaluate(()=>new Promise(resolve=>{
      const panel=$('sheetResult');
      const watch=new MutationObserver(()=>{
        if(!panel.textContent.includes('ok'))return;
        watch.disconnect();
        const start=performance.now();
        $('jobCancel').click();
        const ms=performance.now()-start;
        const rows=Array.from(panel.querySelectorAll('tbody tr'),r=>r.innerText);
        resolve({ms,states:rows.map(s=>s.includes('cancelled')?'cancelled':s.includes('ok')?'ok':'?'),first:rows[0]});
      });
      watch.observe(panel,{childList:true});
      $('jobStart').click();
    }));
    assert.equal(state.states.length,256);
    assert.equal(state.states[0],'ok');
    assert(state.states.slice(1).every(v=>v==='cancelled'));
    assert(await p.isDisabled('#jobStop')&&await p.isDisabled('#jobCancel'));
    await p.click('#jobStart');
    assert.equal(await p.locator('#sheetResult tbody tr').count(),256);
    await p.click('#close');
    return {value:[state.first,state.states.length],cancelMs:state.ms};
  }
  if(scenario==='history'){
    await p.evaluate(()=>{
      docs[active].ledger=Array.from({length:200},(_,i)=>({author:'Lab',line:i+1,date:'1996-05-22',old:'A'.repeat(1024),value:'B'.repeat(1024)}));
      journalDialog();
      $('editLog').open=true;
    });
    const value=await p.evaluate(async()=>{
      const pages=[];
      do{
        const log=$('timeline');
        log.scrollTop=log.scrollHeight;
        await new Promise(requestAnimationFrame);
        pages.push([log.textContent.split('\n')[0],log.textContent.length,log.scrollTop>0]);
        if($('logOlder').disabled)break;
        $('logOlder').click();
      }while(pages.length<=8);
      return pages;
    });
    assert.equal(value.length,8);
    assert(value.every(([s,n,scrolled],i)=>s.endsWith(' · '+(200-25*i))&&n<55000&&scrolled));
    await p.click('#close');
    return {value};
  }
  if(scenario==='profiles'){
    await p.click('#profiles');
    await p.click('#seriesLab');
    await p.check('#normArea');
    await p.check('#ribbon');
    await p.selectOption('#labBase','19');
    const value=await p.evaluate(()=>Array.from($('labPlot').querySelectorAll('.runLine,.runDelta'),s=>s.getAttribute('d')));
    assert.equal(value.length,39);
    assert(value.every(s=>s.startsWith('M')&&!s.includes('NaN')));
    await p.click('#close');
    return {value:require('node:crypto').createHash('sha256').update(JSON.stringify(value)).digest('hex')};
  }
  const wafer=scenario==='wafer';
  await p.click(wafer?'#waferDesign':'#layerLab');
  if(wafer){
    await p.fill('#wafer_chipW','2');
    await p.fill('#wafer_chipH','2');
  }
  const value=await p.evaluate(async wafer=>{
    const container=$(wafer?'waferSketch':'crossView'),svg=container.querySelector('svg');
    const initial=svg.getAttribute('viewBox'),child=svg.firstElementChild;
    const keys=wafer?['+','+','+','+','-','+']:['+','+','ArrowRight','ArrowDown','ArrowLeft'];
    for(const key of keys){
      svg.dispatchEvent(new KeyboardEvent('keydown',{key}));
      await new Promise(requestAnimationFrame);
    }
    const changed=svg.getAttribute('viewBox');
    svg.dispatchEvent(new KeyboardEvent('keydown',{key:'Home'}));
    const count=svg.querySelectorAll(wafer?'[data-die]':'.layerProfile').length;
    return [initial,changed,svg.getAttribute('viewBox'),child===svg.firstElementChild,count];
  },wafer);
  assert.notEqual(value[0],value[1]);
  assert.equal(value[0],value[2]);
  assert(value[3]&&value[4]>(wafer?3000:0));
  await p.click('#close');
  return {value};
}
module.exports={names,exercise};
