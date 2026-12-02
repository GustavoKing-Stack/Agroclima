import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregate,matchedRain,historyEndDate,historyUrl} from '../public/data.mjs';
function fixture(){
 const d={time:[],temperature_2m_mean:[],precipitation_sum:[]};
 for(let t=Date.UTC(1996,0,1);t<Date.UTC(2026,8,16);t+=86400000){d.time.push(new Date(t).toISOString().slice(0,10));d.temperature_2m_mean.push(t>=Date.UTC(2026,0,1)?30:20);d.precipitation_sum.push(1);}
 return d;
}
test('Referência fixa exclui 2026',()=>{const r=aggregate(fixture());assert.equal(r.base[0].temp,20);assert.equal(r.years[2026][0].temp,30);});
test('Meses futuros não viram zero e parcial não vira total',()=>{const r=aggregate(fixture());assert.equal(r.years[2026][8].rain,null);assert.equal(r.years[2026][8].partialRain,15);assert.equal(r.years[2026][9].rain,null);assert.equal(r.years[2026][9].rainDays,0);});
test('Acumulado compara os mesmos meses completos',()=>{const r=aggregate(fixture());const c=matchedRain(r.years[2026],r.base);assert.deepEqual(c.indices,[0,1,2,3,4,5,6,7]);assert.equal(c.total,243);assert.ok(Math.abs(c.reference-(243+8/30))<1e-8);});
test('Bissexto e dados ausentes',()=>{const d=fixture();let r=aggregate(d);assert.equal(r.years[2020][1].rain,29);assert.equal(r.years[2021][1].rain,28);d.temperature_2m_mean[0]=null;r=aggregate(d);assert.equal(r.base[0].temp,null);assert.equal(r.years[2020][0].rain,31);});
test('Data final respeita fuso e não inclui o dia aberto',()=>{assert.equal(historyEndDate(new Date('2026-09-21T12:00:00Z')),'2026-09-20');assert.equal(historyEndDate(new Date('2026-09-21T01:00:00Z')),'2026-09-19');assert.equal(historyEndDate(new Date('2027-02-01T12:00:00Z')),'2026-12-31');assert.ok(historyUrl('bebedouro').includes('models=era5'));});
test('Datas repetidas são rejeitadas',()=>{const d=fixture();d.time.push(d.time[0]);d.temperature_2m_mean.push(20);d.precipitation_sum.push(1);assert.throws(()=>aggregate(d),/duplicadas/);});
