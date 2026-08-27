import { useState, useCallback } from "react";
import Logbook from "./components/Logbook";
import Horizon from "./components/Horizon";
import ChatScroll from "./components/ChatScroll";
import Composer from "./components/Composer";
import { loadJSON, saveAll, saveLocation, LS_CHATS, LS_LOCATION, LS_ACTIVE } from "./lib/storage";
import { geocodePort, fetchConditions, pickIndex, computeVerdict, describeWeatherCode } from "./lib/api";
import { lookupKnowledge } from "./lib/knowledge";
import { isSafetyQuestion, escapeHtml } from "./lib/utils";

function createChat() {
  return { id: "c" + Date.now(), title: "New log entry", messages: [] };
}

function initChats() {
  const stored = loadJSON(LS_CHATS, []);
  if (!stored.length) { const c = createChat(); return [c]; }
  return stored;
}

export default function App() {
  const [chats, setChats]         = useState(initChats);
  const [activeId, setActiveId]   = useState(() => {
    const stored = localStorage.getItem(LS_ACTIVE);
    const all = loadJSON(LS_CHATS, []);
    if (stored && all.find(c => c.id === stored)) return stored;
    return all[0]?.id || null;
  });
  const [location, setLocation]   = useState(() => loadJSON(LS_LOCATION, null));
  const [portInput, setPortInput] = useState(() => { const l = loadJSON(LS_LOCATION, null); return l ? l.name : ""; });
  const [horizon, setHorizon]     = useState({ state: "idle", text: "Set a home port, then ask about tomorrow's water." });

  const activeChat = chats.find(c => c.id === activeId);
  const activeMessages = activeChat ? activeChat.messages : [];

  // ---- persist helpers ----
  function persist(newChats, newActiveId) {
    saveAll(newChats, newActiveId);
  }

  // ---- horizon ----
  function setHorizonState(state, text) {
    setHorizon({ state, text });
  }

  // ---- port ----
  async function handleSetPort() {
    const q = portInput.trim();
    if (!q) return;
    try {
      const loc = await geocodePort(q);
      if (loc) {
        setLocation(loc);
        saveLocation(loc);
        setPortInput(loc.name);
        setHorizonState("idle", `Home port set to ${loc.name}. Ask about tomorrow's water.`);
      } else {
        setHorizonState("caution", `Couldn't find "${q}" — try a nearby larger town.`);
      }
    } catch {
      setHorizonState("caution", "Could not reach the location service. Check your connection.");
    }
  }

  // ---- chat management ----
  function handleSelectChat(id) {
    setActiveId(id);
    persist(chats, id);
    const chat = chats.find(c => c.id === id);
    setHorizonState("idle", location ? `Ready — home port set to ${location.name}.` : "Set a home port, then ask about tomorrow's water.");
  }

  function handleDeleteChat(id) {
    let newChats = chats.filter(c => c.id !== id);
    let newActive = activeId;
    if (newChats.length === 0) { const c = createChat(); newChats = [c]; newActive = c.id; }
    else if (activeId === id) newActive = newChats[0].id;
    setChats(newChats);
    setActiveId(newActive);
    persist(newChats, newActive);
  }

  // ---- message building ----
  async function buildReply(text) {
    if (isSafetyQuestion(text)) {
      if (!location) {
        setHorizonState("caution", "No home port set — Tidewatch can't check live conditions yet.");
        return `<p>I don't have a port to check yet. Set your home port in the sidebar (any coastal town works) and ask me again — I'll pull live wind and wave data for it.</p>`;
      }
      setHorizonState("loading", `Checking conditions for ${location.name}…`);
      try {
        const { marine, forecast } = await fetchConditions(location.lat, location.lon);
        const mTimes = marine.hourly?.time ?? [];
        const fTimes = forecast.hourly?.time ?? [];
        const mi = pickIndex(mTimes), fi = pickIndex(fTimes);
        const waveM   = marine.hourly?.wave_height?.[mi] ?? 0;
        const windKmh = forecast.hourly?.wind_speed_10m?.[fi] ?? 0;
        const gustKmh = forecast.hourly?.wind_gusts_10m?.[fi] ?? 0;
        const code    = forecast.hourly?.weathercode?.[fi] ?? 0;
        const whenLabel = fTimes[fi] ? new Date(fTimes[fi]).toLocaleString(undefined, { weekday:"short", hour:"numeric", minute:"2-digit" }) : "the next window";
        const verdict = computeVerdict({ waveM, windKmh, gustKmh, code });
        setHorizonState(verdict.level, `${location.name} — ${verdict.level.toUpperCase()} around ${whenLabel}.`);
        const bannerText = verdict.level==="safe" ? "✅ Looks fishable" : verdict.level==="caution" ? "⚠️ Use judgment" : "⛔ Not recommended";
        return `
          <div class="verdict-banner ${verdict.level}">${bannerText}</div>
          <p>For <b>${location.name}</b>, near <b>${whenLabel}</b>: ${verdict.reasons.join("; ")}.</p>
          <div class="readout-row">
            <span class="readout-chip">Wave <b>${waveM.toFixed(1)} m</b></span>
            <span class="readout-chip">Wind <b>${Math.round(windKmh)} km/h</b></span>
            <span class="readout-chip">Gusts <b>${Math.round(gustKmh)} km/h</b></span>
            <span class="readout-chip">Sky <b>${describeWeatherCode(code)}</b></span>
          </div>
          <p>This is a first read from open forecast data, not a substitute for your local harbor advisory or coast guard bulletin — check those too before you leave the dock.</p>
        `;
      } catch {
        setHorizonState("caution", "Could not reach the marine data service.");
        return `<p>I couldn't reach the marine data service just now. Check a marine forecast source directly before heading out, and try me again shortly.</p>`;
      }
    }
    const hit = lookupKnowledge(text);
    if (hit) {
      setHorizonState("idle", location ? `Ready — home port set to ${location.name}.` : "Ask me about tomorrow's water any time.");
      return `<p>${hit.a}</p>`;
    }
    setHorizonState("idle", location ? `Ready — home port set to ${location.name}.` : "Set a home port, then ask about tomorrow's water.");
    return `<p>I'm built for two things: checking whether the water's safe to fish, and the basics of what's out there. Try "is it safe tomorrow", "what's the wind doing", or ask about a species, tides, or a hazard like rip currents or red tide.</p>`;
  }

  const handleUserMessage = useCallback(async (text) => {
    if (!text.trim()) return;
    const userHtml = escapeHtml(text);

    // typing indicator message
    const typingMsg = { role: "bot", html: '<div class="typing"><span></span><span></span><span></span></div>', _typing: true };

    setChats(prev => {
      const next = prev.map(c => {
        if (c.id !== activeId) return c;
        const title = c.title === "New log entry" ? (text.length > 42 ? text.slice(0,42)+"…" : text) : c.title;
        return { ...c, title, messages: [...c.messages, { role:"user", html: userHtml }, typingMsg] };
      });
      persist(next, activeId);
      return next;
    });

    let replyHtml;
    try { replyHtml = await buildReply(text); }
    catch { replyHtml = `<p>Something went wrong pulling that together. Try again in a moment.</p>`; }

    setChats(prev => {
      const next = prev.map(c => {
        if (c.id !== activeId) return c;
        const msgs = c.messages.filter(m => !m._typing);
        return { ...c, messages: [...msgs, { role:"bot", html: replyHtml }] };
      });
      persist(next, activeId);
      return next;
    });
  }, [activeId, location]);

  return (
    <div className="app">
      <Logbook
        chats={chats}
        activeId={activeId}
        location={location}
        portInput={portInput}
        onSetPort={handleSetPort}
        onPortInputChange={setPortInput}
        onSelectChat={handleSelectChat}
        onDeleteChat={handleDeleteChat}
      />
      <main className="deck">
        <Horizon state={horizon.state} text={horizon.text} />
        <ChatScroll messages={activeMessages} onSuggestion={handleUserMessage} />
        <Composer onSubmit={handleUserMessage} />
      </main>
    </div>
  );
}
