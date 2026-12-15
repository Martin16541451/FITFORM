const form=document.querySelector('#look-form');
const garment=document.querySelector('#garment');
const preview=document.querySelector('#preview');
const fileName=document.querySelector('#file-name');
const results=document.querySelector('#results');
const resultContent=document.querySelector('#result-content');
const reset=document.querySelector('#reset');
const maxUploadSize=3*1024*1024;
let selectedStyle='Stockholm';
let selectedFile=null;
let previewUrl=null;
document.querySelectorAll('.style-card').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.style-card').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active'); selectedStyle=btn.dataset.style;
}));
garment.addEventListener('change',()=>{
  const file=garment.files?.[0];
  clearPreview();
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){alert('Choisis une image JPG, PNG ou WEBP.');garment.value='';return;}
  if(!file.size){alert('Cette photo est vide. Choisis une autre image.');garment.value='';return;}
  if(file.size>8*1024*1024){alert('Image trop lourde : 8 Mo maximum.');garment.value='';return;}
  selectedFile=file;
  previewUrl=URL.createObjectURL(file);
  preview.innerHTML=`<img src="${previewUrl}" alt="Aperçu de ton vêtement">`;
  fileName.textContent=selectedFile.name.slice(0,24).toUpperCase();
});
function clearPreview(){
  if(previewUrl)URL.revokeObjectURL(previewUrl);
  previewUrl=null;
  selectedFile=null;
  preview.innerHTML='<span>NO<br>IMAGE</span>';
  fileName.textContent='0 / 1 FILE';
}
async function preparePhoto(file){
  if(file.size<=maxUploadSize)return file;
  try{
    const bitmap=await createImageBitmap(file);
    const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    try{
      const context=canvas.getContext('2d',{alpha:false});
      context.fillStyle='#fff';
      context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    }finally{bitmap.close();}
    const compressed=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.85));
    if(compressed?.size&&compressed.size<=maxUploadSize)return compressed;
  }catch{
    throw new Error('Impossible de préparer cette photo. Essaie avec une autre image JPG, PNG ou WebP.');
  }
  throw new Error('La photo reste trop lourde après compression. Essaie avec une photo plus légère.');
}
function escapeHTML(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function productCard(item){
  const href=/^https:\/\//.test(item.url||'')?item.url:'#';
  return `<article class="outfit-item"><span class="category">${escapeHTML(item.category||'PIÈCE')}</span><h4>${escapeHTML(item.name||'Pièce à trouver')}</h4><p>${escapeHTML(item.reason||'Complète le look.')}</p><a href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">VOIR LES ARTICLES ↗</a></article>`;
}
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(!selectedFile){alert('Ajoute une photo de ton vêtement avant de générer le look.');return;}
  const button=form.querySelector('.generate-btn');
  button.disabled=true;reset.disabled=true;button.querySelector('span').textContent='ANALYSE EN COURS…';
  results.hidden=false;resultContent.innerHTML='<p>On analyse ta pièce et on compose le reste du look…</p>';
  results.scrollIntoView({behavior:'smooth',block:'start'});
  try{
    const data=new FormData();
    const style=selectedStyle;
    data.append('style',style);
    data.append('budget',document.querySelector('#budget').value);
    data.append('fit',document.querySelector('#fit').value);
    const file=selectedFile;
    const photo=await preparePhoto(file);
    data.append('image',photo,photo===file?file.name:'vetement.jpg');
    const response=await fetch('/.netlify/functions/generate-look',{method:'POST',body:data}).catch(()=>{
      throw new Error('Impossible de joindre le service. Vérifie ta connexion puis réessaie.');
    });
    const payload=await response.json().catch(()=>null);
    if(!response.ok){
      const fallback=response.status===413?'Photo trop lourde. Essaie avec une photo plus légère.':'Le service de génération est temporairement indisponible. Réessaie dans un instant.';
      throw new Error(typeof payload?.error==='string'?payload.error:fallback);
    }
    const look=payload?.look;
    if(!Array.isArray(look?.items)||!look.items.length)throw new Error('Aucun look reçu. Réessaie dans un instant.');
    resultContent.innerHTML=`<div class="look-intro"><div><h3>${escapeHTML(look.title||'THE COMPLETE LOOK')}</h3><p>${escapeHTML(look.description||'Une tenue construite autour de ta pièce.')}</p></div><span class="look-tag">${escapeHTML(style.toUpperCase())} EDIT</span></div><div class="outfit-grid">${look.items.map(productCard).join('')}</div><div class="look-notes"><strong>LE CONSEIL FITFORM</strong><br>${escapeHTML(look.styling_tip||'Adapte les couleurs et les coupes à ce que tu aimes porter.')}${look.detected_item?`<br><br><strong>TA PIÈCE :</strong> ${escapeHTML(look.detected_item)}`:''}</div>`;
  }catch(err){
    resultContent.innerHTML=`<div class="error" role="alert">${escapeHTML(err.message)}</div>`;
  }finally{button.disabled=false;reset.disabled=false;button.querySelector('span').textContent='GÉNÉRER MON LOOK';}
});
reset.addEventListener('click',()=>{results.hidden=true;resultContent.innerHTML='';form.reset();clearPreview();selectedStyle='Stockholm';document.querySelectorAll('.style-card').forEach(b=>b.classList.toggle('active',b.dataset.style==='Stockholm'));document.querySelector('#studio').scrollIntoView({behavior:'smooth'});});
