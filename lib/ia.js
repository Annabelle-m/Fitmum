// Appels à Groq, côté serveur uniquement. La clé vient de la variable GROQ_API_KEY.
const URL_GROQ = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_BODY = 20_000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_CALLS = 15;

const calls = new Map(); // ip -> dates des derniers appels

export class ApiError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

// Frein simple, propre à chaque instance du serveur. Le vrai plafond est le quota du compte Groq.
function checkRate(request) {
  const ip = request.headers.get('x-real-ip') || 'inconnue',
    now = Date.now();
  if (calls.size > 5000) calls.clear();
  const recent = (calls.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_CALLS) throw new ApiError(429, 'trop_de_demandes');
  calls.set(ip, [...recent, now]);
}

// Refuse les appels lancés depuis un autre site.
function checkOrigin(request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) throw new ApiError(403, 'origine_refusee');
}

// Enveloppe commune aux routes : contrôles, lecture du JSON et erreurs.
export const route = (handler) => async (request) => {
  try {
    checkOrigin(request);
    if (!process.env.GROQ_API_KEY) throw new ApiError(503, 'non_configuree');
    const raw = await request.text();
    if (raw.length > MAX_BODY) throw new ApiError(413, 'trop_long');
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new ApiError(400, 'json_invalide');
    }
    if (!body || typeof body !== 'object') throw new ApiError(400, 'json_invalide');
    checkRate(request);
    return Response.json(await handler(body));
  } catch (e) {
    if (e instanceof ApiError) return Response.json({ code: e.code }, { status: e.status });
    console.error(e);
    return Response.json({ code: 'erreur' }, { status: 500 });
  }
};

export async function complete({ messages, maxTokens, json = false }) {
  const res = await fetch(URL_GROQ, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
      messages,
      max_completion_tokens: maxTokens,
      reasoning_effort: 'low',
      ...(json && { response_format: { type: 'json_object' } }),
    }),
    signal: AbortSignal.timeout(40_000),
  });
  if (res.status === 429) throw new ApiError(429, 'trop_de_demandes');
  if (!res.ok) {
    console.error('Groq a répondu', res.status, (await res.text()).slice(0, 300));
    throw new ApiError(502, 'ia_indisponible');
  }
  const text = (await res.json()).choices?.[0]?.message?.content?.trim();
  if (!text) throw new ApiError(502, 'reponse_vide');
  return text;
}
