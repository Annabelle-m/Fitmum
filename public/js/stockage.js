// Toutes les données vivent dans le localStorage du navigateur, sous une seule clé.
const KEY = 'coachmaison.v1';

export let D = {};
let redraw = () => {};

try {
  D = JSON.parse(localStorage.getItem(KEY) || '{}').D || {};
} catch {
  // Données illisibles ou stockage bloqué : on repart d'un état vide.
}

// L'affichage s'abonne ici pour se mettre à jour après chaque enregistrement.
export const onChange = (fn) => (redraw = fn);

export function put(key, value) {
  if (value) D[key] = value;
  else delete D[key];
  try {
    localStorage.setItem(KEY, JSON.stringify({ D }));
  } catch {
    // Stockage plein ou bloqué : l'appli continue avec les données en mémoire.
  }
  redraw();
}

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
