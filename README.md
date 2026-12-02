# AgroClima

Gustavo Pereira Araújo — Tecnologia em Big Data no Agronegócio — FATEC Bebedouro.

Este pacote reúne o site, os dados utilizados no experimento, o treinamento do Random Forest e os resultados apresentados no TCC. As instruções ficam neste arquivo; os arquivos de código não contêm comentários.

## Organização

- `public/`: interface do site e modelo treinado.
- `research/data/`: respostas históricas da Open-Meteo para Bebedouro, Pitangueiras e Jaboticabal.
- `research/train.py`: agregação mensal, treinamento, avaliação e exportação das árvores.
- `research/analisar.py`: cálculo de MAE, RMSE e viés por estação.
- `research/predictions.csv`: os 180 pares de estimativas e valores de referência.
- `research/results.json`: métricas, parâmetros e identificação dos dados por SHA-256.
- `research/results_original.json`: resultados preservados antes da reprodução deste pacote.
- `research/feature_importances.csv`: importância das sete entradas do modelo.
- `research/monthly.json`: dados agregados por mês.
- `research/resultados_sazonais.csv`: métricas por estação e método.
- `tests/`: verificações dos cálculos e equivalência entre Python e JavaScript.
- `VERIFICACAO.txt`: resultado da conferência deste pacote.

## Abrir o site localmente

Com Node.js instalado, abra um terminal dentro da pasta `agroclima` e execute:

```bash
npm start
```

Acesse http://localhost:8080 no navegador. Para encerrar, pressione Ctrl+C. Não é necessário executar `npm install` para os testes ou para o servidor local: eles usam recursos do próprio Node.js. Utilize Node.js 20 ou superior.

O modelo já está treinado. As consultas meteorológicas do site exigem internet; a reprodução do experimento utiliza os arquivos históricos incluídos.

## Reproduzir no Cloud Shell ou Linux

Abra um terminal na pasta `agroclima`. Utilize Python 3.11 ou superior e Node.js 20 ou superior.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r research/requirements.txt
python research/train.py
python research/analisar.py
npm test
```

A instalação inicial das dependências exige internet. O treinamento usa os dados locais e não faz uma nova consulta à API. Ele atualiza o modelo em `public/model.json`, as previsões, as métricas, os vetores de teste e a importância das variáveis. O segundo script atualiza a análise por estação.

## Reproduzir no Windows com PowerShell

Na pasta `agroclima`:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r research/requirements.txt
.\.venv\Scripts\python.exe research/train.py
.\.venv\Scripts\python.exe research/analisar.py
npm test
```

Esses comandos utilizam diretamente o Python do ambiente, sem exigir a ativação por script do PowerShell.

## Dados e períodos

A consulta original foi realizada em 20/10/2026 e solicitou dados entre 01/01/1996 e 19/10/2026. O período completo de 1996–2025 reúne 32.874 registros de cidade e data e 1.080 meses. Na consulta original, a última data com temperatura e chuva válidas foi 13/10/2026.

A fonte histórica é a reanálise ERA5 consultada pela Open-Meteo. São utilizados temperatura média diária a dois metros e precipitação diária. A temperatura mensal é a média dos dias e a precipitação mensal é a soma. Os dados representam pontos de uma grade meteorológica, não sensores instalados em cada propriedade.

Endpoint: https://archive-api.open-meteo.com/v1/archive

Parâmetros: `latitude`, `longitude`, `start_date=1996-01-01`, `end_date=2026-10-19`, `daily=temperature_2m_mean,precipitation_sum`, `models=era5` e `timezone=America/Sao_Paulo`.

Coordenadas: Bebedouro (-20.9494, -48.4792), Pitangueiras (-21.0094, -48.2217) e Jaboticabal (-21.2547, -48.3222).

O treinamento utiliza 864 exemplos de 1997–2020. O ano de 1996 fornece as defasagens. O teste utiliza 180 exemplos de 2021–2025, sendo 60 por localidade. A média sazonal de comparação usa somente 1996–2020. A referência descritiva do painel usa 1996–2025.

A floresta tem 100 árvores, profundidade máxima 6, mínimo de 5 exemplos por folha e semente 42. O modelo permanece fixo no teste. As entradas de cada mês vêm dos valores anteriores da reanálise, sem alimentar o modelo com suas próprias estimativas anteriores.

## Resultados

| Método | MAE (°C) | RMSE (°C) | Erro de até 1 °C |
| --- | ---: | ---: | ---: |
| Random Forest | 0,877339 | 1,083689 | 121 de 180 (67,2%) |
| Média sazonal | 0,873943 | 1,096341 | 114 de 180 (63,3%) |

O Random Forest teve RMSE ligeiramente menor e MAE ligeiramente maior. As diferenças são pequenas e não demonstram superioridade consistente. MAE e RMSE medem o erro da temperatura em relação ao ERA5; não avaliam a explicação do Gemini nem recomendações de plantio.

## Firebase e Gemini

Este pacote preserva a versão do projeto usada como base do experimento. Ele não é uma cópia obtida do site atualmente publicado. Os campos públicos de configuração do Firebase e do App Check estão vazios. O nome do modelo Gemini também deve ser preenchido com um identificador disponível no projeto.

A integração incluída usa `ReCaptchaV3Provider`. Essa configuração deve corresponder ao provedor registrado no App Check; uma chave Enterprise exige uma implementação correspondente. O serviço Gemini não está validado neste pacote. As falhas anteriores de App Check e a ausência de uma resposta preservada estão registradas no TCC. Os testes locais não comprovam o funcionamento dessa integração remota.

A configuração fica em `public/firebase-config.js`. Não inclua chaves privadas da Gemini API nem arquivos de conta de serviço na pasta pública. A estimativa Random Forest funciona independentemente da geração textual.

Para publicar após revisar a configuração, execute na pasta que contém `firebase.json`, com Firebase CLI instalado e a conta autorizada:

```bash
firebase deploy --only hosting --project agroclima67
```

Esse comando substitui a versão hospedada no projeto indicado. Nenhuma publicação foi feita na preparação deste pacote.

## Fontes

Open-Meteo: https://open-meteo.com/en/docs/historical-weather-api

ERA5: Hersbach et al. (2020), https://doi.org/10.1002/qj.3803

Random Forest: Breiman (2001), https://doi.org/10.1023/A:1010933404324

MAE e RMSE: Chai e Draxler (2014), https://doi.org/10.5194/gmd-7-1247-2014

Scikit-learn: Pedregosa et al. (2011), https://www.jmlr.org/papers/v12/pedregosa11a.html

Os dados fornecidos pela Open-Meteo são atribuídos à Open-Meteo e ao Copernicus/ECMWF ERA5, conforme os créditos da plataforma e a licença CC BY 4.0 indicada no projeto.
