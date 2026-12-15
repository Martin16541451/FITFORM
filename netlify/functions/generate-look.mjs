import { GoogleGenAI } from '@google/genai';

function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
}

function preference(form, name, fallback, maxLength) {
  const value = form.get(name);
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLength) : fallback;
}

function normalizeLook(text) {
  const look = JSON.parse(text);
  if (!look?.title || !look.detected_item || !Array.isArray(look.items) || look.items.length < 3 ||
    look.items.some(item => !item || typeof item.name !== 'string' || !item.name.trim())) {
    throw new Error('Réponse styliste invalide.');
  }
  look.items = look.items.map(item => ({
    ...item,
    url: 'https://www.google.com/search?tbm=shop&q=' + encodeURIComponent(item.name.trim().slice(0, 120))
  }));
  return look;
}

export default async function generateLook(request) {
  if (request.method !== 'POST') {
    return json({ error: 'Méthode non autorisée.' }, 405, { allow: 'POST' });
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: 'Impossible de lire la photo envoyée. Sélectionne-la de nouveau.' }, 400);
  }

  const image = form.get('image');
  if (!(image instanceof File) || !image.size) {
    return json({ error: 'Aucune photo reçue.' }, 400);
  }
  if (image.size > 3 * 1024 * 1024) {
    return json({ error: 'Photo trop lourde après compression. Essaie avec une photo plus légère.' }, 413);
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type)) {
    return json({ error: 'Format non pris en charge. Choisis une photo JPG, PNG ou WebP.' }, 400);
  }

  const gatewayKey = process.env.NETLIFY_AI_GATEWAY_KEY;
  const gatewayUrl = process.env.NETLIFY_AI_GATEWAY_URL;
  if (!gatewayKey || !gatewayUrl) {
    console.error('generate-look: configuration de la passerelle IA indisponible');
    return json({ error: 'Le service de génération est indisponible sur ce déploiement.' }, 503);
  }

  const style = preference(form, 'style', 'Stockholm', 40);
  const budget = preference(form, 'budget', '150 à 300 €', 60);
  const fit = preference(form, 'fit', 'relaxed / ample', 40);
  const prompt = `Tu es styliste et personal shopper pour une application de mode française. Identifie le vêtement principal sur la photo : couleur, matière et coupe si visibles. Compose une tenue complète en français autour de cette pièce, dans le style « ${style} », avec un budget de ${budget} pour les pièces ajoutées et une coupe préférée « ${fit} ». Propose des pièces génériques et accessibles, sans inventer de référence précise, de prix ni de stock. Inclus au minimum un pantalon, des chaussures et un accessoire, puis une couche supplémentaire si utile. Retourne uniquement un objet JSON au format suivant : {"title":"titre court","description":"deux phrases sur l’harmonie du look","detected_item":"description du vêtement photographié","items":[{"category":"catégorie de la pièce","name":"type de pièce, couleur ou coupe","reason":"pourquoi cette pièce fonctionne"}],"styling_tip":"conseil concret de combinaison"}.`;

  try {
    const client = new GoogleGenAI({
      vertexai: false,
      apiKey: gatewayKey,
      httpOptions: { baseUrl: gatewayUrl.replace(/\/$/, '') }
    });
    const response = await client.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [{
        role: 'user',
        parts: [
          { text: prompt },
          { inlineData: { mimeType: image.type, data: Buffer.from(await image.arrayBuffer()).toString('base64') } }
        ]
      }],
      config: { responseMimeType: 'application/json', abortSignal: AbortSignal.timeout(45_000) }
    });
    return json({ look: normalizeLook(response.text) });
  } catch (error) {
    console.error('generate-look: échec de la génération', Number.isInteger(error?.status) ? error.status : 'sans statut');
    if (error?.status === 429) {
      return json({ error: 'Le service de génération reçoit trop de demandes. Réessaie dans un instant.' }, 429);
    }
    return json({ error: 'Impossible de générer le look pour le moment. Réessaie dans un instant.' }, 502);
  }
}
