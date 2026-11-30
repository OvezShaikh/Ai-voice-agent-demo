// Optional premium Hindi voice via Gemini text-to-speech (uses free quota, which is small).
const VOICES = ['Kore','Aoede','Leda','Puck','Charon'];
let cachedModels = null;

async function listTtsModels(key){
  if(cachedModels) return cachedModels;
  try{
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {headers:{'x-goog-api-key': key}});
    if(r.ok){
      const d = await r.json();
      const list = (d.models || []).filter(m => /tts/i.test(m.name) && (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/',''));
      list.sort((a,b) => (/flash/.test(b)?1:0) - (/flash/.test(a)?1:0) || b.localeCompare(a));
      if(list.length) return cachedModels = list;
    }
  }catch(e){}
  return ['gemini-2.5-flash-preview-tts'];
}

module.exports = async (req, res) => {
  if(req.method !== 'POST') return res.status(405).json({error:'POST only'});
  const key = process.env.GEMINI_API_KEY;
  if(!key) return res.status(500).json({error:'no key'});
  const text = String((req.body || {}).text || '').slice(0, 600);
  const langName = (req.body || {}).lang === 'ur' ? 'Urdu' : 'Hindi';
  const voice = VOICES.includes((req.body || {}).voice) ? req.body.voice : 'Kore';
  if(!text) return res.status(400).json({error:'no text'});
  for(const m of (await listTtsModels(key)).slice(0, 2)){
    try{
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method:'POST',
        headers:{'Content-Type':'application/json', 'x-goog-api-key': key},
        body: JSON.stringify({
          contents:[{parts:[{text:'Say in a warm, friendly, natural, clear ' + langName + ' voice (' + langName + ' only), like a real person talking on a phone call. Pronounce every word carefully: ' + text}]}],
          generationConfig:{responseModalities:['AUDIO'], speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName: voice}}}}
        }),
        signal: AbortSignal.timeout(20000)
      });
      if(r.status === 429) return res.status(429).json({error:'quota'});
      if(!r.ok) continue;
      const d = await r.json();
      const part = (d.candidates?.[0]?.content?.parts || []).find(p => p.inlineData);
      if(part) return res.status(200).json({data: part.inlineData.data, mimeType: part.inlineData.mimeType});
    }catch(e){}
  }
  return res.status(503).json({error:'tts unavailable'});
};