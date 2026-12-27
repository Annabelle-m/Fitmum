import { $ } from './utils.js';
import { EX, PHOTO, SUITE } from './data/exercices.js';

const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const live = {}; // zone d'affichage -> exercice en cours
let last = 0;

export const pic = (ex) => `<img src="${PHOTO[ex].at(-1)}" class="ph" alt="" loading="lazy" width="560" height="560">`;

// Installe les photos d'un exercice dans une zone. flip : image en miroir pour l'autre côté.
export function fig(id, ex, flip = false) {
  live[id] = { ex, c: live[id]?.ex === ex ? live[id].c : 0 };
  const el = $(id);
  el.querySelectorAll('img').forEach((x) => x.remove());
  el.classList.add('photo');
  el.classList.toggle('miroir', flip);
  PHOTO[ex].forEach((src, i) => {
    const img = new Image();
    img.alt = '';
    img.src = src;
    if (i) img.className = 'b';
    el.append(img);
  });
}

export const hold = (id, paused) => live[id] && (live[id].hold = paused);
export const clearFig = (id) => delete live[id];

// Numéro de la photo à montrer après c mouvements.
function frameAt(ex, c, count) {
  if (SUITE.includes(ex)) {
    const t = c % 1;
    if (still) return 2;
    return t < 0.3 ? 0 : t < 0.5 ? 1 : t < 0.8 ? 2 : 1;
  }
  if (still) return count - 1;
  if (count > 2) return [0, 1, 0, 2][Math.floor(c * 2) % 4];
  return Math.floor(c * 2) % 2;
}

// Une seule zone est animée à la fois : la séance, puis la fiche, puis l'accueil.
export function tick(ms) {
  requestAnimationFrame(tick);
  const id = ['pFig', 'dFig', 'hFig'].find((k) => live[k] && $(k).getClientRects().length);
  const dt = Math.min(ms - last, 100);
  last = ms;
  if (!id || document.hidden) return;
  const l = live[id];
  if (!l.hold) l.c += dt / 1000 / (EX[l.ex].v * 1.15);
  const imgs = [...$(id).querySelectorAll('img')];
  const k = frameAt(l.ex, l.c, imgs.length);
  const suite = SUITE.includes(l.ex);
  imgs.forEach((x, i) => x.classList.toggle('vu', suite ? i <= k : i === k));
}
