from pathlib import Path
import json,calendar,math,csv,hashlib
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error,root_mean_squared_error
ROOT=Path(__file__).resolve().parent; app=ROOT.parent;(app/'research').mkdir(exist_ok=True)
locs={'bebedouro':(-20.9494,-48.4792),'pitangueiras':(-21.0094,-48.2217),'jaboticabal':(-21.2547,-48.3222)}
monthly={};meta={}
for city in locs:
 raw=(ROOT/'data'/f'{city}.json').read_bytes();d=json.loads(raw)['daily'];g={}
 for i,dt in enumerate(d['time']):
  key=dt[:7];g.setdefault(key,{'temp':[],'rain':[]})
  for name,api in [('temp','temperature_2m_mean'),('rain','precipitation_sum')]:
   v=d[api][i]
   if isinstance(v,(int,float)) and math.isfinite(v):g[key][name].append(v)
 rows={}
 for key,vars in g.items():
  y,m=map(int,key.split('-'));n=calendar.monthrange(y,m)[1]
  rows[key]={k:((sum(v)/n if k=='temp' else sum(v)) if len(v)==n else None) for k,v in vars.items()}
 monthly[city]=rows
 valid=[dt for i,dt in enumerate(d['time']) if d['temperature_2m_mean'][i] is not None and d['precipitation_sum'][i] is not None]
 meta[city]={'dates':len(d['time']),'last_valid':valid[-1],'sha256':hashlib.sha256(raw).hexdigest()}
records=[]
for city,(lat,lon) in locs.items():
 rows=monthly[city]
 for key,v in sorted(rows.items()):
  y,m=map(int,key.split('-'));prev=f'{y-1 if m==1 else y:04d}-{12 if m==1 else m-1:02d}';lag=f'{y-1:04d}-{m:02d}'
  if prev not in rows or lag not in rows:continue
  vals=[v['temp'],rows[prev]['temp'],rows[prev]['rain'],rows[lag]['temp']]
  if any(x is None for x in vals):continue
  x=[math.sin(2*math.pi*m/12),math.cos(2*math.pi*m/12),lat,lon,*vals[1:]]
  records.append({'city':city,'date':key,'x':x,'target':v['temp'],'month':m})
train=[r for r in records if r['date']<'2021'];test=[r for r in records if '2021'<=r['date']<'2026']
model=RandomForestRegressor(n_estimators=100,max_depth=6,min_samples_leaf=5,random_state=42,n_jobs=1)
model.fit([r['x'] for r in train],[r['target'] for r in train])
pred=model.predict([r['x'] for r in test]);baseline=[]
for r in test:
 vals=[v['temp'] for k,v in monthly[r['city']].items() if k<'2021' and int(k[-2:])==r['month'] and v['temp'] is not None]
 baseline.append(sum(vals)/len(vals))
for r,p,b in zip(test,pred,baseline):r.update(prediction=float(p),baseline=float(b))
def metrics(rows,key):
 y=[r['target'] for r in rows];p=[r[key] for r in rows]
 return {'n':len(y),'mae':float(mean_absolute_error(y,p)),'rmse':float(root_mean_squared_error(y,p)),'within_1c':float(np.mean(np.abs(np.array(y)-p)<=1)*100)}
results={'train_n':len(train),'test_n':len(test),'training':'1997–2020 (atributos defasados desde 1996)','test':'2021–2025','model':metrics(test,'prediction'),'baseline':metrics(test,'baseline'),'cities':{c:{'model':metrics([r for r in test if r['city']==c],'prediction'),'baseline':metrics([r for r in test if r['city']==c],'baseline')} for c in locs},'source':meta,'parameters':model.get_params()}
(ROOT/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
(ROOT/'monthly.json').write_text(json.dumps(monthly))
with (app/'research/predictions.csv').open('w') as f:
 w=csv.writer(f);w.writerow(['city','month','era5_c','random_forest_c','baseline_c','absolute_error_c'])
 for r in test:w.writerow([r['city'],r['date'],r['target'],r['prediction'],r['baseline'],abs(r['target']-r['prediction'])])
trees=[]
for est in model.estimators_:
 t=est.tree_;trees.append({'left':t.children_left.tolist(),'right':t.children_right.tolist(),'feature':t.feature.tolist(),'threshold':t.threshold.tolist(),'value':t.value[:,0,0].tolist()})
(app/'public/model.json').write_text(json.dumps({'trees':trees,'metrics':results,'features':['month_sin','month_cos','latitude','longitude','previous_month_temp','previous_month_rain','previous_year_same_month_temp']},separators=(',',':')))
(app/'research/test_vectors.json').write_text(json.dumps([{'x':r['x'],'expected':r['prediction']} for r in test]))
(app/'research/results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
print(json.dumps(results,ensure_ascii=False,indent=2))

feature_names = ['month_sin','month_cos','latitude','longitude','previous_month_temp','previous_month_rain','previous_year_same_month_temp']
importance_rows = [{'feature': name, 'importance': float(value), 'percent': float(value*100)} for name, value in zip(feature_names, model.feature_importances_)]
(ROOT/'feature_importances.json').write_text(json.dumps(importance_rows, indent=2))
with (ROOT/'feature_importances.csv').open('w', newline='') as importance_file:
    writer = csv.DictWriter(importance_file, fieldnames=['feature','importance','percent'])
    writer.writeheader()
    writer.writerows(importance_rows)
