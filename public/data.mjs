export const cities = {
  bebedouro: { name: "Bebedouro", lat: -20.9494, lon: -48.4792 },
  pitangueiras: { name: "Pitangueiras", lat: -21.0094, lon: -48.2217 },
  jaboticabal: { name: "Jaboticabal", lat: -21.2547, lon: -48.3222 },
};
export const months = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];
export const valid = (v) => typeof v === "number" && Number.isFinite(v);
export const mean = (a) =>
  a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
export function aggregate(d) {
  if (
    !Array.isArray(d?.time) ||
    !Array.isArray(d.temperature_2m_mean) ||
    !Array.isArray(d.precipitation_sum)
  )
    throw Error("Formato de histórico inesperado");
  const groups = {};
  d.time.forEach((date, i) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const [y, m] = date.split("-").map(Number);
    if (y < 1996 || y > 2026 || m < 1 || m > 12) return;
    const key = date.slice(0, 7);
    groups[key] ??= { days: new Set(), temps: [], rain: [] };
    const g = groups[key];
    if (g.days.has(date)) throw Error("Datas duplicadas no histórico");
    g.days.add(date);
    if (valid(d.temperature_2m_mean[i])) g.temps.push(d.temperature_2m_mean[i]);
    if (valid(d.precipitation_sum[i]) && d.precipitation_sum[i] >= 0)
      g.rain.push(d.precipitation_sum[i]);
  });
  const years = {};
  for (let y = 1996; y <= 2026; y++)
    years[y] = months.map((_, m) => {
      const g = groups[`${y}-${String(m + 1).padStart(2, "0")}`];
      const n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      return {
        temp: g?.temps.length === n ? mean(g.temps) : null,
        rain: g?.rain.length === n ? g.rain.reduce((a, b) => a + b, 0) : null,
        tempDays: g?.temps.length || 0,
        rainDays: g?.rain.length || 0,
        expectedDays: n,
        partialTemp: g?.temps.length ? mean(g.temps) : null,
        partialRain: g?.rain.length ? g.rain.reduce((a, b) => a + b, 0) : null,
      };
    });
  const base = months.map((_, m) => {
    const t = Object.entries(years)
        .filter(([y]) => Number(y) <= 2025)
        .map(([, y]) => y[m].temp)
        .filter(valid),
      r = Object.entries(years)
        .filter(([y]) => Number(y) <= 2025)
        .map(([, y]) => y[m].rain)
        .filter(valid);
    return {
      temp: t.length === 30 ? mean(t) : null,
      rain: r.length === 30 ? mean(r) : null,
      tempMin: t.length === 30 ? Math.min(...t) : null,
      tempMax: t.length === 30 ? Math.max(...t) : null,
    };
  });
  const available = d.time
    .filter(
      (date, i) =>
        valid(d.temperature_2m_mean[i]) &&
        valid(d.precipitation_sum[i]) &&
        date <= "2026-12-31",
    )
    .sort();
  return { years, base, lastDate: available.at(-1) || null };
}
export function forecastUrl(city) {
  const c = cities[city];
  return (
    "https://api.open-meteo.com/v1/forecast?" +
    new URLSearchParams({
      latitude: c.lat,
      longitude: c.lon,
      daily:
        "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,weather_code",
      timezone: "America/Sao_Paulo",
      forecast_days: "7",
    })
  );
}
export function historyUrl(city) {
  const c = cities[city];
  return (
    "https://archive-api.open-meteo.com/v1/archive?" +
    new URLSearchParams({
      latitude: c.lat,
      longitude: c.lon,
      start_date: "1996-01-01",
      end_date: historyEndDate(),
      daily: "temperature_2m_mean,precipitation_sum",
      models: "era5",
      timezone: "America/Sao_Paulo",
    })
  );
}

export function historyEndDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (key) => parts.find((p) => p.type === key).value;
  const date = new Date(
    Date.UTC(
      Number(get("year")),
      Number(get("month")) - 1,
      Number(get("day")) - 1,
    ),
  );
  return date.toISOString().slice(0, 10) < "2026-12-31"
    ? date.toISOString().slice(0, 10)
    : "2026-12-31";
}
export function matchedRain(rows, base) {
  const indices = rows
    .map((r, i) => (valid(r.rain) && valid(base[i].rain) ? i : null))
    .filter((i) => i !== null);
  const total = indices.reduce((s, i) => s + rows[i].rain, 0);
  const reference = indices.reduce((s, i) => s + base[i].rain, 0);
  return {
    indices,
    total,
    reference,
    percent: reference > 0 ? ((total - reference) / reference) * 100 : null,
  };
}
