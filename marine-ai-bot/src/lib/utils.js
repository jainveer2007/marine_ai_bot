const SAFETY_WORDS = ['safe', 'tomorrow', 'today', 'weather', 'wind', 'wave', 'storm', 'forecast', 'go out', 'head out', 'conditions', 'fishing tonight', 'tide report'];

export function isSafetyQuestion(text) {
  const lower = text.toLowerCase();
  return SAFETY_WORDS.some(w => lower.includes(w));
}

export function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return '<p>' + d.innerHTML + '</p>';
}
