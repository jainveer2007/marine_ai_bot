export default function Logbook({ chats, activeId, location, portInput, onSetPort, onPortInputChange, onSelectChat, onDeleteChat }) {
  return (
    <aside className="logbook">
      <div className="logbook-brand">
        <span className="brand-mark">⚓</span>
        <div>
          <div className="brand-name">Tidewatch</div>
          <div className="brand-sub">deckhand&apos;s log</div>
        </div>
      </div>

      <div className="port-card">
        <div className="port-label">Home port</div>
        <div className="port-row">
          <input
            id="portInput"
            type="text"
            placeholder="Search a port or coastal town…"
            autoComplete="off"
            value={portInput}
            onChange={e => onPortInputChange(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); onSetPort(); } }}
          />
          <button id="portSetBtn" aria-label="Set port" onClick={onSetPort}>Set</button>
        </div>
        <div className={`port-current${location ? " is-set" : ""}`} id="portCurrent">
          {location ? `${location.name}  ·  ${location.lat.toFixed(2)}, ${location.lon.toFixed(2)}` : "No port set yet"}
        </div>
      </div>

      <div className="entries-label">Past entries</div>
      <div className="entries-list" id="entriesList">
        {chats.map(chat => (
          <div key={chat.id} className={`entry-item${chat.id === activeId ? " active" : ""}`}>
            <span className="entry-title" onClick={() => onSelectChat(chat.id)}>{chat.title}</span>
            <button className="entry-del" title="Delete entry" onClick={() => onDeleteChat(chat.id)}>✕</button>
          </div>
        ))}
      </div>

      <div className="logbook-foot">
        Tidewatch reads live wind &amp; wave data where it can. Always confirm with harbor advisories before heading out.
      </div>
    </aside>
  );
}
