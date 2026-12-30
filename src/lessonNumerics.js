'use strict';

function lessonAxisUnit(label){
 return label.slice(label.lastIndexOf('(')+1,-1);
}

function lessonGrid(start,end,intervals){
 return Array.from({length:intervals+1},(_,i)=>
  i===intervals?end:start+(end-start)*(i/intervals));
}

if(typeof module!=='undefined')module.exports={lessonAxisUnit,lessonGrid};
