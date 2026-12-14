const form=document.querySelector('#look-form');
const garment=document.querySelector('#garment');
const preview=document.querySelector('#preview');
const fileName=document.querySelector('#file-name');
const results=document.querySelector('#results');
const resultContent=document.querySelector('#result-content');
let selectedStyle='Stockholm';
let selectedFile=null;
document.querySelectorAll('.style-card').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.style-card').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active'); selectedStyle=btn.dataset.style;
}));
garment.addEventListener('change',()=>{
  selectedFile=garment.files?.[0]||null;
  if(!selectedFile){preview.innerHTML='<span>NO<br>IMAGE</span>';fileName.textContent='0 / 1 FILE';return;}
  if(!['image/jpeg','image/png','image/webp'].includes(selectedFile.type)){alert('Choisis une image JPG, PNG ou WEBP.');garment.value='';return;}
  if(selectedFile.size>8*1024*1024){alert('Image trop lourde : 8 Mo maximum.');garment.value='';selectedFile=null;return;}
  const url=URL.createObjectURL(selectedFile);
  preview.innerHTML=`<img src="${url}" alt="Aperçu de ton vêtement">`;
  fileName.textContent=selectedFile.name.slice(0,24).toUpperCase();
});
function escapeHTML(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function productCard(item){
  const href=/^https:\/\//.test(item.url||'')?item.url:'#';
  return `<article class="outfit-item"><span class="category">${escapeHTML(item.category||'PIÈCE')}</span><h4>${escapeHTML(item.name||'Pièce à trouver')}</h4><p>${escapeHTML(item.reason||'Complète le look.')}</p><a href="${href}" target="_blank" rel="noopener noreferrer">VOIR LES ARTICLES ↗</a></article>`;
}
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(!selectedFile){alert('Ajoute une photo de ton vêtement avant de générer le look.');return;}
  const button=form.querySelector('.generate-btn');
  button.disabled=true;button.querySelector('span').textContent='ANALYSE EN COURS…';
  results.hidden=false;resultContent.innerHTML='<p>On analyse ta pièce et on compose le reste du look…</p>';
  results.scrollIntoView({behavior:'smooth',block:'start'});
  try{
    const data=new FormData();
    data.append('image',selectedFile);
    data.append('style',selectedStyle);
    data.append('budget',document.querySelector('#budget').value);
    data.append('fit',document.querySelector('#fit').value);
    const response=await fetch('/.netlify/functions/generate-look',{method:'POST',body:data});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||'Impossible de générer le look.');
    const look=payload.look;
    const items=Array.isArray(look.items)?look.items:[];
    resultContent.innerHTML=`<div class="look-intro"><div><h3>${escapeHTML(look.title||'THE COMPLETE LOOK')}</h3><p>${escapeHTML(look.description||'Une tenue construite autour de ta pièce.')}</p></div><span class="look-tag">${escapeHTML(selectedStyle.toUpperCase())} EDIT</span></div><div class="outfit-grid">${items.map(productCard).join('')}</div><div class="look-notes"><strong>LE CONSEIL FITFORM</strong><br>${escapeHTML(look.styling_tip||'Adapte les couleurs et les coupes à ce que tu aimes porter.')}${look.detected_item?`<br><br><strong>TA PIÈCE :</strong> ${escapeHTML(look.detected_item)}`:''}</div>`;
  }catch(err){
    resultContent.innerHTML=`<div class="error">${escapeHTML(err.message)}<br><br>Vérifie que la fonction Netlify est déployée et que la variable OPENAI_API_KEY est configurée.</div>`;
  }finally{button.disabled=false;button.querySelector('span').textContent='GÉNÉRER MON LOOK';}
});
document.querySelector('#reset').addEventListener('click',()=>{results.hidden=true;resultContent.innerHTML='';form.reset();selectedFile=null;selectedStyle='Stockholm';fileName.textContent='0 / 1 FILE';preview.innerHTML='<span>NO<br>IMAGE</span>';document.querySelectorAll('.style-card').forEach(b=>b.classList.toggle('active',b.dataset.style==='Stockholm'));document.querySelector('#studio').scrollIntoView({behavior:'smooth'});});
