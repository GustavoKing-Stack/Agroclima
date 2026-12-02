import {cities} from './data.mjs';
import {nextEstimate} from './ml.mjs';
import {explainWithGemini} from './gemini.js';
let generation=0,context=null;
const button=document.getElementById('explainAI'),status=document.getElementById('mlStatus');
const modelPromise=fetch('./model.json').then(r=>{if(!r.ok)throw Error('Modelo indisponível');return r.json();});
export function resetAI(){generation++;context=null;button.disabled=true;status.textContent="Aguardando histórico da localidade…";document.getElementById("geminiAnswer").textContent="";document.getElementById("geminiStatus").textContent="";}
export async function renderAI(history,city){
 const current=++generation;context=null;button.disabled=true;document.getElementById('geminiAnswer').textContent='';document.getElementById('geminiStatus').textContent='';
 try{
  const model=await modelPromise;if(current!==generation)return;
  context=nextEstimate(history,city,cities[city],model);
  status.textContent=`${cities[city].name} · Estimativa para ${String(context.month).padStart(2,'0')}/${context.year}: ${context.temperature.toFixed(1)} °C. Último mês completo: ${context.lastComplete}. MAE no teste 2021–2025: ${context.metrics.mae.toFixed(2)} °C (${context.metrics.n} meses).`;
  button.disabled=false;
 }catch(e){status.textContent=e.message;}
}
button.addEventListener('click',async()=>{
 if(!context)return;const current=generation;button.disabled=true;
 const out=document.getElementById('geminiStatus');out.textContent='Gerando explicação…';
 try {const text=await explainWithGemini(context);if(current!==generation)return;document.getElementById('geminiAnswer').textContent=text;out.textContent='Explicação gerada pelo Gemini.';}
 catch(e){if(current===generation)out.textContent=e.message;}
 finally{if(current===generation)button.disabled=false;}
});
