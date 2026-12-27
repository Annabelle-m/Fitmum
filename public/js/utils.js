export const $ = (id) => document.getElementById(id);

// À utiliser pour tout texte variable placé dans innerHTML.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

// Date locale au format AAAA-MM-JJ.
export const day = (d = new Date()) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

export const num = (s) => parseFloat(String(s).replace(',', '.'));
export const fr = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

// Groupe de boutons à choix. options : [[valeur, libellé], …]
export function chips(id, options, isSelected, onPick) {
  $(id).innerHTML = options
    .map(([v, label]) => `<button aria-pressed="${isSelected(v)}" data-v="${esc(v)}">${esc(label)}</button>`)
    .join('');
  $(id).onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const v = b.dataset.v;
    onPick(v);
    // Le groupe vient d'être redessiné : on rend le focus au bouton choisi.
    [...$(id).children].find((x) => x.dataset.v === v)?.focus();
  };
}
