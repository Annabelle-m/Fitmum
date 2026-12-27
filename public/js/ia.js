// Le navigateur ne parle qu'à notre serveur : la clé Groq n'arrive jamais jusqu'ici.
export async function askAI(url, body, signal) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error('Erreur IA'), { code: data.code });
  return data;
}

const MESSAGES = {
  trop_de_demandes: "Trop de demandes d'un coup. Réessaie dans quelques minutes.",
  non_configuree:
    "L'IA n'est pas encore activée sur ce site. Les séances et les idées toutes prêtes restent disponibles.",
};
export const errorText = (e) => MESSAGES[e?.code] || "La réponse n'est pas arrivée. Réessaie.";
