'use strict';
Object.assign(strings,{
 stoichLab:'Стехиометрия|Stoichiometry|化学计量',stoichHelp:'Вводите уравнение без коэффициентов. Разделяйте вещества знаком + с пробелами. Заряды записывайте как Al^3+ или SO4^2−. Исходные количества и плотности задаются по порядку через пробел. Прочерк исключает фазу из баланса объёма. Выход рассчитан для полного расхода лимитирующего реагента.|Enter an unbalanced reaction. Separate species with spaces around +. Use Al^3+ or SO4^2− for ions. Enter input moles and densities in order, separated by spaces. A dash excludes a phase from volume balance. Yields assume complete conversion of the limiting reagent.|输入未配平的方程，物质间用带空格的 + 分隔。离子写作 Al^3+ 或 SO4^2−。按顺序用空格分隔物质的量和密度。短横线表示不计入体积。按限制反应物完全消耗计算。',stoichBad:'Проверьте формулы, заряды, размер списков и однозначность баланса.|Check formulas, charges, list lengths and uniqueness of balance.|请检查化学式、电荷、列表长度及配平的唯一性。',
 limiting:'Лимитирует|Limiting|限制反应物',massToAtoms:'Массовые доли → атомные|Mass fractions → atomic fractions|质量分数 → 原子分数',reactionMatrix:'Матрица состава|Composition matrix|组成矩阵',stoichVolume:'Изменение объёма учтённых фаз|Volume change of included phases|所计入相的体积变化',remainder:'Остаток или выход|Remaining or produced|剩余或生成量'
});
function parseSpecies(raw){
  const fail=()=>{throw Error('stoichBad')};
  if(typeof raw!=='string'||raw.length>120)fail();
  const text=raw.replaceAll('−','-');
  if(text==='e^-')return {atoms:{},charge:-1,mass:0};
  const m=text.match(/\^(\d*)([+-])$/),charge=m?(m[1]?Number(m[1]):1)*(m[2]==='+'?1:-1):0;
  if(m&&(!charge||Math.abs(charge)>100))fail();
  const formula=m?text.slice(0,m.index):text;
  const atoms=Object.create(null);
  function add(out,key,x){
    out[key]=(out[key]||0)+x;
    if(!Number.isSafeInteger(out[key])||out[key]>1000000)fail();
  }
  for(const [j,part] of formula.split('·').entries()){
    let pos=0;
    function count(){
      const v=part.slice(pos).match(/^\d+/)?.[0];
      if(!v)return 1;
      pos+=v.length;
      if(+v<1||+v>1e6)fail();return +v;
    }
    const factor=j?count():1;
    function group(stop,depth){
      if(depth>10)fail();
      const out=Object.create(null);
      while(pos<part.length&&part[pos]!==stop){
        const token=part[pos];
        if(token==='('||token==='['){
          pos++;
          const sub=group(token==='('?')':']',depth+1),n=count();
          for(const [k,v] of Object.entries(sub))add(out,k,n*v);
        }else{
          const sym=part.slice(pos).match(/^[A-Z][a-z]?/)?.[0];
          if(!Object.hasOwn(atomicMass,sym))fail();
          pos+=sym.length;add(out,sym,count());
        }
      }
      if(!Object.keys(out).length||stop&&part[pos++]!==stop)fail();
      return out;
    }
    for(const [k,v] of Object.entries(group('',0)))add(atoms,k,factor*v);
  }
  const mass=Object.entries(atoms).reduce((s,[k,n])=>s+atomicMass[k]*n,0);
  return {atoms,charge,mass};
}
// Fraction-free row reduction on integer element and charge balances.
function reactionCoefficients(matrix){
  const A=matrix.map(row=>row.map(BigInt)),n=A[0].length,pivots=[];
  const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a};
  function primitive(row){
    const g=row.reduce(gcd,0n)||1n;
    return row.map(x=>x/g);
  }
  for(let j=0;j<n;j++){
    const r=pivots.length,k=A.findIndex((row,i)=>i>=r&&row[j]!==0n);
    if(k<0)continue;
    [A[r],A[k]]=[A[k],A[r]];
    for(let i=0;i<A.length;i++)if(i!==r&&A[i][j]){
      const c=A[i][j];A[i]=primitive(A[i].map((x,l)=>x*A[r][j]-c*A[r][l]));
    }
    pivots.push(j);
  }
  if(pivots.length!==n-1)throw Error('stoichBad');
  const free=Array.from({length:n},(_,j)=>j).find(j=>!pivots.includes(j));
  let mult=1n;
  pivots.forEach((j,i)=>{const v=A[i][j];mult=mult/gcd(mult,v)*v});
  if(mult<0n)mult=-mult;
  const out=Array(n).fill(mult);
  pivots.forEach((j,i)=>out[j]=-A[i][free]*mult/A[i][j]);
  const result=primitive(out);
  if(result.some(v=>v<=0n||v>1000000000n)||matrix.some(row=>row.reduce((s,v,i)=>s+BigInt(v)*result[i],0n)!==0n))throw Error('stoichBad');
  return result.map(Number);
}
function balanceReaction(text){
  const sides=text.split(/->|→|=/).map(s=>s.trim().split(/\s+\+\s+/));
  const names=sides.flat(),n=sides[0].length;
  if(sides.length!==2||names.length>16||new Set(names).size!==names.length)throw Error('stoichBad');
  const species=names.map(parseSpecies);
  const elements=[...new Set(species.flatMap(s=>Object.keys(s.atoms))),'q'];
  const matrix=elements.map(k=>species.map((s,j)=>(j<n?1:-1)*(k==='q'?s.charge:s.atoms[k]||0)));
  const coeff=reactionCoefficients(matrix);
  return {names,n,species,elements,matrix,coeff};
}
function reactionYield(b,moles,density){
  if(moles.length!==b.n||moles.some(v=>!Number.isFinite(v)||v<0||v>1e20)||density.length!==b.names.length||
    density.some(v=>v!==null&&!(Number.isFinite(v)&&v>=1e-10&&v<=100)))throw Error('stoichBad');
  const limits=moles.map((v,i)=>v/b.coeff[i]),extent=Math.min(...limits);
  const limiting=b.names.slice(0,b.n).filter((_,i)=>limits[i]===extent);
  const amounts=b.coeff.map((v,i)=>i<b.n?Math.max(0,moles[i]-v*extent):v*extent);
  const delta=density.every(d=>d===null)?null:density.reduce((s,d,i)=>s+(d===null?0:(i<b.n?-1:1)*b.species[i].mass*b.coeff[i]*extent/d),0);
  return {extent,limiting,amounts,volume_cm3:delta};
}
function elementalFractions(text){
  const out=Object.create(null);
  for(const part of text.trim().split(/\s+/)){
    const m=part.match(/^([A-Z][a-z]?)=(.+)$/);
    if(!m||!Object.hasOwn(atomicMass,m[1])||Object.hasOwn(out,m[1])||!(Number.isFinite(+m[2])&&+m[2]>=0&&+m[2]<=100))throw Error('stoichBad');
    out[m[1]]=+m[2]/atomicMass[m[1]];
  }
  const total=Object.values(out).reduce((a,b)=>a+b,0);
  if(!total)throw Error('stoichBad');
  return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,v/total]));
}
function openStoich(){
  dialog(tr('stoichLab'),'<div id="stoichPanel" class="scienceLab"><div class="measureTools"><button id="cellBack">'+tr('crystalLab')+'</button></div><small>'+tr('stoichHelp')+'</small>'+
    '<p><input style="width:100%;max-width:none" aria-label="Reaction" maxlength="512" id="reaction" value="Si + O2 -> SiO2"></p>'+
    '<div class="measureTools"><label>n₀, mol<input id="reactionMoles" value="1 0.75" maxlength="300" style="max-width:300px"></label><label>ρ, g/cm³<input id="reactionDensity" value="2.329 - 2.2" maxlength="300" style="max-width:300px"></label><button id="reactionJson">JSON ↓</button></div>'+
    '<div id="reactionResult" aria-live="polite" style="overflow:auto"></div><hr><label>'+tr('massToAtoms')+'<input id="massInput" maxlength="500" value="Si=28.085 O=31.998" style="max-width:400px;width:100%"></label><p id="massResult"></p></div>');
  let data;
  function render(){
    $('reactionJson').disabled=true;
    try{
      const b=balanceReaction($('reaction').value);
      const cells=b.names.map((s,i)=>(b.coeff[i]===1?'':b.coeff[i]+' ')+esc(s));
      const equation=cells.slice(0,b.n).join(' + ')+' → '+cells.slice(b.n).join(' + ');
      const row=xs=>'<tr>'+xs.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>';
      let html='<h3>'+equation+'</h3><details><summary>'+tr('reactionMatrix')+'</summary><table>'+row(['',...b.names])+b.matrix.map((v,i)=>row([b.elements[i],...v])).join('')+'</table></details>';
      try{
        const raw=$('reactionDensity').value.trim();
        const density=raw?raw.split(/\s+/).map(x=>x==='-'?null:Number(x)):b.names.map(()=>null);
        const moles=$('reactionMoles').value.trim().split(/\s+/).filter(Boolean).map(Number);
        const r=reactionYield(b,moles,density);
        data={...b,moles,density_g_cm3:density,...r};
        html+=matTable({[tr('limiting')]:r.limiting.join(', '),'ξ, mol':r.extent,[tr('stoichVolume')+', cm³']:r.volume_cm3})+
          '<table>'+row(['','M, g/mol',tr('remainder')+', mol','g'])+b.names.map((s,i)=>row([s,fmt(b.species[i].mass,8),fmt(r.amounts[i],8),fmt(b.species[i].mass*r.amounts[i],8)])).join('')+'</table>';
        $('reactionJson').disabled=false;
      }catch{html+='<p>'+tr('stoichBad')+'</p>'}
      $('reactionResult').innerHTML=html;
    }catch{$('reactionResult').textContent=tr('stoichBad')}
  }
  $('reaction').oninput=$('reactionMoles').oninput=$('reactionDensity').oninput=render;
  $('reactionJson').onclick=()=>download('reaction.json',JSON.stringify(data,null,2),'application/json');
  $('massInput').oninput=()=>{
    try{$('massResult').textContent=Object.entries(elementalFractions($('massInput').value)).map(([k,v])=>k+' '+fmt(100*v,7)+' at.%').join(' · ')}
    catch{$('massResult').textContent=tr('stoichBad')}
  };
  $('cellBack').onclick=openCrystal;
  $('massInput').oninput();render();
}
