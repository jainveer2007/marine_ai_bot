# Tidewatch — Marine Safety Chat Assistant

A ChatGPT-style chat interface with a marine/fisherman theme. Ask it things like
*"is it safe to fish tomorrow?"* and it checks live wind, wave, and weather data
for whatever port you set, then gives a plain-language safety verdict. It also
answers common questions about marine life and hazards (tides, red tide,
jellyfish, rip currents, sharks, storm gear, etc).

No backend, no API key, no build step — just three files.

## Run it

**Easiest:** double-click `index.html` to open it in a browser.

**Better (recommended):** in VS Code, install the "Live Server" extension,
right-click `index.html` → "Open with Live Server". This avoids any
`file://` quirks with the live data fetches and auto-reloads while you edit.

## What's inside

```
marine-ai-bot/
├── index.html    — page structure (sidebar log, horizon gauge, chat, composer)
├── style.css     — deep-ocean theme, all colors as CSS variables at the top
├── script.js     — chat logic, chat history, live data fetch, reply logic
└── README.md
```

## How it works

- **Chat history** is saved to the browser's `localStorage`, per-device. Each
  conversation ("log entry") persists across reloads, has its own title, and
  can be deleted from the sidebar.
- **Home port**: type any coastal town into the sidebar and hit "Set". This
  geocodes it (free, keyless [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api))
  and stores the coordinates locally.
- **Safety questions** (containing words like "safe", "tomorrow", "wind",
  "storm", "forecast"...) trigger a live lookup against Open-Meteo's free
  [Marine](https://open-meteo.com/en/docs/marine-weather-api) and
  [Forecast](https://open-meteo.com/en/docs/) APIs for wave height, wind
  speed, gusts, and sky conditions near tomorrow noon at your set port. A
  simple rule-based verdict (`safe` / `caution` / `unsafe`) is computed from
  configurable thresholds in `script.js` → `computeVerdict()`.
- **Marine-life / hazard questions** are answered from a small hand-written
  knowledge base in `script.js` → `KNOWLEDGE`. Add more entries there any
  time — each one is just `{ keys: [...], a: "..." }`.
- The **horizon gauge** at the top of the chat (the wavy line) is a status
  strip: it turns seafoam/amber/coral to match the last safety verdict.

## Customizing

- **Safety thresholds** — edit `computeVerdict()` in `script.js`. Current
  defaults (rough, for small craft): waves ≥1.0 m = caution, ≥2.0 m = unsafe;
  wind ≥20 km/h = caution, ≥38 km/h = unsafe; any thunderstorm code = unsafe.
  Tune these to your local coast guard's small-craft-advisory numbers.
- **Knowledge base** — add entries to `KNOWLEDGE` in `script.js`.
- **Colors / fonts** — all in the `:root` block at the top of `style.css`.
- **Swap in a real LLM** — right now, `buildReply()` in `script.js` is
  rule-based (keyword matching + live data). To hook up a real AI model for
  open-ended questions, replace the fallback branch at the bottom of
  `buildReply()` with a call to your model provider's chat API, keeping the
  live-data safety-check branch as-is (that part should stay deterministic,
  not left to a language model to estimate).

## A note on the safety verdicts

The live data comes from open forecast models, not an official marine
advisory. Tidewatch says as much in its replies. Treat it as a fast first
read, not a replacement for your local harbor office, coast guard bulletin,
or your own judgment on the day.
