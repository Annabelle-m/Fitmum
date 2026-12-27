import { SUPABASE_KEY, SUPABASE_URL } from './config.js';
import { applyRemote, closeAccount, importGuest, markSent, onSave, openAccount, pendingChanges } from './stockage.js';

// Chargé par vendor/supabase.js. S'il manque, l'appli fonctionne sans compte.
export const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY) ?? null;
export let user = null;

const PAGE = 1000;
let queue = Promise.resolve();
let onStatus = () => {};

// Les échanges avec la base se font un par un, dans l'ordre.
const enqueue = (task) =>
  (queue = queue.then(task).catch((e) => {
    console.warn('Synchronisation impossible', e);
    onStatus('erreur');
  }));

const check = ({ data, error }) => {
  if (error) throw error;
  return data;
};

async function pull(id) {
  const remote = {};
  for (let from = 0; ; from += PAGE) {
    const rows = check(
      await client
        .from('donnees')
        .select('cle, valeur')
        .order('cle')
        .range(from, from + PAGE - 1),
    );
    for (const r of rows) remote[r.cle] = r.valeur;
    if (rows.length < PAGE) break;
  }
  if (user?.id === id) applyRemote(remote);
}

async function push(id) {
  if (user?.id !== id) return;
  const changes = pendingChanges();
  if (!changes.length) return;
  const saved = changes.filter((c) => c.value);
  const deleted = changes.filter((c) => !c.value).map((c) => c.key);
  if (saved.length) {
    const now = new Date().toISOString();
    const rows = saved.map((c) => ({ user_id: id, cle: c.key, valeur: c.value, modifie_le: now }));
    check(await client.from('donnees').upsert(rows));
  }
  if (deleted.length) check(await client.from('donnees').delete().in('cle', deleted));
  if (user?.id === id) markSent(changes);
}

export function sync() {
  if (!user) return queue;
  const { id } = user;
  return enqueue(async () => {
    await push(id);
    await pull(id);
    if (user?.id === id) onStatus('ok');
  });
}

function open(nextUser) {
  if (user?.id === nextUser?.id) return;
  if (user) closeAccount();
  user = nextUser;
  if (!user) return onStatus('invite');
  const { id } = user;
  openAccount(id);
  onStatus('en_cours');
  // On lit d'abord le compte, pour que l'import ne remplace rien d'existant.
  enqueue(async () => {
    await pull(id);
    if (user?.id !== id) return;
    importGuest();
    await push(id);
    onStatus('ok');
  });
}

export const endSession = () => open(null);

// Attend l'envoi des dernières modifications, puis dit s'il en reste.
export async function flush() {
  await sync();
  return pendingChanges().length === 0;
}

export function initSynchro(statusChanged) {
  onStatus = statusChanged;
  if (!client) return onStatus('indisponible');
  onStatus('invite');
  // setTimeout : Supabase demande de ne pas l'appeler directement depuis cet événement.
  client.auth.onAuthStateChange((event, session) => setTimeout(() => open(session?.user ?? null)));
  onSave(() => {
    if (!user) return;
    const { id } = user;
    enqueue(async () => {
      await push(id);
      if (user?.id === id) onStatus('ok');
    });
  });
  // Au retour sur l'appli ou du réseau, on récupère ce qui a été noté sur un autre appareil.
  document.addEventListener('visibilitychange', () => !document.hidden && sync());
  window.addEventListener('online', sync);
}
