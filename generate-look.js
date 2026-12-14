// Netlify Function — analyse une photo et compose une tenue avec des liens de recherche marchands.
const OpenAI = require('openai');
const Busboy = require('busboy');

function parseMultipart(event) {
  return new Promise((resolve,reject)=>{
    const contentType=event.headers['content-type']||event.headers['Content-Type'];
    const bb=Busboy({headers:{'content-type':contentType},limits:{fileSize:8*1024*1024,files:1,fields:5}});
    const fields={}; let file=null; let tooLarge=false;
    bb.on('field',(name,value)=>fields[name]=value);
    bb.on('file',(name,stream,info)=>{
      const chunks=[]; file={filename:info.filename,mimeType:info.mimeType};
      stream.on('limit',()=>tooLarge=true);
      stream.on('data',d=>chunks.push(d));
      stream.on('end',()=>file.buffer=Buffer.concat(chunks));
    });
    bb.on('error',reject); bb.on('finish',()=>resolve({fields,file,tooLarge}));
    bb.end(Buffer.from(event.body||'',event.isBase64Encoded?'base64':'utf8'));
  });
}
exports.handler=async(event)=>{
  if(event.httpMethod!=='POST')return {statusCode:405,body:JSON.stringify({error:'Méthode non autorisée.'})};
  if(!process.env.OPENAI_API_KEY)return {statusCode:500,body:JSON.stringify({error:'La clé OPENAI_API_KEY manque dans les variables d’environnement Netlify.'})};
  try{
    const {fields,file,tooLarge}=await parseMultipart(event);
    if(!file?.buffer?.length)return {statusCode:400,body:JSON.stringify({error:'Aucune photo reçue.'})};
    if(tooLarge)return {statusCode:413,body:JSON.stringify({error:'Photo trop lourde. Maximum : 8 Mo.'})};
    if(!['image/jpeg','image/png','image/webp'].includes(file.mimeType))return {statusCode:400,body:JSON.stringify({error:'Format non pris en charge.'})};
    const style=String(fields.style||'Stockholm').slice(0,40);
    const budget=String(fields.budget||'150 à 300 €').slice(0,60);
    const fit=String(fields.fit||'relaxed / ample').slice(0,40);
    const dataUrl=`data:${file.mimeType};base64,${file.buffer.toString('base64')}`;
    const client=new OpenAI({apiKey:process.env.OPENAI_API_KEY});
    const prompt=`Tu es styliste et personal shopper pour une application de mode française. Analyse l'image : identifie uniquement le vêtement principal, sa couleur, matière et coupe si visibles. Crée une tenue complète autour de cette pièce dans l'esthétique "${style}". Budget annoncé pour les pièces ajoutées : ${budget}. Coupe préférée : ${fit}. Réponds en français, avec des propositions réalistes et cohérentes, accessibles et adaptées à un public large. N'invente pas de références produit précises ni de stock/prix. Retourne STRICTEMENT un JSON valide avec cette structure : {"title":"titre court","description":"2 phrases expliquant l'harmonie du look","detected_item":"description de la pièce envoyée","items":[{"category":"PANTALON","name":"type de pantalon précis + couleur/coupe","reason":"pourquoi cette pièce fonctionne avec le vêtement fourni","url":"URL de recherche Google Shopping complète"},{"category":"CHAUSSURES","name":"type de chaussures précis","reason":"raison","url":"URL de recherche Google Shopping complète"},{"category":"ACCESSOIRE","name":"accessoire précis","reason":"raison","url":"URL de recherche Google Shopping complète"},{"category":"COUCHE / DÉTAIL","name":"pièce supplémentaire si utile","reason":"raison","url":"URL de recherche Google Shopping complète"}],"styling_tip":"conseil concret de combinaison"}. Les URL doivent être des liens https://www.google.com/search?tbm=shop&q= suivis d'une requête produit encodée en URL (tu peux utiliser les caractères non ASCII encodés). Les requêtes doivent viser des articles qu'on peut trouver en ligne, avec des marques ou enseignes pertinentes quand c'est utile (Uniqlo, Zara, COS, Weekday, Adidas, New Balance, etc.). Ne mets pas de prix inventé. Inclus toujours au minimum pantalon, chaussures et accessoire.`;
    const completion=await client.chat.completions.create({
      model:'gpt-4o-mini',
      response_format:{type:'json_object'},
      max_tokens:1100,
      messages:[{role:'system',content:'Tu es un styliste mode précis. Tu ne prétends jamais qu’un produit est en stock ou qu’un lien mène à une référence vérifiée. Les liens proposés sont des recherches marchandes.'},{role:'user',content:[{type:'text',text:prompt},{type:'image_url',image_url:{url:dataUrl,detail:'low'}}]}]
    });
    const look=JSON.parse(completion.choices[0].message.content);
    if(!Array.isArray(look.items))throw new Error('Réponse styliste invalide.');
    // Les URL sont normalisées côté serveur : on ne laisse passer que les recherches shopping.
    look.items=look.items.map(item=>{
      const query=String(item.name||'vêtement').slice(0,120);
      return {...item,url:'https://www.google.com/search?tbm=shop&q='+encodeURIComponent(query)};
    });
    return {statusCode:200,headers:{'content-type':'application/json','cache-control':'no-store'},body:JSON.stringify({look})};
  }catch(error){
    console.error('generate-look:',error.message);
    return {statusCode:500,body:JSON.stringify({error:'Une erreur est survenue pendant la génération. Réessaie dans un instant.'})};
  }
};
