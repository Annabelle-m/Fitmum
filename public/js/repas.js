import { $, chips, esc, fr } from './utils.js';
import { BU, MO, R } from './data/recettes.js';
import { D, all, put, saveSettings, settings } from './stockage.js';
import { askAI, errorText } from './ia.js';

let shown = {}; // repas affichés, par identifiant
let ideas = []; // propositions de l'IA
let request = null;

/* ---------- Quantités ---------- */
const plural = (w) => (/[sx]$/.test(w) ? w : w + 's');
const of = (l) => (/^([aeiouyéèêœ]|huile)/i.test(l) ? "d'" + l : 'de ' + l);

const scale = (r, n) => ({
  ...r,
  pers: n,
  ing: r.ing.map(([q, unit, label]) => {
    const v = q * n;
    if (!unit) return `${fr(v)} ${v >= 2 ? label.replace(/^\S+/, plural) : label}`;
    const u = v >= 2 && !/^(g|ml|c\.)/.test(unit) ? plural(unit) : unit;
    return `${fr(v)} ${u} ${of(label)}`;
  }),
});

/* ---------- Affichage ---------- */
const items = (l) => l.map((i) => `<li>${esc(i)}</li>`).join('');
const euros = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function mealHTML(r, k, isFav) {
  shown[k] = r;
  const keep = isFav
    ? `<button class="txt" data-unfav="${esc(k)}">Retirer</button>`
    : `<button class="txt" data-fav="${esc(k)}">Garder</button>`;
  return `<details class="meal">
    <summary><b>${esc(r.nom)}</b><b>≈ ${esc(euros(r.prix))} €</b><span class="sub">${esc(r.min)} min. ${esc(r.why)}</span></summary>
    <div>
      <h3>Ingrédients pour ${esc(r.pers)} pers.</h3><ul>${items(r.ing)}</ul>
      <h3>Préparation</h3><ol>${items(r.et)}</ol>
      <div class="row"><button class="dark" data-shop="${esc(k)}">Ajouter aux courses</button>${keep}</div>
    </div></details>`;
}

export function drawMeals() {
  const S = settings(),
    n = +S.pers;
  chips(
    'buds',
    BU.map((b, i) => [i, b]),
    (v) => v == S.bud,
    (v) => saveSettings({ bud: +v }),
  );
  chips(
    'moms',
    MO.map((x) => [x, x]),
    (v) => v === S.mom,
    (v) => saveSettings({ mom: v }),
  );

  // Les fiches ouvertes le restent après le nouveau dessin.
  const open = new Set([...document.querySelectorAll('.meal[open] b:first-child')].map((b) => b.textContent));
  shown = {};
  const favs = all('fav');
  $('aiOut').innerHTML = ideas.map((r, i) => mealHTML(r, 'a' + i)).join('');
  $('favH').hidden = !favs.length;
  $('favs').innerHTML = favs.map((r) => mealHTML(r, r.k, true)).join('');
  $('recs').innerHTML = R.filter((r) => r.b <= S.bud && MO[r.m] === S.mom)
    .sort((a, b) => b.b - a.b)
    .map((r) => mealHTML(scale(r, n), 'r' + R.indexOf(r)))
    .join('');
  document.querySelectorAll('.meal').forEach((d) => {
    if (open.has(d.querySelector('b').textContent)) d.open = true;
  });
  drawShopping();
}

function drawShopping() {
  const list = D.courses?.l || [];
  $('shop').innerHTML = list.length
    ? list
        .map(
          (x, i) =>
            `<li><input type="checkbox" id="c${i}-o" ${x.c ? 'checked' : ''} data-i="${i}"><label for="c${i}-o">${esc(x.n)}</label></li>`,
        )
        .join('')
    : '<li class="sub">Vide pour l\'instant. Ouvre un repas et touche « Ajouter aux courses ».</li>';
}

/* ---------- Idées de l'IA ---------- */
async function propose(count) {
  const S = settings(),
    c = (request = new AbortController());
  const busy = (on) => {
    $('ai3').disabled = $('ai5').disabled = on;
    $('aiStop').hidden = !on;
  };
  busy(true);
  $('aiMsg').textContent = 'Je cherche des idées…';
  try {
    const { repas } = await askAI(
      '/api/repas',
      {
        nombre: count,
        moment: S.mom,
        budget: S.bud,
        personnes: +S.pers,
        temps: +S.tps,
        eviter: S.avoid,
        frigo: $('fridge').value,
      },
      c.signal,
    );
    ideas = repas.map((m) => ({ ...m, pers: +S.pers }));
    $('aiMsg').textContent =
      "Prix estimés par l'IA. " + (S.avoid ? 'Vérifie toujours les étiquettes pour tes allergies.' : '');
    drawMeals();
  } catch (e) {
    $('aiMsg').textContent = c.signal.aborted ? 'Recherche arrêtée.' : errorText(e);
  } finally {
    busy(false);
  }
}

/* ---------- Actions ---------- */
const setList = (l) => put('courses', { t: 'shop', l });
const addToList = (names) => setList([...(D.courses?.l || []), ...names.map((n) => ({ n, c: false }))]);

export function initRepas() {
  for (const i of ['pers', 'tps', 'avoid']) {
    $(i).oninput = () => ($(i).dataset.dirty = '1');
    $(i).onchange = () => {
      delete $(i).dataset.dirty;
      saveSettings({ [i]: $(i).value });
    };
  }
  $('ai3').onclick = () => propose(3);
  $('ai5').onclick = () => propose(5);
  $('aiStop').onclick = () => request?.abort();

  $('t-repas').addEventListener('click', (e) => {
    const { shop, fav, unfav } = e.target.dataset;
    if (shop) {
      addToList(shown[shop].ing);
      const b = [...document.querySelectorAll('[data-shop]')].find((x) => x.dataset.shop === shop);
      if (b) {
        b.textContent = 'Ajouté';
        b.disabled = true;
      }
    }
    if (fav) {
      const { nom, prix, min, why, ing, et, pers } = shown[fav];
      put('fav-' + Date.now(), { t: 'fav', nom, prix, min, why, ing, et, pers });
    }
    if (unfav) put(unfav, null);
  });

  $('shop').onchange = (e) => {
    const i = +e.target.dataset.i,
      { id, checked } = e.target;
    setList(D.courses.l.map((x, j) => (j === i ? { ...x, c: checked } : x)));
    $(id)?.focus();
  };
  $('shopAdd').onclick = () => {
    const v = $('shopIn').value.trim();
    if (!v) return;
    $('shopIn').value = '';
    addToList([v]);
  };
  $('shopIn').onkeydown = (e) => e.key === 'Enter' && $('shopAdd').click();
  $('shopClr').onclick = () => setList((D.courses?.l || []).filter((x) => !x.c));
}
