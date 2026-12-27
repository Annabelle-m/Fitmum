import { $, day } from './utils.js';
import { LV } from './data/seances.js';
import { logs, settings, weights } from './stockage.js';
import { askAI, errorText } from './ia.js';

const QUESTIONS = [
  "Je n'ai que 10 minutes ce soir",
  "J'ai faim le soir, que faire ?",
  "Je n'ai pas envie de bouger",
  "J'ai mal aux genoux",
];
const chat = [];
let request = null;

function bubble(role, text) {
  const p = document.createElement('p');
  p.className = role;
  p.textContent = text;
  $('chat').append(p);
  p.scrollIntoView({ block: 'end' });
  return p;
}

function profile() {
  const S = settings();
  return {
    niveau: LV[S.lvl][0],
    seances_par_semaine: S.n,
    zones_a_menager: S.zones,
    duree: S.dur,
    poids_depart: S.w0,
    poids_actuel: weights().at(-1)?.kg,
    kilos_a_perdre: S.loss,
    a_eviter: S.avoid,
    dernieres_seances: logs()
      .slice(0, 6)
      .map((l) => [day(new Date(l.at)), l.n, l.min, l.r]),
  };
}

async function ask(text) {
  const q = text.trim();
  if (!q || request) return;
  $('q').value = '';
  bubble('u', q);
  chat.push({ role: 'user', content: q });
  const b = bubble('c', '…'),
    c = (request = new AbortController());
  $('send').disabled = true;
  $('cStop').hidden = false;
  try {
    const { texte } = await askAI('/api/coach', { messages: chat.slice(-9), profil: profile() }, c.signal);
    b.textContent = texte;
    chat.push({ role: 'assistant', content: texte });
  } catch (e) {
    chat.pop();
    b.textContent = c.signal.aborted ? 'Réponse arrêtée.' : errorText(e);
  } finally {
    request = null;
    $('send').disabled = false;
    $('cStop').hidden = true;
  }
}

export function initCoach() {
  $('asks').innerHTML = QUESTIONS.map((a) => `<button>${a}</button>`).join('');
  $('asks').onclick = (e) => e.target.tagName === 'BUTTON' && ask(e.target.textContent);
  $('send').onclick = () => ask($('q').value);
  $('cStop').onclick = () => request?.abort();
}
