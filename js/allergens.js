/* Données déclaratives uniquement : aucune déduction à partir des recettes. */
const ccAllergens = [['gluten','Céréales contenant du gluten','🌾'],['crustaces','Crustacés','🦐'],['oeufs','Œufs','🥚'],['poissons','Poissons','🐟'],['arachides','Arachides','🥜'],['soja','Soja','🫘'],['lait','Lait','🥛'],['fruits-a-coque','Fruits à coque','🌰'],['celeri','Céleri','🌿'],['moutarde','Moutarde',''],['sesame','Sésame',''],['sulfites','Anhydride sulfureux et sulfites',''],['lupin','Lupin',''],['mollusques','Mollusques','🐚']];
const CC_AL_MAX_AGE_DAYS = 180; // au-delà, la fiche repasse « À vérifier » (mettre 0 pour désactiver)
function ccAllergenDateState(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
  if (!m) return 'invalid';
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return 'invalid';
  const days = (Date.now() - t) / 864e5;
  if (days < -1) return 'invalid'; // date future (1 jour de tolérance pour les fuseaux)
  if (CC_AL_MAX_AGE_DAYS > 0 && days > CC_AL_MAX_AGE_DAYS) return 'expired';
  return 'ok';
}
function ccAllergenData(p) {
  const parse = v => typeof v === 'string' && v.trim() ? v.trim().toLowerCase().split(/\s*[,;|]\s*/) : [];
  const a = parse(p.allergens), t = parse(p.traces), valid = new Set(ccAllergens.map(x=>x[0]));
  const explicit = v => typeof v === 'string' && v.trim() !== '';
  const known = x => x.every(k=>valid.has(k)) || (x.length===1 && x[0]==='aucun');
  const dateState = ccAllergenDateState(p.allergens_updated);
  const verified = p.allergens_verified === true && explicit(p.allergens) && explicit(p.traces) && known(a) && known(t) && dateState === 'ok';
  return {verified, expired: dateState === 'expired', a:a.filter(k=>valid.has(k)), t:t.filter(k=>valid.has(k))};
}
function ccAllergenDetail(p) {
  const d=ccAllergenData(p);
  const labels = keys => ccAllergens.filter(x=>keys.includes(x[0])).map(x=>`<span class="cc-al-chip">${x[2]} ${x[1]}</span>`).join(' ');
  return `<section class="cc-extra cc-al-detail"><h3>Allergènes</h3>${d.verified ? `<p><strong>Contient :</strong></p><div>${labels(d.a)||'Aucun déclaré'}</div><p><strong>Traces possibles :</strong></p><div>${labels(d.t)||'Aucune déclarée'}</div><p>Fiche vérifiée le ${p.allergens_updated}.</p>` : `<p><strong>À vérifier</strong> — ${d.expired ? 'dernière vérification trop ancienne.' : 'fiche non confirmée.'}</p>`}<p>Les recettes, options et contaminations croisées peuvent modifier ces informations. Consultez notre équipe avant de consommer.</p></section>`;
}
function ccMountAllergens(root) {
  const selected = new Set();
  root.innerHTML += `<div class="cc-al-panel"><p class="cc-al-warning">En cas d’allergie, consultez notre équipe avant de consommer. L’absence déclarée ne garantit pas l’absence de contamination croisée. Les options et suppléments doivent être vérifiés séparément.</p><fieldset><legend>Allergènes à éviter</legend><div class="cc-al-options">${ccAllergens.map(x=>`<label><input type="checkbox" value="${x[0]}"> ${x[2]} ${x[1]}</label>`).join('')}</div></fieldset><button type="button" class="cc-al-reset">Réinitialiser</button><label class="cc-al-search">Rechercher un produit<input type="search" placeholder="Nom du produit"></label><p class="cc-al-count" role="status"></p><p class="cc-al-legend">● Contient · ▲ Traces possibles · — Non déclaré · ? À vérifier</p><div class="cc-al-scroll" tabindex="0" role="region" aria-label="Tableau des allergènes"><table><caption>Tableau des allergènes par produit</caption><thead><tr><th scope="col">Produit</th>${ccAllergens.map(x=>`<th scope="col">${x[1]}</th>`).join('')}</tr></thead><tbody></tbody></table></div></div>`;
  const panel=root.querySelector('.cc-al-panel'), input=panel.querySelector('input[type=search]');
  function draw(){
    const all=[...menuItems,...offers,...items];
    const list=all.filter(p=>{const d=ccAllergenData(p);return ccNormalize(p.name).includes(ccNormalize(input.value)) && (!selected.size || (d.verified && [...selected].every(k=>!d.a.includes(k)&&!d.t.includes(k))));});
    panel.querySelector('.cc-al-count').textContent=`${list.length} produit(s) sur ${all.length}. `+(selected.size?'Les fiches non vérifiées et les allergènes sélectionnés (y compris les traces) sont exclus. Aucun résultat ne garantit une consommation sans risque.':'');
    panel.querySelector('tbody').innerHTML=list.map(p=>{const d=ccAllergenData(p);return `<tr><th scope="row">${safe(p.name)}</th>${ccAllergens.map(([k])=>{const s=!d.verified?'unknown':d.a.includes(k)?'contains':d.t.includes(k)?'trace':'absent';const v={unknown:['?','À vérifier'],contains:['●','Contient'],trace:['▲','Traces possibles'],absent:['—','Non déclaré']}[s];return `<td class="cc-al-${s}" title="${v[1]}"><span aria-hidden="true">${v[0]}</span><span class="cc-al-sr">${v[1]}</span></td>`;}).join('')}</tr>`;}).join('');
  }
  panel.addEventListener('change',e=>{if(e.target.type==='checkbox'){e.target.checked?selected.add(e.target.value):selected.delete(e.target.value);draw();}});
  input.addEventListener('input',draw);
  panel.querySelector('.cc-al-reset').onclick=()=>{selected.clear();panel.querySelectorAll('input[type=checkbox]').forEach(x=>x.checked=false);input.value='';draw();};
  window.ccRefreshAllergens=()=>{if(panel.isConnected)draw();};draw();
}
