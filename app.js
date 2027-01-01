import { baisse, casier, ecartSuspect, fusionner, gainPieces, listesPab, NIVEAUX, TRIS, UNIVERS, chercher, comprendre, difficulte, prixMin, prixPiece, remise, similaires } from './recherche.mjs';

const $ = s => document.querySelector(s), main = $('#contenu');
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const lienSur = u => /^https:\/\//.test(u) ? e(u) : '#';
const euros = n => isFinite(n) && n > 0 ? n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }) : '';
const rond = n => n < 10 ? euros(n) : `${Math.round(n).toLocaleString('fr-FR')} €`; // une estimation ne se donne pas au centime
const nb = n => n.toLocaleString('fr-FR');
const jour = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const icone = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const PAYS = { 'LEGO.com': 'Livré en France', 'Alternate.fr': 'Boutique en français', BlueBrixx: 'Expédié d’Allemagne', freakware: 'Expédié d’Allemagne', Steingemachtes: 'Expédié d’Allemagne', Brixies: 'Expédié d’Allemagne' };
const SITES = { LEGO: 'https://www.lego.com/fr-fr', COBI: 'https://cobi.com/', CaDA: 'https://www.instagram.com/cada.toys/', Lumibricks: 'https://www.lumibricks.com/', Pantasy: 'https://pantasy.com/', MEGA: 'https://shop.mattel.com/', 'Mattel Brick Shop': 'https://shop.mattel.com/', iambrick: 'https://iambrick.com/', Brixies: 'https://brixies.de/', BlueBrixx: 'https://www.bluebrixx.com/fr/', Reobrix: 'https://reobrix.com/' };

// Trustpilot refuse d'être affiché dans un cadre (x-frame-options: deny) : sa page s'ouvre dans une mini fenêtre. Sans page connue, on ouvre sa recherche. La note et le mot du visiteur restent dans son navigateur.
const TRUSTPILOT = { 'LEGO.com': 'review/www.lego.com', 'Alternate.fr': 'review/alternate.fr', BlueBrixx: 'review/www.bluebrixx.com', freakware: 'review/www.freakware.de', Steingemachtes: 'search?query=steingemachtes.de', Brixies: 'search?query=brixies.de' };
const encadreAvis = s => s.o.length ? `<aside class="avis-boutiques" aria-label="Avis sur les boutiques"><strong>Ces boutiques sont-elles fiables ?</strong><p class="petit doux">Lisez leurs avis Trustpilot, puis gardez votre propre note. Vous seul la voyez.</p><ul>${s.o.map(([b]) => `<li>${TRUSTPILOT[b] ? `<a data-tp href="https://fr.trustpilot.com/${TRUSTPILOT[b]}" target="_blank" rel="noopener"><span>${e(b)}</span><small>Voir les avis${icone('sortie')}</small></a>` : `<span class="sans-avis">${e(b)}</span>`}${rangee(`boutique:${b}`, 'note', 'Votre note', ` pour ${b}`)}<input data-mot="${e(`boutique:${b}`)}" maxlength="120" value="${e(moi(`boutique:${b}`).avis)}" aria-label="Votre mot sur ${e(b)}" placeholder="Livraison rapide, carton bien protégé…"></li>`).join('')}</ul></aside>` : '';
const maNote = b => { const m = memoire[`boutique:${b}`]; return m?.note || m?.avis ? `<small>Votre avis : ${[m.note && `${m.note} sur 5`, e(m.avis)].filter(Boolean).join(', ')}</small>` : ''; };

let memoire = {}; // avis, vitrine et souhaits du visiteur, dans son navigateur
try { memoire = JSON.parse(localStorage.brickers ?? '{}'); } catch {}
const moi = id => memoire[id] ??= {};
const garder = () => { try { localStorage.brickers = JSON.stringify(Object.fromEntries(Object.entries(memoire).filter(([, m]) => Object.values(m).some(Boolean)))); } catch {} };

const perso = s => { const m = memoire[s.id]; if (m?.vu) { s.vu = m.vu; s.k ??= m.cout; } return s; }; // prix noté par le visiteur pour un set retiré

let sets = [], parId = new Map(), marques = [], prixPasses = {}, filtres = { tri: 'pertinence' }, visibles = 48, comparer = [], anciens = false, dateReleve;

const photo = (s, taille = 480) => {
  if (!s.i) return '<div class="photo">Photo non disponible</div>';
  const u = s.i.includes('www.lego.com/cdn') ? `${s.i}?fit=bounds&format=webp&quality=80&width=${taille}&height=${taille}&dpr=1` : s.i;
  return `<div class="photo"><img src="${lienSur(u)}" alt="" loading="lazy" decoding="async"></div>`;
};
const etoiles = (n, texte = '') => `<span class="etoiles" role="img" aria-label="${nb(n)} sur 5">${[1, 2, 3, 4, 5].map(i => `<svg class="${i <= Math.round(n) ? 'ok' : ''}" aria-hidden="true"><use href="#i-etoile"/></svg>`).join('')}<span>${nb(n)}${texte}</span></span>`;
const niveau = s => { const d = difficulte(s); return d ? `<span class="niveau"><i aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<b class="${i <= d ? 'ok' : ''}"></b>`).join('')}</i>${NIVEAUX[d]}</span>` : ''; };
const boutiques = s => s.o.filter(o => o[1]).length;

const SUSPECT = 'Écart suspect : vérifiez les frais de port et la disponibilité';
function carte(s, plus = '') {
  const p = prixMin(s), r = remise(s), normal = Math.max(...s.o.map(o => o[4] || 0), 0), n = boutiques(s);
  return `<li class="carte"><a href="#set/${e(s.id)}">${photo(s)}<span class="petit doux">${e(s.b)}${s.ref ? ' ' + e(s.ref) : ''}</span><h3>${e(s.n)}</h3>
    ${s.r ? etoiles(s.r) : ''}<span class="petit doux">${[s.p && nb(s.p) + ' pièces', s.a].filter(Boolean).join(', ')}</span><span class="petit">${niveau(s)}</span>
    <span class="prix num">${isFinite(p) ? euros(p) + (r >= .05 ? `<s>${euros(normal)}</s>` : '') : '<span class="petit doux">Prix non relevé</span>'}</span>
    <span class="petit doux">${n > 1 ? `${n} boutiques` : n ? e(s.o[0][0]) : ''}${isFinite(prixPiece(s)) ? ` · ${(prixPiece(s) * 100).toFixed(1).replace('.', ',')} c/pièce` : ''}</span>${ecartSuspect(s) ? `<span class="alerte" title="${SUSPECT}">Écart suspect</span>` : ''}${gainPieces(s) > 0 ? `<span class="petit eco">Pièces seules, environ ${rond(s.k)}</span>` : ''}${plus}</a>
    <button type="button" class="rond coeur" data-souhait="${e(s.id)}" aria-pressed="${!!moi(s.id).souhait}" aria-label="Ajouter ${e(s.n)} aux souhaits">${icone('coeur')}</button>
    <label><input type="checkbox" data-comparer="${e(s.id)}" ${comparer.includes(s.id) ? 'checked' : ''}>Comparer</label></li>`;
}
const rail = (titre, liste, lien = '', plus = () => '') => liste.length ? `<section class="rail"><header><h2>${titre}</h2>${lien}</header><ul tabindex="0" aria-label="${titre}">${liste.map(s => carte(s, plus(s))).join('')}</ul></section>` : '';

const EXEMPLES = ['Une voiture facile à moins de 50 €', 'Un cadeau pour un enfant de 8 ans, 40 € maximum', 'Des fleurs entre 30 et 60 €', 'Alternative au 75313'];
function accueil() {
  const promos = chercher(sets, { promo: true, photo: true, tri: 'remise' }).filter(s => s.o[0][3]);
  const v = sets.filter(s => s.i && s.p > 500 && boutiques(s) > 1 && s.o[0][3] && prixMin(s) > 60 && !ecartSuspect(s)).sort((a, b) => ecart(b) - ecart(a))[0];
  main.innerHTML = `<section class="une"><div><h1 lang="en" aria-label="Brick is love, brick is life">${['Brick', 'is', 'love,', 'brick', 'is', 'life'].map((m, i) => `<span class="mot" style="--i:${i}" aria-hidden="true">${m}</span>`).join(' ')}</h1>
    <p>Le meilleur prix du jour pour ${nb(sets.length)} sets LEGO et marques alternatives. Comparez les boutiques, puis achetez directement chez elles.</p>
    <form class="envoi" id="form-une"><input id="demande-une" aria-label="Décrivez le set que vous cherchez" placeholder="Une voiture facile à moins de 50 €" autocomplete="off"><button class="plein">Demander</button></form>
    <div class="puces">${EXEMPLES.slice(1).map(x => `<button type="button" data-demande="${e(x)}">${e(x)}</button>`).join('')}</div></div>
    ${v ? `<a class="vedette" href="#set/${e(v.id)}"><img src="${lienSur(v.i.includes('lego.com/cdn') ? v.i + '?fit=bounds&format=webp&quality=85&width=800&height=800' : v.i)}" alt=""><div><h2>${e(v.n)}</h2><p class="petit doux">${e(v.b)} ${e(v.ref)}</p><ol class="num">${v.o.filter(o => o[1]).map(o => `<li><span>${e(o[0])}</span><span>${euros(o[1])}</span></li>`).join('')}</ol><p class="petit">${euros(ecart(v))} d’écart entre les boutiques</p></div></a>` : ''}</section>
    ${rail('Les plus fortes remises', promos.slice(0, 12), '<button type="button" class="lien" data-voir=\'{"promo":true,"tri":"remise"}\'>Tout voir</button>')}
    ${rail('Alternatives au meilleur prix par pièce', chercher(sets, { sauf: ['LEGO'], pMin: 500, tri: 'piece' }).filter(s => s.i && s.o[0][3]).slice(0, 12), '<button type="button" class="lien" data-voir=\'{"sauf":["LEGO"],"tri":"piece"}\'>Tout voir</button>')}
    ${rail('Les mieux notés', chercher(sets, { note: 4.7, photo: true, enVente: true, tri: 'note' }).filter(s => s.p > 300).slice(0, 12), '<button type="button" class="lien" data-voir=\'{"note":4.5,"tri":"note"}\'>Tout voir</button>')}`;
}
const ecart = s => { const p = s.o.map(o => o[1]).filter(Boolean); return Math.max(...p) - Math.min(...p); };

const OPTIONS = { pdf: 'Notice PDF disponible', photo: 'Avec photo seulement', rentable: 'Moins cher en pièces' };
const LIBELLES = { pertinence: 'Pertinence', prix: 'Prix croissant', 'prix-desc': 'Prix décroissant', piece: 'Prix par pièce', note: 'Mieux notés', remise: 'Remises', pieces: 'Nombre de pièces', recent: 'Plus récents' };
const cases = (nom, valeurs, libelle = x => x, compte) => valeurs.map(v => `<label><input type="checkbox" name="${nom}" value="${e(v)}" ${filtres[nom]?.includes(v) ? 'checked' : ''}><span>${e(libelle(v))}</span>${compte ? `<span class="num">${nb(compte.get(v) ?? 0)}</span>` : ''}</label>`).join('');
function catalogue() {
  const parMarque = new Map(marques);
  main.innerHTML = `<div class="catalogue"><form class="filtres" id="filtres" aria-label="Filtres">
    <fieldset><legend>Prix</legend><div class="bornes"><label>Minimum €<input name="min" type="number" min="0" inputmode="decimal" value="${filtres.min ?? ''}"></label><label>Maximum €<input name="max" type="number" min="0" inputmode="decimal" value="${filtres.max ?? ''}"></label></div>
      <label><input type="checkbox" name="promo" ${filtres.promo ? 'checked' : ''}><span>En promotion</span></label><label><input type="checkbox" name="compare" ${filtres.compare ? 'checked' : ''}><span>Au moins deux boutiques</span></label></fieldset>
    <fieldset><legend>Affichage</legend>${Object.entries(OPTIONS).map(([k, v]) => `<label><input type="checkbox" name="${k}" ${filtres[k] ? 'checked' : ''}><span>${v}</span></label>`).join('')}</fieldset>
    <fieldset><legend>Marque</legend><div class="long">${cases('marques', marques.map(m => m[0]), x => x, parMarque)}</div></fieldset>
    <fieldset><legend>Difficulté estimée</legend><div>${cases('niveaux', [1, 2, 3, 4, 5], n => NIVEAUX[n])}</div></fieldset>
    <fieldset><legend>Note minimale</legend><div>${[0, 4, 4.5].map(n => `<label><input type="radio" name="note" value="${n}" ${(filtres.note ?? 0) === n ? 'checked' : ''}><span>${n ? nb(n) + ' et plus' : 'Toutes'}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Univers</legend><div class="long">${cases('univers', [...UNIVERS.map(u => u[0]), 'Autres'])}</div></fieldset>
    <fieldset><legend>Pièces</legend><div class="bornes"><label>Minimum<input name="pMin" type="number" min="0" inputmode="numeric" value="${filtres.pMin ?? ''}"></label><label>Maximum<input name="pMax" type="number" min="0" inputmode="numeric" value="${filtres.pMax ?? ''}"></label></div></fieldset>
    <fieldset><legend>Anciens sets LEGO</legend><label><input type="checkbox" name="anciens" ${anciens ? 'checked' : ''}><span>Inclure les sets depuis 1949</span></label></fieldset>
  </form><section><div class="tete"><h1 id="compte" aria-live="polite"></h1><button type="button" id="btn-filtres" aria-expanded="false" aria-controls="filtres">Filtres</button>
    <label>Trier <select id="tri">${Object.keys(TRIS).map(t => `<option value="${t}" ${filtres.tri === t ? 'selected' : ''}>${LIBELLES[t]}</option>`).join('')}</select></label></div><div class="puces actifs" id="actifs"></div><div id="resultats"></div></section></div>`;
  resultats();
}
function resultats() {
  if (filtres.rentable && !anciens && Object.values(memoire).some(m => m.vu)) chargerAnciens().then(ok => { if (ok && $('#resultats')) { $('[name=anciens]').checked = true; resultats(); } }); // sets retirés au prix noté
  const r = chercher(sets, filtres);
  $('#compte').textContent = `${nb(r.length)} set${r.length > 1 ? 's' : ''}`;
  const puces = [];
  const puce = (k, texte, v) => puces.push(`<button type="button" data-retirer="${k}" data-valeur="${e(v ?? '')}" aria-label="Retirer ${e(texte)}">${e(texte)}${icone('fermer')}</button>`);
  if (filtres.q) puce('q', `« ${filtres.q} »`);
  for (const k of ['marques', 'univers', 'niveaux']) filtres[k]?.forEach(v => puce(k, k === 'niveaux' ? NIVEAUX[v] : v, v));
  if (filtres.sauf) puce('sauf', 'Marques alternatives');
  if (filtres.min) puce('min', `Dès ${filtres.min} €`); if (filtres.max) puce('max', `Jusqu’à ${filtres.max} €`);
  if (filtres.pMin) puce('pMin', `${filtres.pMin} pièces minimum`); if (filtres.pMax) puce('pMax', `${filtres.pMax} pièces maximum`);
  if (filtres.age) puce('age', `Adapté à ${filtres.age} ans`); if (filtres.note) puce('note', `Note ${nb(filtres.note)} et plus`);
  if (filtres.promo) puce('promo', 'En promotion'); if (filtres.compare) puce('compare', 'Au moins deux boutiques');
  for (const k in OPTIONS) if (filtres[k]) puce(k, OPTIONS[k]);
  $('#actifs').innerHTML = puces.join('') + (puces.length > 1 ? '<button type="button" class="lien" data-effacer>Tout effacer</button>' : '');
  const aide = filtres.rentable ? '<p class="doux aide">Sets vendus plus cher que leurs pièces neuves à l’unité, hors livraison, boîte et notice. Un set retiré apparaît ici quand vous notez sur sa fiche le prix vu ailleurs.</p>' : '';
  $('#resultats').innerHTML = aide + (r.length ? `<ul class="grille">${r.slice(0, visibles).map(s => carte(s)).join('')}</ul>${r.length > visibles ? '<button type="button" class="suite" data-plus>Afficher plus de sets</button>' : ''}`
    : `<div class="vide"><h2>Aucun set ne correspond</h2><p>Retirez un filtre${anciens ? '' : ', ou cherchez aussi parmi les anciens sets LEGO'}.</p>${anciens ? '<button type="button" data-effacer>Effacer les filtres</button>' : '<button type="button" class="plein" data-anciens>Chercher dans les anciens sets</button>'}</div>`);
}

function courbe(id) {
  const h = prixPasses[id];
  if (!h || h.length < 2) return `<p class="doux">Suivi commencé le ${jour(h?.[0]?.[0] ?? dateReleve)}. La courbe apparaîtra au premier changement de prix.</p>`;
  const pts = [...h, [dateReleve, h.at(-1)[1]]], t = pts.map(p => +new Date(p[0])), v = pts.map(p => p[1]), [a, b] = [Math.min(...v), Math.max(...v)], X = i => 8 + 584 * (t[i] - t[0]) / (t.at(-1) - t[0] || 1), Y = n => 96 - 66 * (n - a) / (b - a || 1);
  return `<svg class="courbe" viewBox="0 0 600 130" role="img" aria-label="Prix entre ${euros(a)} et ${euros(b)}"><path d="M${X(0)} ${Y(v[0])}${v.slice(1).map((n, i) => `H${X(i + 1)}V${Y(n)}`).join('')}"/><text x="8" y="${Y(b) - 8}">${euros(b)}</text><text x="8" y="122">${jour(pts[0][0])}, plus bas : ${euros(a)}</text></svg>`;
}
function notice(s) {
  const page = s.b === 'LEGO' ? `https://www.lego.com/fr-fr/service/building-instructions/${encodeURIComponent(s.ref)}` : s.o.some(o => o[0] === 'BlueBrixx') && ['BlueBrixx', 'Modbrix', 'BRYX'].includes(s.b) ? 'https://www.bluebrixx.com/fr/service/instructions-de-montage/' : `https://www.google.com/search?q=${encodeURIComponent(`${s.b} ${s.ref} ${s.n} notice montage PDF`)}`;
  if (s.pdf) return `<p class="doux">Notice officielle, ${s.pdf.length > 1 ? `${s.pdf.length} fichiers PDF` : 'un fichier PDF'}. Certains sont lourds.</p><ul class="notices">${s.pdf.map((p, i) => `<li><a href="https://assets.prod.dbix.i.lego.com/pdf/${e(p)}.pdf" target="_blank" rel="noopener"><img src="https://imageresizer.prod.dbix.i.lego.com/products/pdf/${e(p)}.png" alt="" loading="lazy">Ouvrir ${s.pdf.length > 1 ? `le livret ${i + 1}` : 'la notice'}</a></li>`).join('')}</ul>`;
  const texte = s.b === 'LEGO' ? 'Chercher la notice sur LEGO.com' : page.includes('bluebrixx') ? `Ouvrir les notices BlueBrixx et saisir ${s.ref}` : 'Chercher la notice sur le web';
  return `<p class="doux">${s.b === 'LEGO' ? 'LEGO met en ligne la plupart des notices depuis 1996.' : page.includes('bluebrixx') ? 'BlueBrixx donne ses notices à partir du numéro d’article.' : 'Cette marque ne publie pas de liste de notices que nous puissions relier au set.'}</p><p><a href="${e(page)}" target="_blank" rel="noopener">${e(texte)}</a></p>`;
}
const CRITERES = [['note', 'Note générale'], ['qualite', 'Qualité des briques'], ['notice', 'Clarté de la notice']];
const rangee = (id, k, nom, suite = '') => `<div class="noter"><span>${nom}</span><div role="group" aria-label="${nom}${e(suite)}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-noter="${k}" data-n="${n}" data-id="${e(id)}" class="${n <= (moi(id)[k] ?? 0) ? 'ok' : ''}" aria-pressed="${moi(id)[k] === n}" aria-label="${n} sur 5">${icone('etoile')}</button>`).join('')}</div></div>`;
const noter = id => CRITERES.map(([k, nom]) => rangee(id, k, nom)).join('');

function fiche(id) {
  const s = parId.get(id);
  if (!s) { if (!anciens && id.startsWith('lego-')) return chargerAnciens().then(ok => ok ? router() : 0); main.innerHTML = '<div class="vide"><h1>Set introuvable</h1><p>Il a peut-être quitté le catalogue. <a href="#catalogue">Retour au catalogue</a></p></div>'; return; }
  const offres = s.o.filter(o => o[1]), p = prixMin(s), q = encodeURIComponent(`${s.b} ${s.ref || s.n}`), heures = s.p && s.p / 250;
  document.title = `${s.n}, ${s.b} ${s.ref} | Brickers`;
  main.innerHTML = `<button type="button" class="lien retour" data-retour>${icone('retour')}Retour</button><article class="fiche">${photo(s, 1000)}<div>
    <p class="doux">${e(s.b)}${s.ref ? ' ' + e(s.ref) : ''}</p><h1>${e(s.n)}</h1>${s.r ? etoiles(s.r, ` · avis clients ${e(s.rs)}`) : '<p class="petit doux">Aucune note publiée par les boutiques suivies</p>'}
    <dl class="faits">${[['Pièces', s.p && nb(s.p)], ['Difficulté estimée', niveau(s)], ['Montage, environ', heures && (heures < 1 ? 'moins d’1 h' : `${Math.round(heures)} h`)], ['Âge conseillé', s.g && e(s.g.replace('+', ' ans et plus'))], ['Année', s.a], ['Prix par pièce', isFinite(prixPiece(s)) && `${(prixPiece(s) * 100).toFixed(1).replace('.', ',')} centimes`], ['Univers', e(s.c)]].filter(x => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <div class="actions"><button type="button" class="coeur" data-souhait="${e(id)}" aria-pressed="${!!moi(id).souhait}">${icone('coeur')}Souhait</button><button type="button" data-possede="${e(id)}" aria-pressed="${!!moi(id).possede}">${moi(id).possede ? 'Dans ma vitrine' : 'Je l’ai'}</button><label class="petit" style="display:flex;align-items:center;gap:8px;padding:0 8px"><input type="checkbox" data-comparer="${e(id)}" ${comparer.includes(id) ? 'checked' : ''}>Comparer</label></div>
    <section class="bloc"><h2>Comparer les prix</h2>${offres.length > 1 ? `<p class="eco">${euros(ecart(s))} d’économie entre la boutique la moins chère et la plus chère</p>` : `<p class="doux">${offres.length ? 'Une seule boutique suivie propose ce set.' : 'Aucun prix relevé pour ce set.'}</p>`}
      <ol class="offres">${s.o.map(o => `<li><div><strong>${e(o[0])}</strong><small>${[PAYS[o[0]], o[1] ? (o[3] ? 'En stock' : 'Stock à vérifier') : ''].filter(Boolean).join(' · ')}</small>${maNote(o[0])}${o === s.o[0] && ecartSuspect(s) ? `<span class="alerte">${SUSPECT}</span>` : ''}</div><div class="montant num">${euros(o[1])}${o[1] > p ? `<small>+ ${euros(o[1] - p)}</small>` : ''}</div><a class="${o === s.o[0] ? 'plein' : ''}" href="${lienSur(o[2])}" target="_blank" rel="noopener noreferrer">Voir l’offre${icone('sortie')}</a></li>`).join('')}</ol>
      <p class="petit doux">Prix relevés le ${jour(dateReleve)}, hors livraison. Chercher ailleurs, sans prix relevé :</p><div class="ailleurs"><a href="https://www.idealo.fr/prechcat.html?q=${q}" target="_blank" rel="noopener">idealo</a><a href="https://www.amazon.fr/s?k=${q}" target="_blank" rel="noopener">Amazon</a><a href="https://www.ebay.fr/sch/i.html?_nkw=${q}" target="_blank" rel="noopener">eBay</a>${s.b === 'LEGO' ? `<a href="https://www.bricklink.com/v2/search.page?q=${encodeURIComponent(s.ref)}" target="_blank" rel="noopener">BrickLink</a>` : ''}</div>${encadreAvis(s)}</section>
    ${offres.length ? `<section class="bloc"><h2>Évolution du prix</h2>${courbe(id)}<div class="cible"><label>Prix cible €<input type="number" min="0" inputmode="decimal" data-cible="${e(id)}" value="${moi(id).cible ?? ''}"></label><p class="petit doux" data-etat>${etatCible(s)}</p></div></section>` : ''}
    ${s.b === 'LEGO' ? '<section class="bloc" id="pieces"><h2>Acheter les pièces à l’unité</h2><p class="doux">Chargement de la liste…</p></section>' : ''}
    <section class="bloc"><h2>Notice de montage</h2>${notice(s)}</section>
    <section class="bloc"><h2>Votre avis</h2><p class="petit doux">Enregistré dans ce navigateur, visible par vous seul.</p><div id="noter">${noter(id)}</div><textarea id="avis" data-id="${e(id)}" aria-label="Votre commentaire" placeholder="Montage, solidité, autocollants…">${e(moi(id).avis)}</textarea></section>
  </div></article><div class="suite-fiche"><div id="proches"></div>${rail(s.b === 'LEGO' ? 'Alternatives d’autres marques' : 'Sets proches d’autres marques', similaires(sets, s, 10))}</div>`;
  if (s.b === 'LEGO') afficherPieces(s);
}

// Liste des pièces : Brick Owl prépare le panier depuis sa page du set, Pick a Brick le remplit depuis un fichier.
let couleurs, listes = [], complete;
const lirePieces = async f => { const r = await fetch(`donnees/pieces/${f}.json`); if (!r.ok) throw new Error(f); return r.json(); };
const boutonsListes = ref => listes.map((_, i) => `<button type="button" data-liste="${i}" data-ref="${e(ref)}">Télécharger la liste${listes.length > 1 ? ` ${i + 1}` : ''}</button>`).join('');
const manquantes = l => { const n = l.filter(p => !p[0]).length; return n ? ` ${nb(n)} sorte${n > 1 ? 's' : ''} sans référence LEGO n’y ${n > 1 ? 'figurent' : 'figure'} pas.` : ''; };
function verdict(s) {
  const p = isFinite(prixMin(s)) ? prixMin(s) : s.vu, g = gainPieces(s); if (!p || !s.k) return '';
  return g > 0 ? `<span class="eco">Environ ${rond(g)} de moins en achetant les pièces.</span> Comptez en plus la livraison ; vous n’aurez ni boîte ni notice papier.` : `Le set complet coûte ${g ? `environ ${rond(-g)} de moins` : 'le même prix'} : mieux vaut l’acheter tel quel.`;
}
async function afficherPieces(s) {
  const zone = $('#pieces'); let pieces, noms, plus;
  try {
    const [c, k] = await Promise.all([lirePieces(casier(s.ref)), couleurs ?? lirePieces('couleurs')]); couleurs = k; pieces = c.sets[s.ref]; noms = c.noms; plus = c.plus?.[s.ref] ?? [];
  } catch { zone.lastElementChild.textContent = 'La liste des pièces n’a pas pu être chargée. Vérifiez la connexion, puis rouvrez cette page.'; return; }
  if (!zone.isConnected) return;
  const rebrickable = `<a href="https://rebrickable.com/sets/${encodeURIComponent(s.ref)}-1/" target="_blank" rel="noopener">Voir ce set et ses modèles alternatifs sur Rebrickable</a>`;
  if (!pieces) { zone.lastElementChild.innerHTML = `Rebrickable n’a pas encore l’inventaire de ce set. ${rebrickable}`; return; }
  listes = listesPab(pieces); s.k = plus[0] || undefined; const retire = !isFinite(prixMin(s)), base = 'https://cdn.rebrickable.com/media/parts/';
  zone.innerHTML = `<h2>Acheter les pièces à l’unité</h2><p class="doux">${nb(pieces.reduce((t, p) => t + p[3], 0))} pièces de ${nb(pieces.length)} sortes, figurines comprises.</p>
    ${s.k ? `<div class="cout"><p><strong class="num">${rond(s.k)}</strong> environ en pièces neuves, hors livraison</p><p class="petit doux">Estimé avec les prix LEGO Pick a Brick, qui vend aujourd’hui ${plus[1]} % de ces pièces. Le reste est estimé d’après des pièces semblables.</p>${retire ? `<label>Prix du set vu ailleurs €<input type="number" min="0" inputmode="decimal" data-vu="${e(s.id)}" value="${s.vu ?? ''}"></label>` : ''}<p data-verdict aria-live="polite">${verdict(s)}</p></div>` : ''}
    <ul class="paniers">
      <li><strong>Brick Owl</strong><p class="doux">Neuf et occasion : le meilleur choix pour un set retiré. Ouvrez l’inventaire du set, puis « Acheter des pièces » pour tout commander d’un coup. Compte gratuit demandé.</p><a class="plein" href="https://www.brickowl.com/search/catalog?query=${encodeURIComponent(s.ref)}-1&amp;jump=1&amp;cat=3&amp;utm_source=brickers" target="_blank" rel="noopener">Ouvrir sur Brick Owl${icone('sortie')}</a></li>
      ${listes.length ? `<li><strong>LEGO Pick a Brick</strong><p class="doux">Pièces neuves LEGO. Téléchargez la liste, puis « Envoyer la liste » sur LEGO.com : votre panier se remplit.${listes.length > 1 ? ` LEGO accepte 200 sortes par envoi, d’où ${listes.length} fichiers.` : ''}${manquantes(pieces)} Les pièces arrêtées manqueront.</p><div class="actions">${boutonsListes(s.ref)}<a href="https://www.lego.com/fr-fr/pick-and-build/pick-a-brick" target="_blank" rel="noopener">Ouvrir Pick a Brick${icone('sortie')}</a></div></li>` : ''}
    </ul>
    <details><summary>Voir les ${nb(pieces.length)} sortes de pièces</summary><ul class="pieces">${pieces.map(([el, part, coul, qte, img]) => `<li><img src="${e(img ? base + img : `${base}elements/${el}.jpg`)}" alt="" loading="lazy" width="56" height="56"><div><span lang="en">${e(noms[part])}</span><small class="doux"><i style="background:#${e(couleurs[coul]?.[1] ?? '888')}"></i><span lang="en">${e(couleurs[coul]?.[0])}</span> · ${el || e(part)}</small></div><b class="num">${nb(qte)} ×</b></li>`).join('')}</ul></details>
    <p class="petit doux">Inventaire Rebrickable, noms en anglais. ${rebrickable}</p>`;
  const communes = new Map(plus[2]?.map(([ref, n, teinte]) => [`lego-${ref}`, [n, teinte]]));
  $('#proches').innerHTML = rail('Même esprit, encore en vente', [...communes.keys()].map(i => parId.get(i)).filter(Boolean), '', x => `<span class="petit doux">${nb(communes.get(x.id)[0])} pièces en commun, couleurs proches à ${communes.get(x.id)[1]} %</span>`);
}

// Commande groupée : les listes des sets comparés, réunies. Brick Owl lit les mêmes fichiers que Pick a Brick.
async function grouper(l) {
  const zone = $('#groupe'), lego = l.filter(s => s.b === 'LEGO'); if (!lego.length) return zone.remove();
  let lots; try { lots = (await Promise.all(lego.map(s => lirePieces(casier(s.ref)).then(c => [s, c.sets[s.ref], c.noms])))).filter(x => x[1]); } catch { zone.lastElementChild.textContent = 'Les listes de pièces n’ont pas pu être chargées. Vérifiez la connexion, puis rouvrez cette page.'; return; }
  if (!zone.isConnected) return;
  if (!lots.length) return zone.remove();
  const tout = fusionner(...lots.map(x => x[1])), noms = Object.assign({}, ...lots.map(x => x[2])), ref = lots.map(x => x[0].ref).join('-'), absents = l.filter(s => !lots.some(x => x[0] === s));
  listes = listesPab(tout); complete = JSON.stringify(tout.map(([el, part, coul, quantity]) => ({ elementId: el ? String(el) : null, part, color: coul, name: noms[part], quantity })), null, 1);
  zone.innerHTML = `<h2>Acheter toutes les pièces ensemble</h2><p class="doux">${lots.map(x => e(x[0].n)).join(' + ')} : ${nb(tout.reduce((t, p) => t + p[3], 0))} pièces de ${nb(tout.length)} sortes, doublons réunis.${absents.length ? ` Sans liste de pièces : ${absents.map(s => e(s.n)).join(', ')}.` : ''}</p>
    <ol class="paniers"><li><strong>1. Téléchargez ${listes.length > 1 ? `les ${listes.length} listes` : 'la liste'}</strong><p class="doux">Format Pick a Brick${listes.length > 1 ? ', 200 sortes au plus par fichier' : ''}.${manquantes(tout)} La liste complète en JSON les contient toutes.</p><div class="actions">${boutonsListes(ref)}<button type="button" data-complete="${e(ref)}">Liste complète (JSON)</button></div></li>
    <li><strong>2. Importez-${listes.length > 1 ? 'les' : 'la'} dans une boutique</strong><p class="doux">Brick Owl cherche les vendeurs les moins chers, anciennes pièces comprises, puis remplit les paniers ; compte gratuit demandé. Pick a Brick ne vend que les pièces LEGO actuelles.</p><div class="actions"><a class="plein" href="https://www.brickowl.com/pick_a_brick" target="_blank" rel="noopener">Ouvrir Brick Owl${icone('sortie')}</a><a href="https://www.lego.com/fr-fr/pick-and-build/pick-a-brick" target="_blank" rel="noopener">Ouvrir Pick a Brick${icone('sortie')}</a></div></li></ol>`;
}

function pageMarques() {
  const enPlus = Object.keys(SITES).filter(m => !marques.some(x => x[0] === m)).map(m => [m, 0]);
  main.innerHTML = `<div class="page"><h1>Marques</h1><p>Mattel Brick Shop, MEGA et iambrick bloquent la lecture automatique de leur catalogue. Leurs sets sont donc peu nombreux ici ; le lien mène à leur boutique.</p><ul class="marques">${[...marques, ...enPlus].map(([m, n]) => `<li><h2>${e(m)}</h2><p class="doux">${nb(n)} set${n > 1 ? 's' : ''}</p><div class="liens"><button type="button" class="lien" data-voir='${e(JSON.stringify({ marques: [m] }))}'>Voir les sets</button>${SITES[m] ? `<a href="${SITES[m]}" target="_blank" rel="noopener">${m === 'CaDA' ? 'Instagram officiel' : 'Site de la marque'}</a>` : ''}</div></li>`).join('')}</ul></div>`;
}

const euroCible = s => prixMin(s) - moi(s.id).cible; // reste à baisser avant le prix cible ; négatif ou nul quand il est atteint
function etatCible(s) {
  const c = moi(s.id).cible, r = euroCible(s);
  return !c ? 'Fixez un prix : le set rejoint <a href="#alertes">Mes alertes</a>, à consulter quand vous revenez. Aucun e-mail n’est envoyé.' : !isFinite(r) ? 'Aucun prix relevé pour l’instant.' : r <= 0 ? '<span class="eco">Prix cible atteint</span>' : `Encore ${euros(r)} à baisser. Suivi dans <a href="#alertes">Mes alertes</a>.`;
}
const avecCible = () => Object.keys(memoire).filter(i => memoire[i].cible);
const onglets = vue => `<nav class="onglets" aria-label="Mes listes"><a href="#vitrine" ${vue === 'vitrine' ? 'aria-current="page"' : ''}>Ma vitrine</a><a href="#alertes" ${vue === 'alertes' ? 'aria-current="page"' : ''}>Mes alertes${avecCible().length ? ` (${avecCible().length})` : ''}</a></nav>`;
function alertes() {
  const ids = avecCible();
  if (ids.some(i => !parId.has(i)) && !anciens) chargerAnciens().then(ok => ok && location.hash === '#alertes' && alertes());
  const l = ids.map(i => parId.get(i)).filter(Boolean).sort((a, b) => euroCible(a) - euroCible(b) || 0), nuit = s => baisse(prixPasses[s.id], dateReleve), n = l.filter(nuit).length;
  main.innerHTML = `<div class="page">${onglets('alertes')}<h1>Mes alertes</h1><p>${l.length ? `Du plus proche au plus loin de votre prix cible. ${n ? `${n} set${n > 1 ? 's ont' : ' a'} baissé au relevé du ${jour(dateReleve)}.` : `Aucune baisse au relevé du ${jour(dateReleve)}.`}` : 'Les prix sont relevés chaque nuit. Les sets dont vous fixez le prix cible se retrouvent ici.'}</p>
    ${l.length ? `<ul class="alertes">${l.map(s => `<li><a href="#set/${e(s.id)}">${photo(s, 200)}<span><strong>${e(s.n)}</strong><small class="doux">${e(s.b)} ${e(s.ref)}</small></span></a><div class="num"><strong>${euros(prixMin(s)) || 'Prix non relevé'}</strong>${nuit(s) ? `<small class="eco">En baisse de ${euros(nuit(s))}</small>` : ''}</div><div class="cible"><label>Prix cible €<input type="number" min="0" inputmode="decimal" data-cible="${e(s.id)}" value="${moi(s.id).cible}"></label><small>${isFinite(euroCible(s)) ? euroCible(s) <= 0 ? '<span class="eco">Prix cible atteint</span>' : `Encore ${euros(euroCible(s))}` : ''}</small></div><button type="button" class="rond" data-oublier="${e(s.id)}" aria-label="Supprimer l’alerte pour ${e(s.n)}">${icone('fermer')}</button></li>`).join('')}</ul>`
    : '<div class="vide"><h2>Aucune alerte</h2><p>Ouvrez la fiche d’un set et remplissez « Prix cible ».</p><p style="margin-top:14px"><a class="plein" href="#catalogue">Parcourir le catalogue</a></p></div>'}</div>`;
}

function vitrine() {
  const ids = Object.keys(memoire).filter(i => memoire[i].possede || memoire[i].souhait);
  if (ids.some(i => !parId.has(i)) && !anciens) { chargerAnciens().then(ok => ok && location.hash === '#vitrine' && vitrine()); }
  const L = k => ids.filter(i => memoire[i][k] && parId.has(i)).map(i => parId.get(i)), a = L('possede'), w = L('souhait'), somme = l => l.reduce((t, s) => t + (isFinite(prixMin(s)) ? prixMin(s) : 0), 0);
  main.innerHTML = `<div class="page">${onglets('vitrine')}<h1>Ma vitrine</h1><p>Vos sets et vos souhaits, gardés dans ce navigateur. Indiquez un prix cible : le set rejoint aussi vos alertes.</p>
    <dl class="chiffres">${[['Sets possédés', nb(a.length)], ['Pièces', nb(a.reduce((t, s) => t + (s.p || 0), 0))], ['Valeur au prix du jour', euros(somme(a)) || '0 €'], ['Coût des souhaits', euros(somme(w)) || '0 €']].map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join('')}</dl>
    ${w.length ? `<section class="rail"><header><h2>Souhaits</h2></header><ul class="grille" style="display:grid;grid-auto-flow:row;overflow:visible">${w.map(s => { const c = moi(s.id).cible; return carte(s).replace('</li>', `<div class="souhait"><label>Prix cible €<input type="number" min="0" inputmode="decimal" data-cible="${e(s.id)}" value="${c ?? ''}"></label>${c && prixMin(s) <= c ? '<span class="eco">Prix cible atteint</span>' : ''}</div></li>`); }).join('')}</ul></section>` : ''}
    ${a.length ? `<section><h2 style="margin-bottom:18px">Sets possédés</h2><ul class="grille">${a.map(s => carte(s)).join('')}</ul></section>` : ''}
    ${ids.length ? '' : '<div class="vide"><h2>Votre vitrine est vide</h2><p>Touchez le cœur d’un set, ou « Je l’ai » sur sa fiche.</p><p style="margin-top:14px"><a class="plein" href="#catalogue">Parcourir le catalogue</a></p></div>'}</div>`;
}

// Lien à partager : « 10316 » pour un set LEGO, l'identifiant complet pour les autres marques.
const adresse = () => `${location.pathname}?compare=${comparer.map(i => i.replace(/^lego-(?=[^-]+$)/, '')).join(',')}#comparer`;
async function lireLien(v) {
  const ids = [...new Set(v.split(',').map(x => x.trim().toLowerCase()).filter(Boolean))].slice(0, 4), trouver = x => [x, `lego-${x}`].find(i => parId.has(i));
  if (!ids.every(trouver)) await chargerAnciens();
  comparer = [...new Set(ids.map(trouver).filter(Boolean))];
}
function comparaison() {
  const l = comparer.map(i => parId.get(i)).filter(Boolean);
  if (l.length < 2) { main.innerHTML = '<div class="vide"><h1>Comparer des sets</h1><p>Cochez « Comparer » sur 2 à 4 sets du <a href="#catalogue">catalogue</a>.</p></div>'; return; }
  const ligne = (nom, val, texte, mieux) => { const v = l.map(val), top = mieux && mieux(...v.filter(x => x && isFinite(x))); return `<tr><th scope="row">${nom}</th>${l.map((s, i) => `<td class="${mieux && v[i] === top ? 'mieux' : ''}">${v[i] && v[i] !== Infinity ? texte(v[i], s) : '<span class="doux">Non connu</span>'}</td>`).join('')}</tr>`; };
  main.innerHTML = `<div class="page"><h1>Comparaison</h1><p>La meilleure valeur de chaque ligne est en vert.</p><div class="actions partage"><button type="button" data-partager>Copier le lien</button></div><div class="tableau" tabindex="0"><table><thead><tr><td></td>${l.map(s => `<th scope="col"><a href="#set/${e(s.id)}">${photo(s)}${e(s.n)}</a><br><span class="petit doux">${e(s.b)} ${e(s.ref)}</span></th>`).join('')}</tr></thead><tbody>
    ${ligne('Meilleur prix', prixMin, (v, s) => `${euros(v)}<br><a href="${lienSur(s.o[0][2])}" target="_blank" rel="noopener noreferrer">${e(s.o[0][0])}</a>`, Math.min)}${ligne('Prix par pièce', prixPiece, v => `${(v * 100).toFixed(1).replace('.', ',')} centimes`, Math.min)}${ligne('Pièces', s => s.p, nb, Math.max)}${ligne('Difficulté estimée', difficulte, (v, s) => niveau(s))}${ligne('Note', s => s.r, v => etoiles(v), Math.max)}${ligne('Âge conseillé', s => s.g, e)}${ligne('Boutiques suivies', boutiques, String, Math.max)}</tbody></table></div><section class="bloc" id="groupe"><h2>Acheter toutes les pièces ensemble</h2><p class="doux">Chargement des listes…</p></section></div>`;
  history.replaceState(null, '', adresse()); grouper(l);
}
function plateau() {
  const p = $('#plateau'); p.hidden = !comparer.length || location.hash === '#comparer';
  p.innerHTML = `<span>${comparer.length} set${comparer.length > 1 ? 's' : ''} à comparer</span>${comparer.length > 1 ? '<a class="plein" href="#comparer">Comparer</a>' : ''}<button type="button" class="rond" data-vider aria-label="Vider la comparaison">${icone('fermer')}</button>`;
}

async function chargerAnciens() {
  if (anciens) return true;
  try {
    const { themes, rows } = await (await fetch('donnees/anciens.json')).json(), base = 'https://cdn.rebrickable.com/media/sets/';
    for (const [ref, n, a, t, p, i] of rows) { const s = { id: `lego-${ref}`, b: 'LEGO', ref, n, a, t: themes[t], c: UNIVERS.find(([, r]) => r.test(`${n} ${themes[t]}`.toLowerCase()))?.[0] ?? 'Autres', p, i: i && base + i, o: [] }; if (!parId.has(s.id)) { sets.push(s); parId.set(s.id, perso(s)); } }
    return anciens = true;
  } catch { main.insertAdjacentHTML('afterbegin', '<p class="vide" role="alert">Les anciens sets n’ont pas pu être chargés. Vérifiez la connexion, puis réessayez.</p>'); return false; }
}

// Assistant
const ouvrirIA = () => { $('#assistant').hidden = false; $('#demande').focus(); if (!$('#fil').children.length) dire('<p>Dites-moi pour qui, quel budget ou quel thème.</p><div class="puces" style="margin-top:12px">' + EXEMPLES.map(x => `<button type="button" data-demande="${e(x)}">${e(x)}</button>`).join('') + '</div>'); };
const dire = (html, qui = 'lui') => { const d = document.createElement('div'); d.className = qui; d.innerHTML = html; $('#fil').append(d); d.scrollIntoView({ block: 'nearest' }); return d; };
async function demander(phrase) {
  phrase = phrase.trim(); if (!phrase) return;
  ouvrirIA(); dire(e(phrase), 'moi');
  const num = /alternative|équivalent|equivalent/i.test(phrase) && phrase.match(/\b\d{4,7}\b/)?.[0];
  if (num && !sets.some(s => s.ref === num)) await chargerAnciens(); // le set visé n'est peut-être plus vendu
  const { filtres: f, dit, cible } = comprendre(phrase, marques.map(m => m[0]), sets);
  let r = cible ? similaires(sets, cible, 20) : chercher(sets, f), intro = cible ? `Sets proches de ${cible.n} (${cible.ref}), chez d’autres marques, triés par prix à la pièce.` : dit.length ? `J’ai cherché : ${dit.join(', ')}.` : 'Je n’ai pas reconnu de critère précis. Voici les sets les plus pertinents.';
  if (!r.length && f.q && !cible) { const g = { ...f, q: undefined }; if (Object.keys(g).some(k => g[k] && !['enVente', 'tri'].includes(k)) && (r = chercher(sets, g)).length) intro += ` Rien avec « ${f.q} » ; j’ai retiré ce mot.`; }
  if (!r.length) intro += cible ? ' Je n’en trouve aucun de taille comparable.' : ' Aucun set ne réunit tout cela. Essayez un budget plus large ou un critère de moins.';
  const liste = r.length ? `<ul>${r.slice(0, 5).map(s => `<li><a href="#set/${e(s.id)}">${photo(s, 160)}<span><strong>${e(s.n)}</strong><span class="petit doux">${e(s.b)}${s.p ? `, ${nb(s.p)} pièces` : ''}</span></span><span class="num">${euros(prixMin(s))}</span></a></li>`).join('')}</ul>${cible || r.length < 6 ? '' : `<button type="button" data-voir='${e(JSON.stringify(f))}'>Voir les ${nb(r.length)} sets</button>`}` : '';
  const d = dire(`<p>${e(intro)}</p>${liste}`);
  let cle; try { cle = localStorage.brickersCle; } catch {}
  if (!cle || !r.length) return;
  const p = d.querySelector('p'); p.textContent = 'Gemini compare les sets trouvés…';
  try {
    const choix = r.slice(0, 25).map(s => ({ marque: s.b, numero: s.ref, nom: s.n, pieces: s.p, prix: prixMin(s), boutique: s.o[0]?.[0], note: s.r, difficulte: NIVEAUX[difficulte(s)] }));
    const rep = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cle }, body: JSON.stringify({ systemInstruction: { parts: [{ text: 'Tu conseilles des sets de briques, en français, en 80 mots maximum, sans Markdown. Appuie-toi uniquement sur la liste JSON fournie : n’invente ni set, ni prix, ni note. Si rien ne convient, dis-le.' }] }, contents: [{ role: 'user', parts: [{ text: `Demande : ${phrase}\nSets : ${JSON.stringify(choix)}` }] }] }) });
    if (!rep.ok) throw new Error(rep.status === 400 || rep.status === 403 ? 'clé refusée' : `erreur ${rep.status}`);
    const t = (await rep.json()).candidates?.[0]?.content?.parts?.map(x => x.text ?? '').join('').trim(); if (!t) throw new Error('réponse vide');
    p.textContent = `${t}\n\nRéponse de Gemini, à vérifier sur les fiches.`;
  } catch (x) { p.textContent = `${intro} Gemini n’a pas répondu (${x.message}).`; }
}

function voir(f) { filtres = { tri: 'pertinence', ...f }; $('#q').value = f.q ?? ''; visibles = 48; if (location.hash === '#catalogue') router(); else location.hash = '#catalogue'; if (innerWidth < 960) $('#assistant').hidden = true; }
let precedente;
function telecharger(texte, type, nom) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], { type })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
function router() {
  const h = decodeURIComponent(location.hash.slice(1)), vue = h.split('/')[0];
  if (vue === 'contenu') return;
  document.title = 'Brickers, brick is love, brick is life';
  if (vue !== 'comparer' && location.search.includes('compare=')) history.replaceState(null, '', location.pathname + location.hash);
  ({ catalogue, marques: pageMarques, vitrine, alertes, comparer: comparaison, set: () => fiche(h.slice(4)) }[vue] ?? accueil)();
  document.querySelectorAll('.barre nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + (vue === 'alertes' ? 'vitrine' : vue)));
  plateau();
  if (precedente !== undefined && precedente !== h) { scrollTo(0, 0); main.focus({ preventScroll: true }); if (innerWidth < 960) $('#assistant').hidden = true; }
  precedente = h;
}

// Changement de vue animé : la photo du set passe de sa carte à sa fiche. Sans prise en charge ou en mouvement réduit, la vue change d'un coup.
let depart;
document.addEventListener('click', ev => { depart = ev.target.closest('.carte > a, .vedette')?.querySelector('.photo, img'); }, true);
function transition() {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return router();
  const versFiche = location.hash.startsWith('#set/');
  if (versFiche && depart?.isConnected) depart.style.viewTransitionName = 'produit';
  const t = document.startViewTransition(() => {
    if (depart) depart.style.viewTransitionName = '';
    router();
    const p = versFiche && depart && main.querySelector('.fiche > .photo'); if (p) p.style.viewTransitionName = 'produit';
    depart = undefined;
  });
  t.ready.catch(() => {}); // deux vues ouvertes coup sur coup : la première animation est abandonnée
  t.finished.finally(() => main.querySelector('.fiche > .photo')?.style.removeProperty('view-transition-name'));
}

document.addEventListener('click', ev => {
  const tp = ev.target.closest('[data-tp]');
  if (tp && innerWidth >= 700 && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey) { // sur téléphone, ou si la fenêtre est bloquée, le lien s'ouvre dans un onglet
    const l = 440, h = Math.min(680, screen.availHeight - 80), f = open('', 'trustpilot', `popup,width=${l},height=${h},left=${Math.round(screenX + outerWidth - l - 40)},top=${Math.round(screenY + 100)}`);
    if (f) { ev.preventDefault(); f.opener = null; f.location.href = tp.href; f.focus(); }
  }
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.souhait) { const m = moi(d.souhait); m.souhait = !m.souhait; garder(); location.hash === '#vitrine' ? vitrine() : b.setAttribute('aria-pressed', m.souhait); }
  else if (d.possede) { const m = moi(d.possede); m.possede = !m.possede; garder(); b.setAttribute('aria-pressed', m.possede); b.textContent = m.possede ? 'Dans ma vitrine' : 'Je l’ai'; }
  else if (d.noter) { const m = moi(d.id), n = +d.n; m[d.noter] = m[d.noter] === n ? undefined : n; garder(); b.parentElement.querySelectorAll('button').forEach(x => { x.classList.toggle('ok', +x.dataset.n <= (m[d.noter] ?? 0)); x.setAttribute('aria-pressed', +x.dataset.n === m[d.noter]); }); }
  else if (d.voir) voir(JSON.parse(d.voir));
  else if (d.demande) demander(d.demande);
  else if (d.retirer) { const k = d.retirer; if (Array.isArray(filtres[k]) && k !== 'sauf') filtres[k] = filtres[k].filter(v => String(v) !== d.valeur); else delete filtres[k]; if (k === 'q') $('#q').value = ''; catalogue(); }
  else if (d.liste) telecharger(listes[d.liste], 'text/csv', `pieces-${d.ref}${listes.length > 1 ? `-${+d.liste + 1}` : ''}.csv`);
  else if (d.complete) telecharger(complete, 'application/json', `pieces-${d.complete}.json`);
  else if (d.oublier) { moi(d.oublier).cible = undefined; garder(); alertes(); main.focus({ preventScroll: true }); }
  else if ('partager' in d) { const u = location.origin + adresse(); navigator.clipboard.writeText(u).then(() => { b.textContent = 'Lien copié'; }, () => { b.insertAdjacentHTML('afterend', `<a href="${e(u)}">${e(u)}</a>`); b.remove(); }); }
  else if ('effacer' in d) voir({});
  else if ('plus' in d) { visibles += 48; resultats(); }
  else if ('anciens' in d) { b.textContent = 'Chargement…'; chargerAnciens().then(ok => ok && catalogue()); }
  else if ('retour' in d) history.length > 1 ? history.back() : location.hash = '#catalogue';
  else if ('vider' in d) { comparer = []; document.querySelectorAll('[data-comparer]').forEach(x => x.checked = false); plateau(); }
  else if (b.id === 'btn-filtres') b.setAttribute('aria-expanded', $('#filtres').classList.toggle('ouvert'));
  else if (b.id === 'ouvrir-ia') $('#assistant').hidden ? ouvrirIA() : $('#assistant').hidden = true;
  else if (b.id === 'fermer-ia') { $('#assistant').hidden = true; $('#ouvrir-ia').focus(); }
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('#assistant').hidden) { $('#assistant').hidden = true; $('#ouvrir-ia').focus(); } });
document.addEventListener('submit', ev => {
  ev.preventDefault(); const f = ev.target.id;
  if (f === 'form-recherche') voir({ ...filtres, q: $('#q').value.trim() || undefined });
  if (f === 'form-une') demander($('#demande-une').value);
  if (f === 'form-ia') { demander($('#demande').value); $('#demande').value = ''; }
  if (f === 'form-cle') { const v = $('#cle').value.trim(); try { v ? localStorage.brickersCle = v : localStorage.removeItem('brickersCle'); } catch {} $('#cle').value = ''; dire(`<p>${v ? 'Clé enregistrée dans ce navigateur. Gemini rédigera les prochaines réponses.' : 'Clé effacée.'}</p>`); }
});
let attente;
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'q') { clearTimeout(attente); attente = setTimeout(() => { filtres.q = t.value.trim() || undefined; visibles = 48; if (location.hash === '#catalogue') resultats(); else if (filtres.q) location.hash = '#catalogue'; if (filtres.q) setTimeout(() => t.focus()); }, 180); }
  else if (t.id === 'avis') { moi(t.dataset.id).avis = t.value; garder(); }
  else if (t.dataset.mot) { moi(t.dataset.mot).avis = t.value; garder(); }
  else if (t.dataset.vu) { const s = parId.get(t.dataset.vu), m = moi(s.id); s.vu = m.vu = +t.value || undefined; m.cout = m.vu && s.k; garder(); $('[data-verdict]').innerHTML = verdict(s); }
  else if (t.dataset.cible) { moi(t.dataset.cible).cible = +t.value || undefined; garder(); }
  else if (t.id === 'tri') { filtres.tri = t.value; resultats(); }
  else if (t.dataset.comparer) { const i = t.dataset.comparer; if (t.checked) { if (comparer.length >= 4) { t.checked = false; $('#plateau span').textContent = '4 sets au maximum'; return; } comparer.push(i); } else comparer = comparer.filter(x => x !== i); plateau(); }
  else if (t.form?.id === 'filtres') {
    if (t.name === 'anciens') { if (t.checked) chargerAnciens().then(ok => ok && resultats()); else location.reload(); return; }
    const d = new FormData(t.form);
    for (const k of ['min', 'max', 'pMin', 'pMax', 'note']) filtres[k] = +d.get(k) || undefined;
    for (const k of ['marques', 'univers']) filtres[k] = d.getAll(k).length ? d.getAll(k) : undefined;
    filtres.niveaux = d.getAll('niveaux').length ? d.getAll('niveaux').map(Number) : undefined;
    filtres.promo = d.has('promo') || undefined; filtres.compare = d.has('compare') || undefined; if (filtres.marques) delete filtres.sauf;
    for (const k in OPTIONS) filtres[k] = d.has(k) || undefined;
    visibles = 48; resultats();
  }
});
document.addEventListener('change', ev => { const i = ev.target.dataset.cible; if (!i) return; const etat = $('[data-etat]'); if (etat) etat.innerHTML = etatCible(parId.get(i)); else location.hash === '#alertes' ? alertes() : vitrine(); });
// Les images viennent des boutiques : si l'une disparaît, on le dit au lieu d'afficher une icône cassée.
document.addEventListener('error', ev => { const p = ev.target.closest?.('.photo'); if (p) p.textContent = 'Photo non disponible'; else if (ev.target.tagName === 'IMG') ev.target.remove(); }, true);

try {
  const lire = async f => { const r = await fetch(`donnees/${f}.json`); if (!r.ok) throw new Error(f); return r.json(); };
  const [d, p, k] = await Promise.all([lire('sets'), lire('prix').catch(() => ({})), lire('pieces/couts').catch(() => ({}))]);
  sets = d.sets; dateReleve = d.date; prixPasses = p; for (const s of sets) if (s.b === 'LEGO') s.k = k[s.ref]; parId = new Map(sets.map(s => [s.id, perso(s)]));
  const n = new Map(); for (const s of sets) n.set(s.b, (n.get(s.b) ?? 0) + 1); marques = [...n].sort((a, b) => b[1] - a[1]);
  $('#date-prix').textContent = `Prix relevés le ${jour(dateReleve)}.`;
  const lien = new URLSearchParams(location.search).get('compare');
  if (lien && ['', '#', '#comparer'].includes(location.hash)) { await lireLien(lien); history.replaceState(null, '', '#comparer'); }
  let vu = location.hash; const suivre = () => { if (location.hash !== vu) { vu = location.hash; transition(); } };
  addEventListener('hashchange', suivre); addEventListener('popstate', suivre); router(); // popstate : au retour vers « ?compare= », hashchange ne se déclenche pas
} catch { main.innerHTML = '<div class="vide" role="alert"><h1>Les prix n’ont pas pu être chargés</h1><p>Vérifiez votre connexion, puis rechargez la page.</p></div>'; }
