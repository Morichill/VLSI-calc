'use strict';

const quantityCardsFormat='VLSI.quantity-cards/1';
const quantityCardsReport='VLSI.quantity-cards-table/1';
const quantityCardsLimit=192000;
const quantityCardLanguages=['ru','en','zh'];
const quantityCardUnits={
 length:['m','cm','µm','nm'],time:['s','min','h'],diffusivity:['m²/s','cm²/s'],
 temperature:['K','°C'],energy:['J','eV','keV'],density:['cm⁻³','m⁻³'],
 surfaceDensity:['cm⁻²','m⁻²'],pressure:['Pa','bar','Torr'],ratio:['1','%']
};

function quantitySearchKey(text){
 return text.normalize('NFKC').toLowerCase().replaceAll('−','-').replaceAll('∙','·').replace(/[\s^]/gu,'');
}

function readQuantityCards(raw){
 const schema=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const {check,list,uniqueId,source,readReport}=schema;
 const input=readReport(raw,quantityCardsFormat,quantityCardsReport,quantityCardsLimit);
 const ids=new Set(),symbols=new Map();
 function text(value,field){
  check(typeof value==='string'&&value.trim().length>0&&value.length<=120&&!/[\x00-\x1f]/.test(value),field);
  return value.trim();
 }
 const terms=list(input.terms,1,80,'terms').map((term,i)=>{
  const field='terms['+i+']';
  const id=uniqueId(term?.id,ids,field+'.id');
  const symbol=text(term.symbol,field+'.symbol'),formula=text(term.formula,field+'.formula');
  const dimension=text(term.dimension,field+'.dimension');
  const unit=text(term.unit,field+'.unit').replaceAll('μ','µ');
  check(Object.hasOwn(quantityCardUnits,dimension),field+'.dimension');
  check(quantityCardUnits[dimension].includes(unit),field+'.unit');
  const key=symbol.normalize('NFKC'),same=symbols.get(key);
  check(same===undefined||same===dimension,field+'.dimension');
  symbols.set(key,dimension);
  const names=Object.fromEntries(quantityCardLanguages.map(l=>[l,text(term.names?.[l],field+'.names.'+l)]));
  return {id,symbol,formula,dimension,unit,names};
 });
 const conditions={format:quantityCardsFormat,source:source(input.source),terms};
 const rows=terms.map(({id,symbol,formula,dimension,unit,names})=>({id,symbol,formula,dimension,unit,...names}));
 return {format:quantityCardsReport,conditions,rows};
}

function findQuantityCards(rows,query,language){
 if(!quantityCardLanguages.includes(language))throw new RangeError('language');
 const tokens=query.trim().split(/\s+/u).map(quantitySearchKey).filter(Boolean);
 return rows.filter(row=>{
  const corpus=[row.symbol,row.formula,row.unit,...quantityCardLanguages.map(l=>row[l])]
   .map(quantitySearchKey).join('\u0000');
  return tokens.every(token=>corpus.includes(token));
 }).map(row=>({...row,label:row[language]}));
}

if(typeof module!=='undefined')module.exports={readQuantityCards,findQuantityCards};
