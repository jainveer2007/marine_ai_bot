/* =========================================================
   TIDEWATCH — marine safety chat assistant
   Pure HTML/CSS/JS. No build step, no API key.
   Live data: Open-Meteo (free, keyless) geocoding + marine + forecast APIs.
   Chat history persists in localStorage on this machine/browser.
   ========================================================= */

const LS_CHATS = 'tidewatch_chats_v1';
const LS_LOCATION = 'tidewatch_location_v1';
const LS_ACTIVE = 'tidewatch_active_v1';

const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const MARINE_URL  = 'https://marine-api.open-meteo.com/v1/marine';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

/* ---------------- state ---------------- */
let chats = loadJSON(LS_CHATS, []);          // [{id, title, messages:[{role,text,html,time}]}]
let activeId = localStorage.getItem(LS_ACTIVE) || null;
let location = loadJSON(LS_LOCATION, null);   // {name, lat, lon}

/* ---------------- DOM refs ---------------- */
const entriesList   = document.getElementById('entriesList');
const messagesEl    = document.getElementById('messages');
const welcomeEl     = document.getElementById('welcome');
const chatScroll    = document.getElementById('chatScroll');
const composerForm  = document.getElementById('composerForm');
const composerInput = document.getElementById('composerInput');
const portInput     = document.getElementById('portInput');
const portSetBtn    = document.getElementById('portSetBtn');
const portCurrent   = document.getElementById('portCurrent');
const newChatBtn    = document.getElementById('newChatBtn');
const horizon       = document.getElementById('horizon');
const horizonText   = document.getElementById('horizonText');

/* ---------------- init ---------------- */
function init(){
  if(!chats.length){
    activeId = createChat();
  } else if(!activeId || !chats.find(c=>c.id===activeId)){
    activeId = chats[0].id;
  }
  renderPort();
  renderSidebar();
  renderActiveChat();

  newChatBtn.addEventListener('click', ()=>{
    activeId = createChat();
    saveAll();
    renderSidebar();
    renderActiveChat();
  });

  portSetBtn.addEventListener('click', handleSetPort);
  portInput.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); handleSetPort(); }});

  composerForm.addEventListener('submit', e=>{
    e.preventDefault();
    const text = composerInput.value.trim();
    if(!text) return;
    composerInput.value='';
    handleUserMessage(text);
  });

  document.querySelectorAll('.suggestion-chip').forEach(btn=>{
    btn.addEventListener('click', ()=> handleUserMessage(btn.dataset.q));
  });
}

/* ---------------- persistence helpers ---------------- */
function loadJSON(key, fallback){
  try{
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  }catch(e){ return fallback; }
}
function saveAll(){
  localStorage.setItem(LS_CHATS, JSON.stringify(chats));
  localStorage.setItem(LS_ACTIVE, activeId || '');
}
function saveLocation(){
  localStorage.setItem(LS_LOCATION, JSON.stringify(location));
}

/* ---------------- chat management ---------------- */
function createChat(){
  const id = 'c' + Date.now();
  chats.unshift({ id, title:'New log entry', messages:[] });
  return id;
}
function getActiveChat(){ return chats.find(c=>c.id===activeId); }

function renderSidebar(){
  entriesList.innerHTML = '';
  chats.forEach(chat=>{
    const item = document.createElement('div');
    item.className = 'entry-item' + (chat.id===activeId ? ' active':'');
    item.innerHTML = `<span class="entry-title">${escapeHtml(chat.title)}</span><button class="entry-del" title="Delete entry">✕</button>`;
    item.querySelector('.entry-title').addEventListener('click', ()=>{
      activeId = chat.id;
      saveAll();
      renderSidebar();
      renderActiveChat();
    });
    item.querySelector('.entry-del').addEventListener('click', (e)=>{
      e.stopPropagation();
      chats = chats.filter(c=>c.id!==chat.id);
      if(activeId===chat.id){
        activeId = chats.length ? chats[0].id : createChat();
      }
      saveAll();
      renderSidebar();
      renderActiveChat();
    });
    entriesList.appendChild(item);
  });
}

function renderActiveChat(){
  const chat = getActiveChat();
  messagesEl.innerHTML = '';
  if(!chat || !chat.messages.length){
    welcomeEl.style.display = '';
  } else {
    welcomeEl.style.display = 'none';
    chat.messages.forEach(m=> appendBubble(m.role, m.html || escapeHtml(m.text), false));
  }
  chatScroll.scrollTop = chatScroll.scrollHeight;
  setHorizonState('idle', location ? `Ready — home port set to ${location.name}.` : 'Set a home port, then ask about tomorrow\'s water.');
}

/* ---------------- rendering a single message ---------------- */
function appendBubble(role, html, scroll=true){
  welcomeEl.style.display = 'none';
  const wrap = document.createElement('div');
  wrap.className = 'msg ' + role;
  const avatar = document.createElement('div');
  avatar.className = 'msg-avatar';
  avatar.textContent = role === 'user' ? '🎣' : '⚓';
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.innerHTML = html;
  wrap.appendChild(avatar);
  wrap.appendChild(bubble);
  messagesEl.appendChild(wrap);
  if(scroll) chatScroll.scrollTop = chatScroll.scrollHeight;
  return wrap;
}

function addTypingIndicator(){
  const wrap = appendBubble('bot', '<div class="typing"><span></span><span></span><span></span></div>');
  return wrap;
}

/* ---------------- horizon gauge (signature element) ---------------- */
function setHorizonState(state, text){
  horizon.classList.remove('state-safe','state-caution','state-unsafe','state-loading');
  if(state==='safe') horizon.classList.add('state-safe');
  else if(state==='caution') horizon.classList.add('state-caution');
  else if(state==='unsafe') horizon.classList.add('state-unsafe');
  else if(state==='loading') horizon.classList.add('state-loading');
  horizonText.textContent = text;
}

/* ---------------- port / location ---------------- */
function renderPort(){
  if(location){
    portCurrent.textContent = `${location.name}  ·  ${location.lat.toFixed(2)}, ${location.lon.toFixed(2)}`;
    portCurrent.classList.add('is-set');
    portInput.value = location.name;
  } else {
    portCurrent.textContent = 'No port set yet';
    portCurrent.classList.remove('is-set');
  }
}

async function handleSetPort(){
  const q = portInput.value.trim();
  if(!q) return;
  portSetBtn.disabled = true;
  portSetBtn.textContent = '…';
  try{
    const res = await fetch(`${GEOCODE_URL}?name=${encodeURIComponent(q)}&count=1&language=en&format=json`);
    const data = await res.json();
    if(data.results && data.results.length){
      const r = data.results[0];
      location = {
        name: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
        lat: r.latitude,
        lon: r.longitude
      };
      saveLocation();
      renderPort();
      setHorizonState('idle', `Home port set to ${location.name}. Ask about tomorrow's water.`);
    } else {
      setHorizonState('caution', `Couldn't find "${q}" — try a nearby larger town.`);
    }
  }catch(err){
    setHorizonState('caution', 'Could not reach the location service. Check your connection.');
  }
  portSetBtn.disabled = false;
  portSetBtn.textContent = 'Set';
}

/* ---------------- WMO weather code helper ---------------- */
function describeWeatherCode(code){
  const map = {
    0:'clear sky', 1:'mostly clear', 2:'partly cloudy', 3:'overcast',
    45:'fog', 48:'depositing rime fog',
    51:'light drizzle', 53:'drizzle', 55:'dense drizzle',
    61:'light rain', 63:'rain', 65:'heavy rain',
    71:'light snow', 73:'snow', 75:'heavy snow',
    80:'rain showers', 81:'rain showers', 82:'violent rain showers',
    95:'thunderstorm', 96:'thunderstorm with hail', 99:'severe thunderstorm with hail'
  };
  return map[code] || 'mixed conditions';
}
function isStormCode(code){ return code>=95; }

/* ---------------- fetch live conditions ---------------- */
async function fetchConditions(lat, lon){
  const marineParams = new URLSearchParams({
    latitude: lat, longitude: lon,
    hourly: 'wave_height,wind_wave_height,wave_period',
    forecast_days: 2, timezone: 'auto'
  });
  const forecastParams = new URLSearchParams({
    latitude: lat, longitude: lon,
    hourly: 'wind_speed_10m,wind_gusts_10m,weathercode',
    forecast_days: 2, timezone: 'auto'
  });

  const [marineRes, forecastRes] = await Promise.all([
    fetch(`${MARINE_URL}?${marineParams.toString()}`),
    fetch(`${FORECAST_URL}?${forecastParams.toString()}`)
  ]);
  const marine = await marineRes.json();
  const forecast = await forecastRes.json();
  return { marine, forecast };
}

// pick the hourly index closest to "tomorrow noon" local time, else next available
function pickIndex(times){
  if(!times || !times.length) return 0;
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate()+1, 12, 0, 0);
  let bestIdx = 0, bestDiff = Infinity;
  times.forEach((t, i)=>{
    const dt = new Date(t);
    const diff = Math.abs(dt - tomorrow);
    if(diff < bestDiff){ bestDiff = diff; bestIdx = i; }
  });
  return bestIdx;
}

function computeVerdict({waveM, windKmh, gustKmh, code}){
  let level = 'safe';
  const reasons = [];

  if(waveM >= 2.0){ level='unsafe'; reasons.push(`waves near ${waveM.toFixed(1)} m are rough for most small craft`); }
  else if(waveM >= 1.0){ if(level!=='unsafe') level='caution'; reasons.push(`waves around ${waveM.toFixed(1)} m mean a bumpier ride`); }

  if(windKmh >= 38){ level='unsafe'; reasons.push(`sustained wind near ${Math.round(windKmh)} km/h is small-craft-advisory territory`); }
  else if(windKmh >= 20){ if(level!=='unsafe') level='caution'; reasons.push(`wind around ${Math.round(windKmh)} km/h will kick up chop`); }

  if(gustKmh && gustKmh >= 50){ level='unsafe'; reasons.push(`gusts up to ${Math.round(gustKmh)} km/h can catch a boat off guard`); }

  if(isStormCode(code)){ level='unsafe'; reasons.push(`the forecast calls for ${describeWeatherCode(code)} — lightning and open water don't mix`); }

  if(!reasons.length) reasons.push('wind, waves and sky all look manageable');
  return { level, reasons };
}

/* ---------------- knowledge base (marine life & practices) ---------------- */
const KNOWLEDGE = [
  { keys:['red tide','algal bloom'], a:"A red tide is a bloom of algae that can discolor water and release toxins. Fish caught near one can be unsafe to eat, and the water itself can irritate skin and lungs. If you spot discolored water, dead fish along the shore, or a fish-kill smell, move to another spot and check local shellfish/fishing advisories before keeping your catch." },
  { keys:['life jacket','pfd','safety gear','what should i carry','what gear'], a:"For any trip out, worth having: a wearable life jacket per person, a whistle or air horn, a first-aid kit, a working VHF radio or a charged phone in a waterproof bag, a throw line, a bailer or bilge pump, and a way to signal at night (flares or a strobe). Check your boat's kill-switch/lanyard too if it has one." },
  { keys:['jellyfish','sting'], a:"Most jellyfish stings aren't dangerous but hurt. Rinse the area with vinegar or seawater (not fresh water, which can trigger more stinging cells), pick off any visible tentacle bits with tweezers, then apply heat if you have it. Get medical help for widespread stings, trouble breathing, or a known box-jellyfish area." },
  { keys:['shark'], a:"Sharks are drawn to bait, blood, and splashing more than to people. Fish with a bait bucket rather than loose chum where possible, keep catches out of the water once landed, and if one shows real interest, reel in and move rather than fighting it out at the rail." },
  { keys:['tide','high tide','low tide'], a:"Tides swing roughly every 6 hours between high and low. Many species — snook, redfish, flounder among them — feed hardest on a moving tide, especially the two hours around the turn. A big tidal range also means stronger current, which matters more for safety than for the bite." },
  { keys:['monsoon'], a:"Monsoon season brings sudden squalls, heavier swell, and fast-changing wind direction — even when the morning looks calm. If you're fishing through monsoon months, check the forecast the morning of, not just the night before, and have a firm turn-back time." },
  { keys:['tuna'], a:"Tuna generally run in open water following bait schools and temperature breaks — look for diving birds, current lines, and floating debris. They're strong, fast fish; make sure your line class matches what you're targeting so a hookup doesn't turn into a battle in worsening weather." },
  { keys:['mackerel'], a:"Mackerel travel in fast-moving schools near the surface, often chasing bait. Sudden surface activity — birds diving, water 'nervous' or rippling — is usually the tell. They tend to bite best in the low light of early morning and late afternoon." },
  { keys:['coral reef','coral'], a:"Reefs are slow-growing and easily damaged by anchors and careless fins. Use a mooring buoy where one's available, or anchor in sand well clear of coral. Reef fish also tend to hold near structure rather than open water, so working the edges usually beats fishing over the top." },
  { keys:['rip current','riptide'], a:"A rip current is a narrow band of water pulling straight out from shore — often visible as a calmer, choppier, or discolored channel between breaking waves. If you're caught in one, swim parallel to shore until you're free of it, then angle back in. Don't fight it head-on." },
  { keys:['lightning','thunder'], a:"Open water is one of the worst places to be in a lightning storm — there's no cover and your boat is often the tallest thing around. If thunder is audible, treat it as time to head in; don't wait to actually see lightning." },
  { keys:['storm surge','cyclone','hurricane','typhoon'], a:"If a storm system is tracking toward the coast, conditions can look deceptively fine right up until landfall while swell and surge build well ahead of it. Treat any named storm or cyclone warning within a couple of days of your trip as a hard stop, not a maybe." },
];

function lookupKnowledge(text){
  const lower = text.toLowerCase();
  return KNOWLEDGE.find(k => k.keys.some(key => lower.includes(key)));
}

/* ---------------- intent detection ---------------- */
const SAFETY_WORDS = ['safe','tomorrow','today','weather','wind','wave','storm','forecast','go out','head out','conditions','fishing tonight','tide report'];
function isSafetyQuestion(text){
  const lower = text.toLowerCase();
  return SAFETY_WORDS.some(w=>lower.includes(w));
}

/* ---------------- main message handler ---------------- */
async function handleUserMessage(text){
  const chat = getActiveChat();
  if(!chat) return;

  // record + render user message
  chat.messages.push({ role:'user', text, time:Date.now() });
  if(chat.title === 'New log entry'){
    chat.title = text.length > 42 ? text.slice(0,42)+'…' : text;
    renderSidebar();
  }
  appendBubble('user', escapeHtml(text));
  saveAll();

  const typingWrap = addTypingIndicator();

  let replyHtml;
  try{
    replyHtml = await buildReply(text);
  }catch(err){
    replyHtml = `<p>Something went wrong pulling that together. Try again in a moment.</p>`;
  }

  typingWrap.remove();
  appendBubble('bot', replyHtml);
  chat.messages.push({ role:'bot', text, html: replyHtml, time:Date.now() });
  saveAll();
}

async function buildReply(text){
  // 1) safety / conditions question
  if(isSafetyQuestion(text)){
    if(!location){
      setHorizonState('caution', 'No home port set — Tidewatch can\'t check live conditions yet.');
      return `<p>I don't have a port to check yet. Set your home port in the sidebar (any coastal town works) and ask me again — I'll pull live wind and wave data for it.</p>`;
    }
    setHorizonState('loading', `Checking conditions for ${location.name}…`);
    try{
      const { marine, forecast } = await fetchConditions(location.lat, location.lon);

      const mTimes = marine.hourly && marine.hourly.time ? marine.hourly.time : [];
      const fTimes = forecast.hourly && forecast.hourly.time ? forecast.hourly.time : [];
      const mi = pickIndex(mTimes);
      const fi = pickIndex(fTimes);

      const waveM   = (marine.hourly?.wave_height?.[mi]) ?? 0;
      const windKmh = (forecast.hourly?.wind_speed_10m?.[fi]) ?? 0;
      const gustKmh = (forecast.hourly?.wind_gusts_10m?.[fi]) ?? 0;
      const code    = (forecast.hourly?.weathercode?.[fi]) ?? 0;
      const whenLabel = fTimes[fi] ? new Date(fTimes[fi]).toLocaleString(undefined, { weekday:'short', hour:'numeric', minute:'2-digit' }) : 'the next window';

      const verdict = computeVerdict({ waveM, windKmh, gustKmh, code });
      setHorizonState(verdict.level, `${location.name} — ${verdict.level.toUpperCase()} around ${whenLabel}.`);

      const bannerLabel = verdict.level==='safe' ? 'Looks fishable' : verdict.level==='caution' ? 'Use judgment' : 'Not recommended';
      const bannerText = verdict.level==='safe' ? '✅ ' + bannerLabel : verdict.level==='caution' ? '⚠️ ' + bannerLabel : '⛔ ' + bannerLabel;

      return `
        <div class="verdict-banner ${verdict.level}">${bannerText}</div>
        <p>For <b>${escapeHtml(location.name)}</b>, near <b>${whenLabel}</b>: ${verdict.reasons.join('; ')}.</p>
        <div class="readout-row">
          <span class="readout-chip">Wave <b>${waveM.toFixed(1)} m</b></span>
          <span class="readout-chip">Wind <b>${Math.round(windKmh)} km/h</b></span>
          <span class="readout-chip">Gusts <b>${Math.round(gustKmh)} km/h</b></span>
          <span class="readout-chip">Sky <b>${describeWeatherCode(code)}</b></span>
        </div>
        <p>This is a first read from open forecast data, not a substitute for your local harbor advisory or coast guard bulletin — check those too before you leave the dock.</p>
      `;
    }catch(err){
      setHorizonState('caution', 'Could not reach the marine data service.');
      return `<p>I couldn't reach the marine data service just now — could be your connection or the service itself. Check a marine forecast source directly before heading out, and try me again shortly.</p>`;
    }
  }

  // 2) marine-life / knowledge question
  const hit = lookupKnowledge(text);
  if(hit){
    setHorizonState('idle', location ? `Ready — home port set to ${location.name}.` : 'Ask me about tomorrow\'s water any time.');
    return `<p>${hit.a}</p>`;
  }

  // 3) fallback
  setHorizonState('idle', location ? `Ready — home port set to ${location.name}.` : 'Set a home port, then ask about tomorrow\'s water.');
  return `<p>I'm built for two things: checking whether the water's safe to fish, and the basics of what's out there. Try "is it safe tomorrow", "what's the wind doing", or ask about a species, tides, or a hazard like rip currents or red tide.</p>`;
}

/* ---------------- utils ---------------- */
function escapeHtml(str){
  const d = document.createElement('div');
  d.textContent = str;
  return `<p>${d.innerHTML}</p>`;
}

init();
