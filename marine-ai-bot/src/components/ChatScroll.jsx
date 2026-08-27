import { useEffect, useRef } from "react";

const SUGGESTIONS = [
  { label: "Is it safe to fish tomorrow?",      q: "Is it safe to fish tomorrow?" },
  { label: "What's the wave height right now?", q: "What's the wave height right now?" },
  { label: "What is a red tide?",               q: "What should I do if I see a red tide?" },
  { label: "What gear should I carry?",         q: "What safety gear should I carry?" },
];

export default function ChatScroll({ messages, onSuggestion }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const hasMessages = messages.length > 0;

  return (
    <section className="chat-scroll" id="chatScroll" ref={scrollRef}>
      {!hasMessages && (
        <div className="welcome" id="welcome">
          <h1>Tidewatch</h1>
          <p>Ask before you cast off. Tidewatch checks wind, waves and weather where it can, and knows the basics of what's living out there.</p>
          <div className="suggestion-row">
            {SUGGESTIONS.map(s => (
              <button key={s.q} className="suggestion-chip" onClick={() => onSuggestion(s.q)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="messages" id="messages">
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            <div className="msg-avatar">{m.role === "user" ? "🎣" : "⚓"}</div>
            <div className="bubble" dangerouslySetInnerHTML={{ __html: m.html }} />
          </div>
        ))}
      </div>
    </section>
  );
}
