import { $ } from './utils.js';
import { client, endSession, flush, initSynchro, user } from './synchro.js';

const ERRORS = {
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  email_not_confirmed: "Confirme d'abord ton adresse avec le lien reçu par e-mail.",
  user_already_exists: 'Un compte existe déjà avec cet e-mail. Connecte-toi.',
  email_exists: 'Un compte existe déjà avec cet e-mail. Connecte-toi.',
  weak_password: 'Ce mot de passe est trop facile à deviner. Choisis-en un plus long.',
  email_address_invalid: "Cette adresse e-mail n'est pas valable.",
  email_address_not_authorized:
    'Les inscriptions ne sont pas encore ouvertes à tous. Tu peux utiliser Fitmum sans compte.',
  over_email_send_rate_limit: 'Trop de demandes pour le moment. Réessaie dans une heure.',
  over_request_rate_limit: 'Trop de tentatives. Réessaie dans quelques minutes.',
  signup_disabled: 'Les inscriptions sont fermées pour le moment.',
};
const errorText = (e) =>
  ERRORS[e?.code] || 'Connexion au service impossible. Vérifie ta connexion internet et réessaie.';

const STATUS = {
  invite: 'Sans compte, tes données restent dans ce navigateur.',
  indisponible: 'Les comptes sont indisponibles pour le moment. Tes données restent dans ce navigateur.',
  en_cours: 'Chargement de tes données…',
  ok: 'Tes données sont enregistrées dans ton compte. Tu les retrouves sur tous tes appareils.',
  erreur:
    "L'enregistrement en ligne a échoué. Tes données sont gardées dans ce navigateur et seront renvoyées plus tard.",
};

let signup = false;
let afterChange = () => {};
let shownUser = null;

/* ---------- Affichage ---------- */
function showStatus(status) {
  $('accInfo').textContent = STATUS[status];
  $('accMail').textContent = user ? user.email : '';
  $('accOut').hidden = !!user;
  $('accIn').hidden = !user;
  $('accLogin').disabled = $('accSignup').disabled = !client;
  $('accTop').textContent = user ? 'Mon compte' : 'Se connecter';
  afterChange(shownUser !== user?.id);
  shownUser = user?.id;
}

function openForm(isSignup) {
  signup = isSignup;
  $('authTitle').textContent = signup ? 'Créer un compte' : 'Se connecter';
  $('authGo').textContent = signup ? 'Créer mon compte' : 'Se connecter';
  $('authSwitch').textContent = signup ? "J'ai déjà un compte" : 'Créer un compte';
  $('authHelp').hidden = $('authConsent').hidden = !signup;
  $('okAge').required = $('okData').required = signup;
  $('pass').autocomplete = signup ? 'new-password' : 'current-password';
  $('pass').minLength = signup ? 8 : 1;
  $('authMsg').textContent = '';
  if (!$('auth').open) $('auth').showModal();
}

/* ---------- Connexion et inscription ---------- */
async function submit(e) {
  e.preventDefault();
  const email = $('mail').value.trim(),
    password = $('pass').value;
  $('authGo').disabled = true;
  $('authMsg').textContent = 'Un instant…';
  try {
    const { data, error } = signup
      ? await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: location.origin, data: { consentement_sante: new Date().toISOString() } },
        })
      : await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    $('pass').value = '';
    if (data.session) {
      $('authForm').reset();
      $('auth').close();
    } else {
      $('authMsg').textContent =
        'Presque fini : ouvre le lien reçu par e-mail pour activer ton compte. Déjà un compte ? Connecte-toi.';
    }
  } catch (err) {
    $('authMsg').textContent = errorText(err);
  } finally {
    $('authGo').disabled = false;
  }
}

/* ---------- Déconnexion et suppression ---------- */
async function logout() {
  $('logout').disabled = true;
  $('accMsg').textContent = 'Un instant…';
  const saved = await flush();
  $('logout').disabled = false;
  $('accMsg').textContent = '';
  if (!saved && !confirm("Certaines données n'ont pas pu être envoyées et seront perdues. Te déconnecter quand même ?"))
    return;
  // scope local : les autres appareils restent connectés.
  const { error } = await client.auth.signOut({ scope: 'local' });
  if (error) $('accMsg').textContent = errorText(error);
  else leave();
}

// Recharger la page efface aussi la discussion avec le coach et les idées de repas.
function leave() {
  endSession();
  location.reload();
}

async function deleteAccount() {
  if (!confirm('Supprimer ton compte et toutes tes données ? Cette action est définitive.')) return;
  $('accMsg').textContent = 'Suppression…';
  const { error } = await client.rpc('supprimer_mon_compte');
  if (error) {
    $('accMsg').textContent = "Le compte n'a pas été supprimé. Réessaie.";
    return;
  }
  await client.auth.signOut({ scope: 'local' });
  alert('Ton compte et tes données ont été supprimés.');
  leave();
}

export function initCompte(onAccountChange, goToAccount) {
  afterChange = onAccountChange;
  $('accLogin').onclick = () => openForm(false);
  $('accSignup').onclick = () => openForm(true);
  $('accTop').onclick = () => (user ? goToAccount() : openForm(false));
  $('authSwitch').onclick = () => openForm(!signup);
  $('authX').onclick = () => $('auth').close();
  $('authForm').onsubmit = submit;
  $('logout').onclick = logout;
  $('accDel').onclick = deleteAccount;
  initSynchro(showStatus);
}
