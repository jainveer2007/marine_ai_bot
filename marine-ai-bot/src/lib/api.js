const GEOCODE_URL  = 'https://geocoding-api.open-meteo.com/v1/search';
const MARINE_URL   = 'https://marine-api.open-meteo.com/v1/marine';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

export async function geocodePort(q) {
  const res = await fetch(GEOCODE_URL + '?name=' + encodeURIComponent(q) + '&count=1&language=en&format=json');
  const data = await res.json();
  if (data.results && data.results.length) {
    const r = data.results[0];
    return {
      name: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
      lat: r.latitude,
      lon: r.longitude,
    };
  }
  return null;
}

export async function fetchConditions(lat, lon) {
  const marineParams = new URLSearchParams({
    latitude: lat, longitude: lon,
    hourly: 'wave_height,wind_wave_height,wave_period',
    forecast_days: 2, timezone: 'auto',
  });
  const forecastParams = new URLSearchParams({
    latitude: lat, longitude: lon,
    hourly: 'wind_speed_10m,wind_gusts_10m,weathercode',
    forecast_days: 2, timezone: 'auto',
  });
  const [marineRes, forecastRes] = await Promise.all([
    fetch(MARINE_URL + '?' + marineParams),
    fetch(FORECAST_URL + '?' + forecastParams),
  ]);
  return { marine: await marineRes.json(), forecast: await forecastRes.json() };
}

export function pickIndex(times) {
  if (!times || !times.length) return 0;
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(12, 0, 0, 0);
  let bestIdx = 0, bestDiff = Infinity;
  times.forEach((t, i) => {
    const diff = Math.abs(new Date(t) - tomorrow);
    if (diff < bestDiff) { bestDiff = diff; bestIdx = i; }
  });
  return bestIdx;
}

export function describeWeatherCode(code) {
  const map = {
    0:'clear sky',1:'mostly clear',2:'partly cloudy',3:'overcast',
    45:'fog',48:'depositing rime fog',
    51:'light drizzle',53:'drizzle',55:'dense drizzle',
    61:'light rain',63:'rain',65:'heavy rain',
    71:'light snow',73:'snow',75:'heavy snow',
    80:'rain showers',81:'rain showers',82:'violent rain showers',
    95:'thunderstorm',96:'thunderstorm with hail',99:'severe thunderstorm with hail',
  };
  return map[code] || 'mixed conditions';
}

export function isStormCode(code) { return code >= 95; }

export function computeVerdict({ waveM, windKmh, gustKmh, code }) {
  let level = 'safe';
  const reasons = [];
  if (waveM >= 2.0) {
    level = 'unsafe';
    reasons.push('waves near ' + waveM.toFixed(1) + ' m are rough for most small craft');
  } else if (waveM >= 1.0) {
    if (level !== 'unsafe') level = 'caution';
    reasons.push('waves around ' + waveM.toFixed(1) + ' m mean a bumpier ride');
  }
  if (windKmh >= 38) {
    level = 'unsafe';
    reasons.push('sustained wind near ' + Math.round(windKmh) + ' km/h is small-craft-advisory territory');
  } else if (windKmh >= 20) {
    if (level !== 'unsafe') level = 'caution';
    reasons.push('wind around ' + Math.round(windKmh) + ' km/h will kick up chop');
  }
  if (gustKmh && gustKmh >= 50) {
    level = 'unsafe';
    reasons.push('gusts up to ' + Math.round(gustKmh) + ' km/h can catch a boat off guard');
  }
  if (isStormCode(code)) {
    level = 'unsafe';
    reasons.push('the forecast calls for ' + describeWeatherCode(code) + ' - lightning and open water do not mix');
  }
  if (!reasons.length) reasons.push('wind, waves and sky all look manageable');
  return { level, reasons };
}
