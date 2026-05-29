export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const { profile, question } = request.body || {};

  if (!apiKey) {
    response.status(200).json({
      answer:
        'Gemini is not configured yet. Add GEMINI_API_KEY in Vercel, then ask me about weekly structure, exercise swaps, rest timing, or soreness adjustments.',
    });
    return;
  }

  const prompt = `You are TempoLift, a concise strength-training coach. The app is only for gym strength training; sports are context for scheduling, exercise choice, fatigue, and recovery, not workouts to prescribe. Use practical, safe, non-medical guidance. Athlete profile: ${JSON.stringify(profile)}. User question: ${question}. Answer in 3-5 short sentences with specific strength-training adjustments.`;

  try {
    const gemini = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });

    if (!gemini.ok) throw new Error(`Gemini error ${gemini.status}`);
    const data = await gemini.json();
    const answer = data?.candidates?.[0]?.content?.parts?.map((part) => part.text).join('\n').trim();
    response.status(200).json({ answer: answer || 'I could not generate a useful answer. Try asking with your next sport session and current soreness.' });
  } catch (error) {
    response.status(200).json({
      answer:
        'Gemini had trouble responding. For now: keep heavy lower-body work at least a day away from max sprinting, reduce volume before volleyball, and use soreness to choose between heavy, light, or mobility work.',
    });
  }
}
