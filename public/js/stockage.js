// Les données sont toujours écrites d'abord dans ce navigateur.
// Sans compte, elles y restent. Avec un compte, synchro.js les envoie aussi à la base.
const GUEST = 'coachmaison.v1';
const ACCOUNT = 'fitmum.compte.';

export let D = {};
let storageKey = GUEST;
let pending = new Set(); // éléments modifiés, pas encore envoyés à la base
let redraw = () => {};
let send = () => {};

function read(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    return { D: saved.D || {}, P: saved.P || [] };
  } catch {
    return { D: {}, P: [] }; // données illisibles ou stockage bloqué
  }
}

function keep() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(storageKey === GUEST ? { D } : { D, P: [...pending] }));
    return true;
  } catch {
    return false; // stockage plein ou bloqué : l'appli continue avec les données en mémoire
  }
}

const remove = (key) => {
  try {
    localStorage.removeItem(key);
  } catch {
    // Stockage bloqué : il n'y avait rien à retirer.
  }
};

D = read(GUEST).D;

// L'affichage et la synchronisation s'abonnent ici.
export const onChange = (fn) => (redraw = fn);
export const onSave = (fn) => (send = fn);

export function put(key, value) {
  if (value) D[key] = value;
  else delete D[key];
  if (storageKey !== GUEST) pending.add(key);
  keep();
  redraw();
  send();
}

/* ---------- Comptes ---------- */
export function openAccount(userId) {
  storageKey = ACCOUNT + userId;
  const saved = read(storageKey);
  D = saved.D;
  pending = new Set(saved.P);
  redraw();
}

// Revient aux données sans compte et efface de cet appareil celles du compte.
export function closeAccount() {
  if (storageKey !== GUEST) remove(storageKey);
  storageKey = GUEST;
  D = read(GUEST).D;
  pending = new Set();
  redraw();
}

export const pendingChanges = () => [...pending].map((key) => ({ key, value: D[key] }));

// Un élément modifié pendant l'envoi reste en attente.
export function markSent(changes) {
  for (const { key, value } of changes) if (D[key] === value) pending.delete(key);
  keep();
}

// Remplace les données par celles de la base, sauf les modifications locales en attente.
export function applyRemote(remote) {
  const merged = { ...remote };
  for (const key of pending) {
    if (D[key]) merged[key] = D[key];
    else delete merged[key];
  }
  D = merged;
  keep();
  redraw();
}

// Ajoute au compte ce qui a été noté sans compte. En cas de doublon, le compte gagne.
export function importGuest() {
  const guest = read(GUEST).D;
  if (!Object.keys(guest).length) return;
  for (const [key, value] of Object.entries(guest)) {
    if (key === 'courses' && D.courses) {
      const known = new Set(D.courses.l.map((x) => x.n));
      D.courses = { t: 'shop', l: [...D.courses.l, ...value.l.filter((x) => !known.has(x.n))] };
    } else if (D[key]) continue;
    else D[key] = value;
    pending.add(key);
  }
  // Les données sans compte ne sont retirées qu'une fois bien copiées.
  if (keep()) remove(GUEST);
  redraw();
}

/* ---------- Lecture ---------- */
// Types enregistrés : log (séance), w (pesée), fav (repas gardé), shop (courses), set (réglages).
export const all = (type) =>
  Object.entries(D)
    .filter(([, v]) => v.t === type)
    .map(([k, v]) => ({ ...v, k }));

export const logs = () => all('log').sort((a, b) => b.at - a.at);
export const weights = () => all('w').sort((a, b) => (a.d < b.d ? -1 : 1));

const DEFAULTS = {
  lvl: 1,
  n: 3,
  zones: [],
  loss: null,
  dur: 15,
  bud: 0,
  mom: 'Repas',
  pers: '2',
  tps: '30',
  avoid: '',
};
export const settings = () => ({ ...DEFAULTS, ...(D.reglages || {}) });
export const saveSettings = (changes) => put('reglages', { ...(D.reglages || {}), ...changes, t: 'set' });
