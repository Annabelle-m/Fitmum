import { $, chips, day, esc, fr, num } from './utils.js';
import { LV } from './data/seances.js';
import { logs, put, saveSettings, settings, weights } from './stockage.js';

const ZONES = ['Genoux', 'Dos', 'Poignets', 'Épaules'];

/* ---------- Objectif ---------- */
// null si l'objectif ferait descendre sous un IMC de 18,5.
function goal(S) {
  const target = S.w0 - S.loss;
  const low = S.cm ? 18.5 * (S.cm / 100) ** 2 : 0;
  return target <= Math.max(40, low) ? null : target;
}

function milestone(S, now) {
  if (!S.w0) return "Note ton poids de départ dans ton profil, plus bas : on découpera l'objectif en petites étapes.";
  if (!S.loss) return 'Ajoute ton objectif dans ton profil, plus bas, pour voir ta prochaine étape.';
  const target = goal(S);
  if (!target) return 'Cet objectif descendrait trop bas pour ta taille. Fixe-le avec ton médecin.';
  if (now <= target) return 'Objectif atteint ! Place à la stabilisation.';
  let k = 1;
  while (S.w0 * (1 - 0.05 * k) >= now) k++;
  const next = Math.max(target, S.w0 * (1 - 0.05 * k));
  return `Prochaine étape : ${fr(next)} kg, soit encore ${fr(now - next)} kg. On avance par paliers de 5 % : perdre déjà 5 à 10 % de son poids réduit le risque de diabète de type 2 (HAS). Vise 0,5 à 1 kg par semaine au maximum ; des pauses sont normales.`;
}

/* ---------- Courbe ---------- */
function chart(W) {
  const el = $('wChart'),
    w = el.clientWidth;
  if (!w) return;
  const box = `<rect width="${w}" height="210" rx="16" fill="var(--card)"/>`;
  const points = W.map((x) => [new Date(x.d + 'T12:00').getTime(), x.kg]);
  if (points.length < 2) {
    el.innerHTML = `${box}<text x="${w / 2}" y="108" text-anchor="middle" font-size="15" fill="var(--soft)">La courbe apparaît dès ta 2e pesée</text>`;
    return;
  }
  const kilos = points.map((p) => p[1]),
    first = points[0],
    last = points.at(-1);
  const lo = Math.min(...kilos) - 1,
    hi = Math.max(...kilos) + 1;
  const x = (t) => 16 + ((w - 32) * (t - first[0])) / (last[0] - first[0]);
  const y = (v) => 36 + (130 * (hi - v)) / (hi - lo);
  const date = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const text = (X, Y, anchor, s) =>
    `<text x="${X}" y="${Y}" text-anchor="${anchor}" font-size="14" fill="var(--ink)">${s}</text>`;
  el.innerHTML =
    box +
    `<polyline points="${points.map((p) => x(p[0]) + ' ' + y(p[1])).join(' ')}" fill="none" stroke="var(--rasp)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>` +
    points.map((p) => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="5" fill="var(--rasp)"/>`).join('') +
    text(16, y(first[1]) - 13, 'start', fr(first[1]) + ' kg') +
    text(w - 16, y(last[1]) - 13, 'end', fr(last[1]) + ' kg') +
    text(16, 196, 'start', date(first[0])) +
    text(w - 16, 196, 'end', date(last[0]));
}

/* ---------- Affichage ---------- */
export function drawSuivi() {
  const S = settings(),
    L = logs(),
    W = weights();
  const now = W.at(-1)?.kg ?? S.w0;
  const lost = S.w0 && now ? S.w0 - now : null;
  const sign = lost > 0 ? '−' : lost < 0 ? '+' : '';
  $('nums').innerHTML = [
    [L.filter((l) => l.n !== 'Marche').length, 'séances faites'],
    [L.reduce((a, l) => a + l.min, 0), 'minutes en tout'],
    [lost == null ? '–' : sign + fr(Math.abs(lost)), 'kg depuis le départ'],
  ]
    .map(([b, t]) => `<div><b>${b}</b>${t}</div>`)
    .join('');
  $('mile').textContent = milestone(S, now);
  chart(W);

  const history = [
    ...L.map((l) => ({ k: l.k, at: l.at, a: `${l.n}, ${l.min} min${l.r ? ` (${l.r.toLowerCase()})` : ''}` })),
    ...W.map((w) => ({ k: w.k, at: w.at, a: `Pesée : ${fr(w.kg)} kg` })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 20);
  const long = { weekday: 'long', day: 'numeric', month: 'long' };
  $('hist').innerHTML = history.length
    ? history
        .map(
          (h) =>
            `<li><span>${esc(h.a)}<br><span class="sub">${new Date(h.at).toLocaleDateString('fr-FR', long)}</span></span><button class="txt" data-del="${esc(h.k)}">Supprimer</button></li>`,
        )
        .join('')
    : '<li class="sub">Tes séances et tes pesées s\'afficheront ici.</li>';

  chips(
    'lvls',
    Object.entries(LV).map(([k, v]) => [k, v[0]]),
    (v) => v == S.lvl,
    (v) => saveSettings({ lvl: +v }),
  );
  chips(
    'ns',
    [2, 3, 4, 5].map((x) => [x, x]),
    (v) => v == S.n,
    (v) => saveSettings({ n: +v }),
  );
  chips(
    'zones',
    ZONES.map((z) => [z, z]),
    (v) => S.zones.includes(v),
    (v) => saveSettings({ zones: S.zones.includes(v) ? S.zones.filter((z) => z !== v) : [...S.zones, v] }),
  );
}

// Une saisie en cours n'est pas remplacée, sauf si on change de compte.
export function fillFields(accountChanged = false) {
  const S = settings();
  for (const i of ['pers', 'tps', 'avoid', 'w0', 'cm', 'loss']) {
    if (accountChanged) delete $(i).dataset.dirty;
    if ($(i).dataset.dirty) continue;
    $(i).value = S[i] ?? '';
  }
}

/* ---------- Actions ---------- */
function addWeight() {
  const v = num($('kg').value);
  if (!(v >= 35 && v <= 300)) {
    $('kgMsg').textContent = 'Entre un poids entre 35 et 300 kg.';
    return;
  }
  $('kg').value = '';
  $('kgMsg').textContent = "C'est noté.";
  put('w-' + day(), { t: 'w', d: day(), kg: v, at: Date.now() });
  if (!settings().w0) {
    saveSettings({ w0: v });
    $('w0').value = v;
  }
}

function saveProfile() {
  const limits = { w0: [35, 300], cm: [120, 220], loss: [0, 150] },
    out = {};
  for (const [id, [min, max]] of Object.entries(limits)) {
    const v = num($(id).value);
    if ($(id).value && !(v >= min && v <= max)) {
      $('setMsg').textContent = "Vérifie le poids, la taille (en cm) et l'objectif.";
      return;
    }
    out[id] = v || null;
  }
  for (const id of Object.keys(limits)) delete $(id).dataset.dirty;
  saveSettings({ ...out, ok: true });
  $('setMsg').textContent = 'Profil enregistré.';
}

export function initSuivi() {
  for (const id of ['w0', 'cm', 'loss']) $(id).oninput = () => ($(id).dataset.dirty = '1');
  $('kgAdd').onclick = addWeight;
  $('saveSet').onclick = saveProfile;
  $('hist').onclick = (e) => e.target.dataset.del && put(e.target.dataset.del, null);
  new ResizeObserver(() => chart(weights())).observe($('wChart'));
}
