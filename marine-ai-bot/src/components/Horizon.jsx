export default function Horizon({ state, text }) {
  return (
    <header className={`horizon state-${state}`} id="horizon">
      <svg className="horizon-svg" id="horizonSvg" viewBox="0 0 1000 60" preserveAspectRatio="none">
        <path id="horizonWave" d="M0,30 Q125,10 250,30 T500,30 T750,30 T1000,30" />
      </svg>
      <div className="horizon-readout">
        <span className="verdict-dot" id="verdictDot"></span>
        <span id="horizonText">{text}</span>
      </div>
    </header>
  );
}
