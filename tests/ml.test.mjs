import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {predict} from '../public/ml.mjs';
test('Modelo JavaScript reproduz 180 previsões do scikit-learn',()=>{
 const model=JSON.parse(fs.readFileSync(new URL('../public/model.json',import.meta.url)));
 const cases=JSON.parse(fs.readFileSync(new URL('../research/test_vectors.json',import.meta.url)));
 assert.equal(cases.length,180);
 for(const row of cases)assert.ok(Math.abs(predict(model,row.x)-row.expected)<1e-9);
});
test('Modelo rejeita dados incompletos',()=>assert.throws(()=>predict({trees:[]},[null]),/incompletos/));
