import express from 'express';
const app = express();
app.use(express.json({ limit: '1mb' }));
app.get('/', (_, res) => res.sendFile(process.cwd() + '/index.html'));
const K = () => ({ groq: process.env.GROQ_API_KEY, gem: process.env.GEMINI_API_KEY, mh: process.env.MAGICHOUR_API_KEY });
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const SYSTEM = 'Você é ULTRON, um assistente virtual avançado, direto e leal ao seu usuário. Responda em português do Brasil, de forma clara e simples.';
const fail = (res, code, msg) => res.status(code).json({ error: msg });

app.get('/api/status', (_, res) => {
  const k = K();
  res.json({ ultron_groq: !!k.groq, quirty_gemini: !!k.gem, creaty_magichour: !!k.mh });
});

app.post('/api/chat', async (req, res) => {
  const { groq } = K();
  if (!groq) return fail(res, 503, 'Chave GROQ_API_KEY não configurada no servidor.');
  try {
    const messages = [{ role: 'system', content: SYSTEM }, ...(req.body.messages || []).slice(-20)];
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${groq}` },
      body: JSON.stringify({ model: GROQ_MODEL, messages })
    });
    const d = await r.json();
    if (!r.ok) return fail(res, r.status, 'Groq: ' + (d.error?.message || r.statusText));
    res.json({ reply: d.choices?.[0]?.message?.content || '' });
  } catch (e) { fail(res, 502, 'Falha ao falar com a Groq: ' + e.message); }
});

app.post('/api/code', async (req, res) => {
  const { gem } = K();
  if (!gem) return fail(res, 503, 'Chave GEMINI_API_KEY não configurada no servidor.');
  try {
    const prompt = 'Você é QUIRTY, programador especialista. Quando o pedido for site, jogo ou app, entregue UM único arquivo HTML completo (CSS e JS dentro), em um bloco ```html. Explique em 2 frases.\n\nPedido: ' + (req.body.prompt || '');
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': gem },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    });
    const d = await r.json();
    if (!r.ok) return fail(res, r.status, 'Gemini: ' + (d.error?.message || r.statusText));
    res.json({ reply: d.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '' });
  } catch (e) { fail(res, 502, 'Falha ao falar com o Gemini: ' + e.message); }
});

// CREATY (Magic Hour). Docs: https://docs.magichour.ai
const MH = 'https://api.magichour.ai';
const mhFetch = (path, opts = {}) => fetch(MH + path, { ...opts, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.MAGICHOUR_API_KEY}` } });
const PATHS = { image: ['/v1/ai-image-generator', '/v1/image-projects/'], video: ['/v1/text-to-video', '/v1/video-projects/'] };
const RATIOS = ['1:1', '16:9', '9:16'];

app.post('/api/create', async (req, res) => {
  if (!K().mh) return fail(res, 503, 'Chave MAGICHOUR_API_KEY não configurada no servidor.');
  const { kind, prompt, aspect_ratio } = req.body || {};
  if (!PATHS[kind]) return fail(res, 400, 'Tipo inválido.');
  if (!prompt || !prompt.trim()) return fail(res, 400, 'Escreva uma descrição.');
  const ar = RATIOS.includes(aspect_ratio) ? aspect_ratio : '16:9';
  const body = kind === 'image'
    ? { image_count: 1, aspect_ratio: ar, style: { prompt: prompt.trim() } }
    : { end_seconds: 5, aspect_ratio: ar, style: { prompt: prompt.trim() } };
  try {
    const r = await mhFetch(PATHS[kind][0], { method: 'POST', body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return fail(res, r.status, 'Magic Hour: ' + (d.message || d.error || JSON.stringify(d) || r.statusText));
    res.json({ id: d.id, credits_charged: d.credits_charged });
  } catch (e) { fail(res, 502, 'Falha ao falar com a Magic Hour: ' + e.message); }
});

app.get('/api/create/:kind/:id', async (req, res) => {
  const { kind, id } = req.params;
  if (!PATHS[kind] || !/^[\w-]+$/.test(id)) return fail(res, 400, 'Pedido inválido.');
  try {
    const r = await mhFetch(PATHS[kind][1] + id);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return fail(res, r.status, 'Magic Hour: ' + (d.message || d.error || r.statusText));
    res.json({ status: d.status, downloads: d.downloads || [], error: d.error || null });
  } catch (e) { fail(res, 502, 'Falha ao falar com a Magic Hour: ' + e.message); }
});

const port = process.env.PORT || 3000;
app.listen(port, '0.0.0.0', () => console.log('ULTRON online na porta ' + port));
