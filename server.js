import express from 'express';
const app = express();
app.use(express.json({ limit: '1mb' }));
app.get('/', (_, res) => res.sendFile(process.cwd() + '/index.html'));
const K = () => ({ groq: process.env.GROQ_API_KEY, gem: process.env.GEMINI_API_KEY, mh: process.env.MAGICHOUR_API_KEY });
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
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

// CREATY (Magic Hour): ainda não integrado. Falta ler a documentação oficial para usar o endpoint correto.
app.post('/api/create', (_, res) => fail(res, 501, 'CREATY (imagens e vídeos) ainda não foi integrado. Próxima etapa.'));

const port = process.env.PORT || 3000;
app.listen(port, '0.0.0.0', () => console.log('ULTRON online na porta ' + port));
