import { $ } from './utils.js';
import { EX } from './data/exercices.js';
import { SE, LV } from './data/seances.js';
import { logs, put, settings } from './stockage.js';
import { clearFig, fig, hold } from './animation.js';

/* ---------- Programme ---------- */
let shift = 0;
export const nextSession = () => (shift = (shift + 1) % SE.length);

// Un exercice est écarté s'il sollicite une zone à ménager.
export const ok = (ex) => !EX[ex].no.some((z) => settings().zones.includes(z));

// Les 4 premières séances tournent ; Mobilité se choisit à la main.
export const cur = () => SE[((logs().filter((l) => l.n !== 'Marche').length % 4) + shift) % SE.length];

export function build(session, minutes) {
  const work = LV[settings().lvl][1];
  const kept = session.l.filter(ok);
  const extra = kept.length < 4 ? ['march', 'lateral', 'hanche', 'mollets', 'pont'].filter(ok) : [];
  const list = [...new Set([...kept, ...extra])];
  const steps = [
    { x: 'march', s: 60, g: 'Échauffement' },
    { x: ok('jack') ? 'jack' : ok('lateral') ? 'lateral' : 'march', s: 60, g: 'Échauffement' },
  ];
  for (let i = 0; i < minutes - 4; i++) {
    const isLast = i === minutes - 5;
    steps.push(
      { x: list[i % list.length], s: work, g: 'Tour ' + (1 + Math.floor(i / list.length)) },
      { x: isLast ? 'souffle' : list[(i + 1) % list.length], s: 60 - work, r: 1, g: 'Récupération' },
    );
  }
  steps.push({ x: 'souffle', s: 60, g: 'Retour au calme' }, { x: 'ischio', s: 60, g: 'Retour au calme' });
  return steps;
}

/* ---------- Son et écran allumé ---------- */
let sound = true,
  audio = null,
  lock = null;

function beep(freq, duration = 0.12) {
  if (!sound || !audio) return;
  try {
    const o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(t + duration);
  } catch {
    // Pas de son : la séance continue.
  }
}

/* ---------- Lecteur ---------- */
let P = null; // séance en cours
let onClose = () => {};

function begin() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
  } catch {
    // Audio indisponible.
  }
  navigator.wakeLock?.request('screen').then(
    (l) => (lock = l),
    () => {},
  );
  const session = cur();
  P = {
    n: session.n,
    l: [{ x: 'march', s: 8, r: 1, g: 'Prépare-toi', pre: 1 }, ...build(session, settings().dur)],
    i: 0,
    left: 0,
    done: 0,
    run: true,
  };
  $('play').hidden = false;
  $('pEnd').hidden = true;
  $('pBtns').style.display = '';
  $('pClock').hidden = false;
  step(0);
  $('pPause').focus();
}

function step(i) {
  if (i >= P.l.length) return finish();
  P.i = Math.max(0, i);
  const s = P.l[P.i],
    e = EX[s.x];
  Object.assign(P, { left: s.s * 1000, last: performance.now(), beep: 99, flip: false });
  fig('pFig', s.x);
  $('play').className = s.r ? 'rest' : '';
  $('pName').textContent = s.pre ? 'Prépare-toi' : s.r ? 'Récupère' : e.n;
  $('pTip').textContent = s.r ? `Ensuite : ${e.n}. ${e.how[0]}` : `${e.how[1]} ${e.tip}`;
  $('pStep').textContent = P.n + ', ' + s.g.toLowerCase();
  const next = P.l.slice(P.i + 1).find((y) => !y.r);
  $('pNext').textContent = s.r ? '' : next ? 'Ensuite : ' + EX[next.x].n : 'Dernier exercice';
  beep(s.r ? 440 : 880, 0.35);
  show();
}

function show() {
  if (!P || P.end) return;
  const s = P.l[P.i],
    c = Math.ceil(P.left / 1000);
  $('pClock').textContent = c >= 60 ? '1:00' : c;
  $('pPause').textContent = P.run ? 'Pause' : 'Reprendre';
  hold('pFig', !P.run);
  const sum = (l) => l.reduce((a, y) => a + y.s, 0);
  $('pBar').style.width = (100 * (sum(P.l.slice(0, P.i)) + s.s - P.left / 1000)) / sum(P.l) + '%';
  if (!s.r && EX[s.x].u && !P.flip && P.left < s.s * 500) {
    P.flip = true;
    fig('pFig', s.x, true);
    $('pTip').textContent = 'Change de côté.';
    beep(660, 0.3);
  }
}

// Le temps est mesuré avec performance.now() : il reste juste même si le minuteur ralentit.
function advance() {
  if (!P || P.end || !P.run) return;
  const now = performance.now(),
    dt = Math.min(now - P.last, P.left);
  P.last = now;
  P.left -= dt;
  if (!P.l[P.i].pre) P.done += dt;
  const c = Math.ceil(P.left / 1000);
  if (c <= 3 && c > 0 && c < P.beep) {
    P.beep = c;
    beep(520);
  }
  if (P.left <= 0) step(P.i + 1);
  else show();
}

function finish() {
  P.end = true;
  P.min = Math.max(1, Math.round(P.done / 60000));
  $('play').className = '';
  fig('pFig', 'souffle');
  hold('pFig', false);
  $('pBar').style.width = '100%';
  $('pStep').textContent = P.n;
  $('pName').textContent = `Bravo, ${P.min} min de faites !`;
  $('pTip').textContent = 'Comment as-tu trouvé cette séance ?';
  $('pClock').hidden = true;
  $('pNext').textContent = '';
  $('pBtns').style.display = 'none';
  $('pEnd').hidden = false;
  [660, 880, 1100].forEach((f, i) => setTimeout(beep, i * 160, f, 0.3));
}

function save(rating) {
  shift = 0;
  const at = Date.now();
  put('log-' + at, { t: 'log', n: P.n, min: P.min, r: rating, at });
}

function close() {
  P = null;
  $('play').hidden = true;
  clearFig('pFig');
  lock?.release().catch(() => {});
  lock = null;
  onClose();
  $('start').focus();
}

function rate(rating) {
  save(rating);
  close();
  const recent = logs()
      .filter((x) => x.r)
      .slice(0, 3),
    { lvl } = settings();
  if (recent.length === 3 && recent.every((x) => x.r === 'Facile') && lvl < 3)
    $('tip').textContent =
      `Trois séances faciles de suite : tu peux passer au niveau « ${LV[lvl + 1][0]} » dans ton profil.`;
  else if (rating === 'Dur')
    $('tip').textContent =
      'Séance trop dure ? La prochaine fois, prends 5 minutes de moins ou la séance Mobilité. Ralentir fait partie du plan.';
}

export function initSeance(afterClose) {
  onClose = afterClose;
  $('start').onclick = begin;
  $('pPause').onclick = () => {
    P.run = !P.run;
    P.last = performance.now();
    show();
  };
  $('pSkip').onclick = () => step(P.i + 1);
  $('pPrev').onclick = () => step(P.i - 1);
  $('pSnd').onclick = () => {
    sound = !sound;
    $('pSnd').textContent = sound ? 'Son : oui' : 'Son : non';
  };
  $('pQuit').onclick = () => {
    // Moins de 2 minutes faites : on quitte sans rien enregistrer.
    if (!P.end && P.done >= 120000) return finish();
    if (P.end) save('');
    close();
  };
  $('pEnd').onclick = (e) => e.target.dataset.rate && rate(e.target.dataset.rate);
  setInterval(advance, 200);
}
