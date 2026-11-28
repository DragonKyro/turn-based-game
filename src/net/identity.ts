// Device identity for online play: a persistent UUID (owns seats) and a display name.
// `?fresh` in the URL keeps both in sessionStorage so two tabs act as two devices.

const fresh = typeof location !== 'undefined' && new URLSearchParams(location.search).has('fresh');
const store = (): Storage => (fresh ? sessionStorage : localStorage);

export function freshTabMode(): boolean {
  return fresh;
}

export function deviceUuid(): string {
  const k = 'gridfall.uuid';
  let id = store().getItem(k);
  if (!id) {
    id = crypto.randomUUID();
    store().setItem(k, id);
  }
  return id;
}

export function savedName(): string {
  return store().getItem('gridfall.name') ?? '';
}

export function saveName(name: string) {
  store().setItem('gridfall.name', name.slice(0, 24));
}

export function roomFromUrl(): string | null {
  const r = new URLSearchParams(location.search).get('room');
  return r && /^[A-Z0-9]{4,6}$/.test(r.toUpperCase()) ? r.toUpperCase() : null;
}

export function setRoomInUrl(code: string | null) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  history.replaceState(null, '', url.toString());
}

export function inviteLink(code: string): string {
  const url = new URL(location.href);
  url.search = '';
  url.searchParams.set('room', code);
  return url.toString();
}
