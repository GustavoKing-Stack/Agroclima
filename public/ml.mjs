export function predict(model, features) {
  if(features.length!==7 || !features.every(Number.isFinite)) throw Error('Atributos incompletos');
  const x=features.map(Math.fround);
  return model.trees.reduce((sum,t)=>{
    let n=0;
    while(t.left[n]!==-1) n=x[t.feature[n]]<=t.threshold[n]?t.left[n]:t.right[n];
    return sum+t.value[n];
  },0)/model.trees.length;
}
export function nextEstimate(history,city,coords,model){
 const rows=Object.entries(history.years).flatMap(([y,ms])=>ms.map((r,i)=>({...r,y:Number(y),m:i+1}))).filter(r=>Number.isFinite(r.temp)&&Number.isFinite(r.rain));
 const prev=rows.at(-1);if(!prev)throw Error('Histórico insuficiente');
 const year=prev.m===12?prev.y+1:prev.y,month=prev.m===12?1:prev.m+1;
 const lag=history.years[year-1]?.[month-1];
 const x=[Math.sin(2*Math.PI*month/12),Math.cos(2*Math.PI*month/12),coords.lat,coords.lon,prev.temp,prev.rain,lag?.temp];
 return {city,year,month,temperature:predict(model,x),lastComplete:`${prev.y}-${String(prev.m).padStart(2,'0')}`,metrics:model.metrics.cities[city].model};
}
