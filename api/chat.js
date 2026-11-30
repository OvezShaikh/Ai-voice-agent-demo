// Vercel serverless function: keeps API keys on the server and tries free providers in order.
// Env vars (Vercel -> Settings -> Environment Variables): GROQ_API_KEY and/or GEMINI_API_KEY
const toText = h => (h.parts || []).map(p => p.text || '').join('');

async function groq(model, system, history, temp){
  const key = process.env.GROQ_API_KEY;
  if(!key) throw new Error('no groq key');
  const messages = [{role:'system', content:system}, ...history.map(h => ({role: h.role === 'model' ? 'assistant' : 'user', content: toText(h)}))];
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method:'POST',
    headers:{'Content-Type':'application/json', Authorization:'Bearer ' + key},
    body: JSON.stringify({model, messages, temperature:temp, max_tokens:700, response_format:{type:'json_object'}}),
    signal: AbortSignal.timeout(15000)
  });
  if(!r.ok) throw new Error('groq ' + model + ' ' + r.status);
  const d = await r.json();
  return d.choices?.[0]?.message?.content || '';
}

async function gemini(model, system, history, temp){
  const key = process.env.GEMINI_API_KEY;
  if(!key) throw new Error('no gemini key');
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method:'POST',
    headers:{'Content-Type':'application/json', 'x-goog-api-key': key},
    body: JSON.stringify({
      systemInstruction:{parts:[{text:system}]},
      contents: history,
      generationConfig:{responseMimeType:'application/json', temperature:temp, maxOutputTokens:2000}
    }),
    signal: AbortSignal.timeout(15000)
  });
  if(!r.ok) throw new Error('gemini ' + model + ' ' + r.status);
  const d = await r.json();
  return (d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
}

module.exports = async (req, res) => {
  if(req.method !== 'POST') return res.status(405).json({error:'POST only'});
  const body = req.body || {};
  const system = String(body.system || '').slice(0, 8000);
  let history = Array.isArray(body.history) ? body.history.slice(-15) : [];
  if(!system || !history.length) return res.status(400).json({error:'Bad request'});
  const nonEnglish = ['hi','ur'].includes(body.lang);
  const temp = nonEnglish ? 0.3 : 0.6; // lower temperature = fewer spelling slips in Hindi/Urdu

  const groqModels = (process.env.GROQ_MODELS || 'llama-3.3-70b-versatile,llama-3.1-8b-instant').split(',').map(s => s.trim()).filter(Boolean);
  const geminiModels = (process.env.GEMINI_MODELS || 'gemini-flash-latest,gemini-flash-lite-latest').split(',').map(s => s.trim()).filter(Boolean);
  const groqChain = process.env.GROQ_API_KEY ? groqModels.map(m => () => groq(m, system, history, temp)) : [];
  const geminiChain = process.env.GEMINI_API_KEY ? geminiModels.map(m => () => gemini(m, system, history, temp)) : [];
  // Gemini writes much better Hindi/Urdu than Llama, so use it first for those languages.
  const chain = nonEnglish ? [...geminiChain, ...groqChain] : [...groqChain, ...geminiChain];
  if(!chain.length) return res.status(500).json({error:'Server has no API key. Add GROQ_API_KEY or GEMINI_API_KEY in Vercel environment variables, then redeploy.'});

  const errors = [];
  for(const run of chain){
    try{
      const text = await run();
      if(text) return res.status(200).json({text});
    }catch(e){ errors.push(e.message); }
  }
  return res.status(503).json({error:'The free AI services are busy or out of quota. Wait a minute and try again.', details: errors});
};