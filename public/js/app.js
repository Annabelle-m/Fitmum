import { $, chips, day } from './utils.js';
import { EX } from './data/exercices.js';
import { TIPS } from './data/seances.js';
import { D, logs, onChange, put, saveSettings, settings } from './stockage.js';
import { fig, pic, tick } from './animation.js';
import { cur, initSeance, nextSession, ok } from './seance.js';
import { drawMeals, initRepas } from './repas.js';
import { initCoach } from './coach.js';
import { drawSuivi, fillFields, initSuivi } from './suivi.js';
import { initCompte } from './compte.js';

/* ---------- Accueil ---------- */
let heroEx = '',
  lastWalk = null;

function monday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

function drawHome() {
  const S = settings(),
    session = cur();
  $('hKind').textContent = 'Ta prochaine séance';
  $('hName').textContent = session.n;
  $('hWhy').textContent = session.why;
  const ex = ok(session.f) ? session.f : session.l.find(ok) || 'march';
  if (heroEx !== ex) {
    heroEx = ex;
    fig('hFig', ex);
  }
  chips(
    'durs',
    [10, 15, 20, 25].map((x) => [x, x + ' min']),
    (v) => v == S.dur,
    (v) => saveSettings({ dur: +v }),
  );
  $('welcome').hidden = !!S.ok;

  const start = monday(),
    week = logs().filter((l) => l.at >= start.getTime());
  const total = (l) => l.reduce((a, x) => a + x.min, 0);
  const minutes = total(week),
    count = week.filter((l) => l.n !== 'Marche').length;
  $('week').innerHTML = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
    .map((letter, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const t = total(week.filter((x) => day(new Date(x.at)) === day(d)));
      return `<div>${letter}<i class="${t ? 'on' : ''} ${day(d) === day() ? 'now' : ''}">${t || ''}</i></div>`;
    })
    .join('');
  $('wkTxt').textContent = `${count} séance${count > 1 ? 's' : ''} sur ${S.n}, ${minutes} min d'activité`;
  $('wkBar').style.width = Math.min(100, minutes / 1.5) + '%'; // 150 min = 100 %
  $('undoWalk').hidden = !D[lastWalk];
  $('tip').textContent = TIPS[Math.floor(Date.now() / 864e5) % TIPS.length];
}

function initHome() {
  $('other').onclick = () => {
    nextSession();
    draw();
  };
  $('toSet').onclick = () => {
    go('suivi');
    $('setH').scrollIntoView();
  };
  $('t-jour').addEventListener('click', (e) => {
    const min = +e.target.dataset.walk;
    if (!min) return;
    const at = Date.now();
    lastWalk = 'log-' + at;
    put(lastWalk, { t: 'log', n: 'Marche', min, at });
  });
  $('undoWalk').onclick = () => put(lastWalk, null);
}

/* ---------- Exercices ---------- */
let filter = 'Tout';

function drawExercises() {
  const { zones } = settings();
  chips(
    'exF',
    ['Tout', ...new Set(Object.values(EX).map((e) => e.z))].map((z) => [z, z]),
    (v) => v === filter,
    (v) => {
      filter = v;
      drawExercises();
    },
  );
  $('exL').innerHTML = Object.entries(EX)
    .filter(([, e]) => filter === 'Tout' || e.z === filter)
    .map(([k, e]) => {
      const info = ok(k)
        ? e.m
        : 'Écarté : ' +
          e.no
            .filter((z) => zones.includes(z))
            .join(', ')
            .toLowerCase();
      return `<button data-ex="${k}">${pic(k)}<span>${e.n}</span><span class="sub">${info}</span></button>`;
    })
    .join('');
}

function openExercise(k) {
  const x = EX[k],
    dlg = $('dlg');
  fig('dFig', k);
  const avoid = x.no.length
    ? `<p class="sub" style="margin-top:8px">À éviter en cas de douleur : ${x.no.join(', ').toLowerCase()}.</p>`
    : '';
  $('dlgIn').innerHTML = `<h2 style="margin:0">${x.n}</h2><p class="sub">${x.m}</p>
    <ol>${x.how.map((h) => `<li>${h}</li>`).join('')}</ol><p><b>${x.tip}</b></p>${avoid}
    <button class="dark" id="dX" style="width:100%;margin-top:16px">Fermer</button>`;
  dlg.showModal();
  dlg.scrollTop = 0;
  $('dX').onclick = () => dlg.close();
}

function initExercises() {
  $('exL').onclick = (e) => {
    const b = e.target.closest('[data-ex]');
    if (b) openExercise(b.dataset.ex);
  };
  $('dlg').onclick = (e) => e.target === $('dlg') && $('dlg').close();
}

/* ---------- Navigation ---------- */
const TABS = [
  ['jour', 'Séance', '<path d="M4 9v6M8 6v12M16 6v12M20 9v6M8 12h8"/>'],
  ['exos', 'Exercices', '<circle cx="13" cy="4.5" r="2"/><path d="M12 9l-4 4 4 2-1 6M12 9l4 3h4M8 13l-4 1"/>'],
  ['repas', 'Repas', '<path d="M4 11h16a8 8 0 0 1-16 0zM12 11c0-5 3-7 6-7 0 4-2 7-6 7zM9 21h6"/>'],
  ['coach', 'Coach', '<path d="M4 5h16v11h-9l-5 4v-4H4z"/>'],
  ['suivi', 'Suivi', '<path d="M4 19h16M5 15l5-5 4 3 6-7"/>'],
];

function go(tab) {
  TABS.forEach(([k]) => ($('t-' + k).hidden = k !== tab));
  $('nav').innerHTML = TABS.map(
    ([k, label, icon]) =>
      `<button data-t="${k}" ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${label}</button>`,
  ).join('');
  $('main').scrollTop = 0;
}

/* ---------- Démarrage ---------- */
function draw() {
  drawHome();
  drawExercises();
  drawMeals();
  drawSuivi();
}

$('nav').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) go(b.dataset.t);
};
onChange(draw);
initHome();
initExercises();
initSeance(draw);
initRepas();
initCoach();
initSuivi();
fillFields();
go('jour');
draw();
initCompte(fillFields, () => $('accH').scrollIntoView());
requestAnimationFrame(tick);
