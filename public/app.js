import {renderAI,resetAI} from "./ai.js";
import {
  cities,
  months,
  valid,
  aggregate,
  matchedRain,
  forecastUrl,
  historyUrl,
} from "./data.mjs";
const $ = (id) => document.getElementById(id),
  fmt = (n, d = 1) =>
    valid(n)
      ? n.toLocaleString("pt-BR", {
          maximumFractionDigits: d,
          minimumFractionDigits: d,
        })
      : "—";
let history = null,
  sequence = 0;
const cache = new Map();
function status(id, message, error = false) {
  $(id).textContent = message;
  $(id).className = "status" + (error ? " error" : "");
}
async function request(url) {
  const ctl = new AbortController(),
    timeout = setTimeout(() => ctl.abort(), 35000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw Error("Consulta indisponível");
    const data = await r.json();
    if (data.error) throw Error("Consulta indisponível");
    return data;
  } finally {
    clearTimeout(timeout);
  }
}
function weather(c) {
  if (!valid(c)) return "Condição indisponível";
  if (c === 0) return "Céu limpo";
  if (c <= 3) return "Sol entre nuvens";
  if (c === 45 || c === 48) return "Nevoeiro";
  if (c >= 95) return "Trovoadas";
  if (c >= 71 && c <= 77) return "Neve";
  if (c >= 51) return "Chuva";
  return "Condição indisponível";
}
function renderForecast(d) {
  if (!Array.isArray(d?.time) || d.time.length !== 7)
    throw Error("Previsão incompleta");
  $("days").innerHTML = d.time
    .map((date, i) => {
      const dt = new Date(date + "T12:00:00"),
        max = d.temperature_2m_max?.[i],
        min = d.temperature_2m_min?.[i];
      return `<article class="day"><div class="dayname">${i === 0 ? "Hoje" : dt.toLocaleDateString("pt-BR", { weekday: "short" })}</div><div class="daydate">${dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</div><div class="weather">${weather(d.weather_code?.[i])}</div><div class="degree">${fmt(max, 0)}° <span class="low">/ ${fmt(min, 0)}°</span></div><div class="detail">Chuva ${fmt(d.precipitation_sum?.[i])} mm</div><div class="detail">Vento até ${fmt(d.wind_speed_10m_max?.[i], 0)} km/h</div></article>`;
    })
    .join("");
}
function chart(id, rows, base, key) {
  const values = [...rows, ...base].map((r) => r[key]).filter(valid);
  if (!values.length) {
    $(id).innerHTML =
      '<p class="empty">Sem meses completos para este gráfico.</p>';
    return;
  }
  const W = 520,
    H = 255,
    L = 44,
    R = 15,
    T = 20,
    B = 35;
  let lo = key === "rain" ? 0 : Math.floor((Math.min(...values) - 2) / 5) * 5,
    hi =
      Math.ceil(
        (Math.max(...values) + (key === "rain" ? 10 : 2)) /
          (key === "rain" ? 50 : 5),
      ) * (key === "rain" ? 50 : 5);
  if (hi === lo) hi = lo + 1;
  const x = (i) => L + ((W - L - R) * (i + 0.5)) / 12,
    y = (v) => T + ((H - T - B) * (hi - v)) / (hi - lo);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${key === "temp" ? "Temperatura média mensal em graus Celsius" : "Chuva mensal em milímetros"} de ${$("year").value} comparada à média de 1996 a 2025. Valores disponíveis na tabela abaixo.">`;
  for (let n = 0; n <= 4; n++) {
    const val = lo + ((hi - lo) * n) / 4,
      yy = y(val);
    s += `<line x1="${L}" y1="${yy}" x2="${W - R}" y2="${yy}" stroke="#e5ece9"/><text x="${L - 8}" y="${yy + 4}" text-anchor="end">${fmt(val, 0)}</text>`;
  }
  months.forEach(
    (m, i) =>
      (s += `<text x="${x(i)}" y="${H - 10}" text-anchor="middle">${m}</text>`),
  );
  if (key === "rain") {
    rows.forEach((r, i) => {
      if (valid(base[i][key]))
        s += `<rect x="${x(i) - 12}" y="${y(base[i][key])}" width="11" height="${y(0) - y(base[i][key])}" rx="2" fill="#b6c8d2"><title>${months[i]}: referência ${fmt(base[i][key])} mm</title></rect>`;
      if (valid(r[key]))
        s += `<rect x="${x(i) + 1}" y="${y(r[key])}" width="11" height="${y(0) - y(r[key])}" rx="2" fill="#127968"><title>${months[i]}: ${fmt(r[key])} mm</title></rect>`;
    });
  } else {
    [base, rows].forEach((arr, j) => {
      let path = "",
        started = false;
      arr.forEach((r, i) => {
        if (!valid(r[key])) {
          started = false;
          return;
        }
        path += `${started ? "L" : "M"}${x(i)},${y(r[key])} `;
        started = true;
      });
      s += `<path d="${path}" fill="none" stroke="${j ? "#127968" : "#97adba"}" stroke-width="${j ? 3 : 2}" ${j ? "" : 'stroke-dasharray="5 5"'}/>`;
      arr.forEach((r, i) => {
        if (valid(r[key]))
          s += `<circle cx="${x(i)}" cy="${y(r[key])}" r="${j ? 3.5 : 2.5}" fill="${j ? "#127968" : "#97adba"}"><title>${months[i]}: ${fmt(r[key])} °C</title></circle>`;
      });
    });
  }
  $(id).innerHTML = s + "</svg>";
}
function renderHistory() {
  if (!history) return;
  const year = $("year").value,
    rows = history.years[year],
    base = history.base;
  renderAI(history, $("city").value);
  chart("tempChart", rows, base, "temp");
  chart("rainChart", rows, base, "rain");
  $("tableCaption").textContent =
    `${cities[$("city").value].name} · ${year} e referência 1996–2025 · — indica dados incompletos`;
  $("values").innerHTML = rows
    .map(
      (r, i) =>
        `<tr><td>${months[i]}</td><td>${fmt(r.temp)}</td><td>${fmt(base[i].temp)}</td><td>${fmt(r.rain)}</td><td>${fmt(base[i].rain)}</td></tr>`,
    )
    .join("");
  const items = [];
  if (base.every((r) => valid(r.temp))) {
    const hot = base.reduce((a, r, i) => (r.temp > base[a].temp ? i : a), 0),
      cold = base.reduce((a, r, i) => (r.temp < base[a].temp ? i : a), 0);
    items.push([
      "O ciclo da temperatura",
      `${months[hot]} teve a maior média mensal do período (${fmt(base[hot].temp)} °C), e ${months[cold]}, a menor (${fmt(base[cold].temp)} °C).`,
    ]);
  }
  const comparison = matchedRain(rows, base);
  if (comparison.indices.length) {
    const { total, percent, indices } = comparison;
    items.push([
      `Chuva em ${year} · meses completos`,
      `Nos meses ${indices.map((i) => months[i]).join(", ")}, o acumulado foi de ${fmt(total, 0)} mm.${valid(percent) ? ` Ficou ${fmt(Math.abs(percent))}% ${percent >= 0 ? "acima" : "abaixo"} da referência dos mesmos meses em 1996–2025.` : ""}`,
    ]);
  }
  const partial = rows
    .map((r, i) => ({ r, i }))
    .filter(
      ({ r }) =>
        (r.tempDays || r.rainDays) && (!valid(r.temp) || !valid(r.rain)),
    );
  $("partial").textContent = partial.length
    ? "Dados incompletos: " +
      partial
        .map(
          ({ r, i }) =>
            `${months[i]}/${year}: temperatura ${fmt(r.partialTemp)} °C (${r.tempDays}/${r.expectedDays} dias); precipitação ${fmt(r.partialRain)} mm (${r.rainDays}/${r.expectedDays} dias)`,
        )
        .join("; ") +
      ". Valores parciais não entram na comparação mensal."
    : "Sem meses parcialmente preenchidos neste ano. Meses sem dados permanecem em branco.";

  if (base.every((r) => valid(r.rain))) {
    const wet = base.reduce((a, r, i) => (r.rain > base[a].rain ? i : a), 0);
    items.push([
      "Um mês para observar",
      `${months[wet]} apresentou o maior acumulado médio de chuva: ${fmt(base[wet].rain)} mm. Consulte a previsão atual para acompanhar os próximos dias.`,
    ]);
  }
  $("insights").innerHTML = items.length
    ? items
        .map(
          ([h, p]) =>
            `<article class="insight"><strong>${h}</strong><p>${p}</p></article>`,
        )
        .join("")
    : "<p>Dados completos insuficientes para gerar os resumos.</p>";
}
async function load(force = false) {
  const n = ++sequence,
    city = $("city").value;
  history = null;
  resetAI();
  $("partial").textContent = "";
  $("days").innerHTML = '<p class="empty">Buscando os próximos dias…</p>';
  $("tempChart").innerHTML = $("rainChart").innerHTML =
    '<p class="empty">Buscando os meses anteriores…</p>';
  $("values").innerHTML = "";
  $("insights").textContent = "Aguardando o histórico desta localidade.";
  status("forecastStatus", "Consultando a previsão…");
  status(
    "historyStatus",
    "Consultando o histórico e os dados disponíveis de 2026…",
  );
  $("refresh").disabled = true;
  async function section(type) {
    const key = city + type;
    try {
      let entry = !force && cache.get(key);
      if (entry && Date.now() - entry.at > 900000) entry = null;
      if (!entry) {
        const result = await request(
          type === "forecast" ? forecastUrl(city) : historyUrl(city),
        );
        entry = { data: result, at: Date.now() };
        cache.set(key, entry);
      }
      if (n !== sequence) return;
      const stamp = new Date(entry.at).toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
      });
      if (type === "forecast") {
        renderForecast(entry.data.daily);
        status("forecastStatus", `${cities[city].name} · Consulta em ${stamp}`);
      } else {
        history = aggregate(entry.data.daily);
        renderHistory();
        const complete = Object.values(history.years)
          .flat()
          .filter((r) => valid(r.temp) && valid(r.rain)).length;
        status(
          "historyStatus",
          `ERA5 · ${complete} de 372 meses completos · Último dia com ambas as variáveis: ${history.lastDate || "indisponível"} · Consulta em ${stamp}`,
        );
      }
    } catch (e) {
      if (n !== sequence) return;
      status(
        type === "forecast" ? "forecastStatus" : "historyStatus",
        "Não foi possível consultar " +
          (type === "forecast" ? "a previsão" : "o histórico") +
          ". Verifique sua conexão e use Atualizar dados.",
        true,
      );
      if (type === "forecast")
        $("days").innerHTML = '<p class="empty">Previsão indisponível.</p>';
      else {
        $("tempChart").innerHTML = $("rainChart").innerHTML =
          '<p class="empty">Histórico indisponível.</p>';
        $("insights").textContent = "Os resumos dependem dos dados históricos.";
      }
      return false;
    }
    return true;
  }
  const results = await Promise.all([section("forecast"), section("history")]);
  if (n === sequence) $("refresh").disabled = false;
  return { city, forecast: results[0] === true, history: results[1] === true };
}
$("city").addEventListener("change", () => load());
$("year").addEventListener("change", renderHistory);
$("refresh").addEventListener("click", () => load(true));
const context = document.modelContext;
if (context?.registerTool) {
  const lifecycle = new AbortController();
  Promise.resolve(
    context.registerTool(
      {
        name: "consultar_localidade",
        description:
          "Seleciona uma das localidades do AgroClima e consulta previsão e histórico.",
        inputSchema: {
          type: "object",
          properties: {
            localidade: { type: "string", enum: Object.keys(cities) },
            ano: { type: "integer", minimum: 1996, maximum: 2026 },
          },
          required: ["localidade"],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false, untrustedContentHint: true },
        execute: async (input) => {
          if (
            !input ||
            !Object.hasOwn(cities, input.localidade) ||
            (input.ano !== undefined &&
              (!Number.isInteger(input.ano) ||
                input.ano < 1996 ||
                input.ano > 2026))
          )
            throw Error("Localidade ou ano inválido");
          $("city").value = input.localidade;
          if (input.ano !== undefined) $("year").value = String(input.ano);
          return await load();
        },
      },
      { signal: lifecycle.signal },
    ),
  ).catch(() => {});
  window.addEventListener("pagehide", () => lifecycle.abort(), { once: true });
}
load();
