from pathlib import Path
import csv
import json
import math

root = Path(__file__).resolve().parent
with (root / 'predictions.csv').open(encoding='utf-8') as file:
    rows = list(csv.DictReader(file))

def metrics(items, column):
    errors = [float(row[column]) - float(row['era5_c']) for row in items]
    return {
        'n': len(errors),
        'mae': sum(abs(error) for error in errors) / len(errors),
        'rmse': math.sqrt(sum(error ** 2 for error in errors) / len(errors)),
        'bias': sum(errors) / len(errors),
        'within_1c': 100 * sum(abs(error) <= 1 for error in errors) / len(errors)
    }

seasons = {'verao': [12, 1, 2], 'outono': [3, 4, 5], 'inverno': [6, 7, 8], 'primavera': [9, 10, 11]}
results = {}
for season, months in seasons.items():
    selected = [row for row in rows if int(row['month'][5:7]) in months]
    results[season] = {
        'random_forest': metrics(selected, 'random_forest_c'),
        'referencia': metrics(selected, 'baseline_c')
    }
(root / 'resultados_sazonais.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
with (root / 'resultados_sazonais.csv').open('w', newline='', encoding='utf-8') as file:
    writer = csv.writer(file)
    writer.writerow(['estacao', 'metodo', 'n', 'mae_c', 'rmse_c', 'vies_c', 'erro_ate_1c_percentual'])
    for season, methods in results.items():
        for method, values in methods.items():
            writer.writerow([season, method, *values.values()])
print(json.dumps(results, ensure_ascii=False, indent=2))
