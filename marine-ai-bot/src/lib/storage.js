export const LS_CHATS    = 'tidewatch_chats_v1';
export const LS_LOCATION = 'tidewatch_location_v1';
export const LS_ACTIVE   = 'tidewatch_active_v1';

export function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) { return fallback; }
}

export function saveAll(chats, activeId) {
  localStorage.setItem(LS_CHATS, JSON.stringify(chats));
  localStorage.setItem(LS_ACTIVE, activeId || '');
}

export function saveLocation(location) {
  localStorage.setItem(LS_LOCATION, JSON.stringify(location));
}
