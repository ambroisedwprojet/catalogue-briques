import { casier, listesPab, NIVEAUX, TRIS, UNIVERS, chercher, comprendre, difficulte, prixMin, prixPiece, remise, similaires } from './recherche.mjs';

const $ = s => document.querySelector(s), main = $('#contenu');
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const lienSur = u => /^https:\/\//.test(u) ? e(u) : '#';
const euros = n => isFinite(n) && n > 0 ? n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }) : '';
const nb = n => n.toLocaleString('fr-FR');
const jour = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const icone = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const PAYS = { 'LEGO.com': 'Livré en France', 'Alternate.fr': 'Boutique en français', BlueBrixx: 'Expédié d’Allemagne', freakware: 'Expédié d’Allemagne', Steingemachtes: 'Expédié d’Allemagne', Brixies: 'Expédié d’Allemagne' };
const SITES = { LEGO: 'https://www.lego.com/fr-fr', COBI: 'https://cobi.com/', CaDA: 'https://www.instagram.com/cada.toys/', Lumibricks: 'https://www.lumibricks.com/', Pantasy: 'https://pantasy.com/', MEGA: 'https://shop.mattel.com/', 'Mattel Brick Shop': 'https://shop.mattel.com/', iambrick: 'https://iambrick.com/', Brixies: 'https://brixies.de/', BlueBrixx: 'https://www.bluebrixx.com/fr/', Reobrix: 'https://reobrix.com/' };

// Trustpilot refuse d'être affiché dans un cadre (x-frame-options: deny) : sa page s'ouvre dans une mini fenêtre. Sans page connue, on ouvre sa recherche.
const TRUSTPILOT = { 'LEGO.com': 'review/www.lego.com', 'Alternate.fr': 'review/alternate.fr', BlueBrixx: 'review/www.bluebrixx.com', freakware: 'review/www.freakware.de', Steingemachtes: 'search?query=steingemachtes.de', Brixies: 'search?query=brixies.de' };
const encadreAvis = s => { const l = s.o.map(o => o[0]).filter(b => TRUSTPILOT[b]); return l.length ? `<aside class="avis-boutiques" aria-label="Avis sur les boutiques"><strong>Ces boutiques sont-elles fiables ?</strong><p class="petit doux">Lisez leurs avis Trustpilot dans une petite fenêtre, sans quitter la page.</p><ul>${l.map(b => `<li><a data-tp href="https://fr.trustpilot.com/${TRUSTPILOT[b]}" target="_blank" rel="noopener"><span>${e(b)}</span><small>Voir les avis${icone('sortie')}</small></a></li>`).join('')}</ul></aside>` : ''; };

let memoire = {}; // avis, vitrine et souhaits du visiteur, dans son navigateur
try { memoire = JSON.parse(localStorage.brickers ?? '{}'); } catch {}
const moi = id => memoire[id] ??= {};
const garder = () => { try { localStorage.brickers = JSON.stringify(Object.fromEntries(Object.entries(memoire).filter(([, m]) => Object.values(m).some(Boolean)))); } catch {} };

let sets = [], parId = new Map(), marques = [], prixPasses = {}, filtres = { tri: 'pertinence' }, visibles = 48, comparer = [], anciens = false, dateReleve;

const photo = (s, taille = 480) => {
  if (!s.i) return '<div class="photo">Photo non disponible</div>';
  const u = s.i.includes('www.lego.com/cdn') ? `${s.i}?fit=bounds&format=webp&quality=80&width=${taille}&height=${taille}&dpr=1` : s.i;
  return `<div class="photo"><img src="${lienSur(u)}" alt="" loading="lazy" decoding="async"></div>`;
};
const etoiles = (n, texte = '') => `<span class="etoiles" role="img" aria-label="${nb(n)} sur 5">${[1, 2, 3, 4, 5].map(i => `<svg class="${i <= Math.round(n) ? 'ok' : ''}" aria-hidden="true"><use href="#i-etoile"/></svg>`).join('')}<span>${nb(n)}${texte}</span></span>`;
const niveau = s => { const d = difficulte(s); return d ? `<span class="niveau"><i aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<b class="${i <= d ? 'ok' : ''}"></b>`).join('')}</i>${NIVEAUX[d]}</span>` : ''; };
const boutiques = s => s.o.filter(o => o[1]).length;

function carte(s) {
  const p = prixMin(s), r = remise(s), normal = Math.max(...s.o.map(o => o[4] || 0), 0), n = boutiques(s);
  return `<li class="carte"><a href="#set/${e(s.id)}">${photo(s)}<span class="petit doux">${e(s.b)}${s.ref ? ' ' + e(s.ref) : ''}</span><h3>${e(s.n)}</h3>
    ${s.r ? etoiles(s.r) : ''}<span class="petit doux">${[s.p && nb(s.p) + ' pièces', s.a].filter(Boolean).join(', ')}</span><span class="petit">${niveau(s)}</span>
    <span class="prix num">${isFinite(p) ? euros(p) + (r >= .05 ? `<s>${euros(normal)}</s>` : '') : '<span class="petit doux">Prix non relevé</span>'}</span>
    <span class="petit doux">${n > 1 ? `${n} boutiques` : n ? e(s.o[0][0]) : ''}${isFinite(prixPiece(s)) ? ` · ${(prixPiece(s) * 100).toFixed(1).replace('.', ',')} c/pièce` : ''}</span></a>
    <button type="button" class="rond coeur" data-souhait="${e(s.id)}" aria-pressed="${!!moi(s.id).souhait}" aria-label="Ajouter ${e(s.n)} aux souhaits">${icone('coeur')}</button>
    <label><input type="checkbox" data-comparer="${e(s.id)}" ${comparer.includes(s.id) ? 'checked' : ''}>Comparer</label></li>`;
}
const rail = (titre, liste, lien = '') => liste.length ? `<section class="rail"><header><h2>${titre}</h2>${lien}</header><ul tabindex="0" aria-label="${titre}">${liste.map(carte).join('')}</ul></section>` : '';

const EXEMPLES = ['Une voiture facile à moins de 50 €', 'Un cadeau pour un enfant de 8 ans, 40 € maximum', 'Des fleurs entre 30 et 60 €', 'Alternative au 75313'];
function accueil() {
  const promos = chercher(sets, { promo: true, tri: 'remise' }).filter(s => s.o[0][3]);
  const v = sets.filter(s => s.i && s.p > 500 && boutiques(s) > 1 && s.o[0][3] && prixMin(s) > 60).sort((a, b) => ecart(b) - ecart(a))[0];
  main.innerHTML = `<section class="une"><div><h1 lang="en" aria-label="Brick is love, brick is life">${['Brick', 'is', 'love,', 'brick', 'is', 'life'].map((m, i) => `<span class="mot" style="--i:${i}" aria-hidden="true">${m}</span>`).join(' ')}</h1>
    <p>Le meilleur prix du jour pour ${nb(sets.length)} sets LEGO et marques alternatives. Comparez les boutiques, puis achetez directement chez elles.</p>
    <form class="envoi" id="form-une"><input id="demande-une" aria-label="Décrivez le set que vous cherchez" placeholder="Une voiture facile à moins de 50 €" autocomplete="off"><button class="plein">Demander</button></form>
    <div class="puces">${EXEMPLES.slice(1).map(x => `<button type="button" data-demande="${e(x)}">${e(x)}</button>`).join('')}</div></div>
    ${v ? `<a class="vedette" href="#set/${e(v.id)}"><img src="${lienSur(v.i.includes('lego.com/cdn') ? v.i + '?fit=bounds&format=webp&quality=85&width=800&height=800' : v.i)}" alt=""><div><h2>${e(v.n)}</h2><p class="petit doux">${e(v.b)} ${e(v.ref)}</p><ol class="num">${v.o.filter(o => o[1]).map(o => `<li><span>${e(o[0])}</span><span>${euros(o[1])}</span></li>`).join('')}</ol><p class="petit">${euros(ecart(v))} d’écart entre les boutiques</p></div></a>` : ''}</section>
    ${rail('Les plus fortes remises', promos.slice(0, 12), '<button type="button" class="lien" data-voir=\'{"promo":true,"tri":"remise"}\'>Tout voir</button>')}
    ${rail('Alternatives au meilleur prix par pièce', chercher(sets, { sauf: ['LEGO'], pMin: 500, tri: 'piece' }).filter(s => s.i && s.o[0][3]).slice(0, 12), '<button type="button" class="lien" data-voir=\'{"sauf":["LEGO"],"tri":"piece"}\'>Tout voir</button>')}
    ${rail('Les mieux notés', chercher(sets, { note: 4.7, enVente: true, tri: 'note' }).filter(s => s.p > 300).slice(0, 12), '<button type="button" class="lien" data-voir=\'{"note":4.5,"tri":"note"}\'>Tout voir</button>')}`;
}
const ecart = s => { const p = s.o.map(o => o[1]).filter(Boolean); return Math.max(...p) - Math.min(...p); };

const LIBELLES = { pertinence: 'Pertinence', prix: 'Prix croissant', 'prix-desc': 'Prix décroissant', piece: 'Prix par pièce', note: 'Mieux notés', remise: 'Remises', pieces: 'Nombre de pièces', recent: 'Plus récents' };
const cases = (nom, valeurs, libelle = x => x, compte) => valeurs.map(v => `<label><input type="checkbox" name="${nom}" value="${e(v)}" ${filtres[nom]?.includes(v) ? 'checked' : ''}><span>${e(libelle(v))}</span>${compte ? `<span class="num">${nb(compte.get(v) ?? 0)}</span>` : ''}</label>`).join('');
function catalogue() {
  const parMarque = new Map(marques);
  main.innerHTML = `<div class="catalogue"><form class="filtres" id="filtres" aria-label="Filtres">
    <fieldset><legend>Prix</legend><div class="bornes"><label>Minimum €<input name="min" type="number" min="0" inputmode="decimal" value="${filtres.min ?? ''}"></label><label>Maximum €<input name="max" type="number" min="0" inputmode="decimal" value="${filtres.max ?? ''}"></label></div>
      <label><input type="checkbox" name="promo" ${filtres.promo ? 'checked' : ''}><span>En promotion</span></label><label><input type="checkbox" name="compare" ${filtres.compare ? 'checked' : ''}><span>Au moins deux boutiques</span></label></fieldset>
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
  $('#actifs').innerHTML = puces.join('') + (puces.length > 1 ? '<button type="button" class="lien" data-effacer>Tout effacer</button>' : '');
  $('#resultats').innerHTML = r.length ? `<ul class="grille">${r.slice(0, visibles).map(carte).join('')}</ul>${r.length > visibles ? '<button type="button" class="suite" data-plus>Afficher plus de sets</button>' : ''}`
    : `<div class="vide"><h2>Aucun set ne correspond</h2><p>Retirez un filtre${anciens ? '' : ', ou cherchez aussi parmi les anciens sets LEGO'}.</p>${anciens ? '<button type="button" data-effacer>Effacer les filtres</button>' : '<button type="button" class="plein" data-anciens>Chercher dans les anciens sets</button>'}</div>`;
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
const noter = id => CRITERES.map(([k, nom]) => `<div class="noter"><span>${nom}</span><div role="group" aria-label="${nom}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-noter="${k}" data-n="${n}" data-id="${e(id)}" class="${n <= (moi(id)[k] ?? 0) ? 'ok' : ''}" aria-pressed="${moi(id)[k] === n}" aria-label="${n} sur 5">${icone('etoile')}</button>`).join('')}</div></div>`).join('');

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
      <ol class="offres">${s.o.map(o => `<li><div><strong>${e(o[0])}</strong><small>${[PAYS[o[0]], o[1] ? (o[3] ? 'En stock' : 'Stock à vérifier') : ''].filter(Boolean).join(' · ')}</small></div><div class="montant num">${euros(o[1])}${o[1] > p ? `<small>+ ${euros(o[1] - p)}</small>` : ''}</div><a class="${o === s.o[0] ? 'plein' : ''}" href="${lienSur(o[2])}" target="_blank" rel="noopener noreferrer">Voir l’offre${icone('sortie')}</a></li>`).join('')}</ol>
      <p class="petit doux">Prix relevés le ${jour(dateReleve)}, hors livraison. Chercher ailleurs, sans prix relevé :</p><div class="ailleurs"><a href="https://www.idealo.fr/prechcat.html?q=${q}" target="_blank" rel="noopener">idealo</a><a href="https://www.amazon.fr/s?k=${q}" target="_blank" rel="noopener">Amazon</a><a href="https://www.ebay.fr/sch/i.html?_nkw=${q}" target="_blank" rel="noopener">eBay</a>${s.b === 'LEGO' ? `<a href="https://www.bricklink.com/v2/search.page?q=${encodeURIComponent(s.ref)}" target="_blank" rel="noopener">BrickLink</a>` : ''}</div>${encadreAvis(s)}</section>
    ${offres.length ? `<section class="bloc"><h2>Évolution du prix</h2>${courbe(id)}</section>` : ''}
    ${s.b === 'LEGO' ? '<section class="bloc" id="pieces"><h2>Acheter les pièces à l’unité</h2><p class="doux">Chargement de la liste…</p></section>' : ''}
    <section class="bloc"><h2>Notice de montage</h2>${notice(s)}</section>
    <section class="bloc"><h2>Votre avis</h2><p class="petit doux">Enregistré dans ce navigateur, visible par vous seul.</p><div id="noter">${noter(id)}</div><textarea id="avis" data-id="${e(id)}" aria-label="Votre commentaire" placeholder="Montage, solidité, autocollants…">${e(moi(id).avis)}</textarea></section>
  </div></article><div class="suite-fiche">${rail(s.b === 'LEGO' ? 'Alternatives d’autres marques' : 'Sets proches d’autres marques', similaires(sets, s, 10))}</div>`;
  if (s.b === 'LEGO') afficherPieces(s);
}

// Liste des pièces : Brick Owl prépare le panier depuis sa page du set, Pick a Brick le remplit depuis un fichier.
let couleurs, listes = [];
async function afficherPieces(s) {
  const zone = $('#pieces'); let pieces, noms;
  try {
    const lire = async f => { const r = await fetch(`donnees/pieces/${f}.json`); if (!r.ok) throw new Error(f); return r.json(); };
    const [c, k] = await Promise.all([lire(casier(s.ref)), couleurs ?? lire('couleurs')]); couleurs = k; pieces = c.sets[s.ref]; noms = c.noms;
  } catch { zone.lastElementChild.textContent = 'La liste des pièces n’a pas pu être chargée. Vérifiez la connexion, puis rouvrez cette page.'; return; }
  if (!zone.isConnected) return;
  const rebrickable = `<a href="https://rebrickable.com/sets/${encodeURIComponent(s.ref)}-1/" target="_blank" rel="noopener">Voir ce set et ses modèles alternatifs sur Rebrickable</a>`;
  if (!pieces) { zone.lastElementChild.innerHTML = `Rebrickable n’a pas encore l’inventaire de ce set. ${rebrickable}`; return; }
  listes = listesPab(pieces); const sans = pieces.filter(p => !p[0]).length, base = 'https://cdn.rebrickable.com/media/parts/';
  zone.innerHTML = `<h2>Acheter les pièces à l’unité</h2><p class="doux">${nb(pieces.reduce((t, p) => t + p[3], 0))} pièces de ${nb(pieces.length)} sortes, figurines comprises.</p>
    <ul class="paniers">
      <li><strong>Brick Owl</strong><p class="doux">Neuf et occasion : le meilleur choix pour un set retiré. Ouvrez l’inventaire du set, puis « Acheter des pièces » pour tout commander d’un coup. Compte gratuit demandé.</p><a class="plein" href="https://www.brickowl.com/search/catalog?query=${encodeURIComponent(s.ref)}-1&amp;jump=1&amp;cat=3&amp;utm_source=brickers" target="_blank" rel="noopener">Ouvrir sur Brick Owl${icone('sortie')}</a></li>
      ${listes.length ? `<li><strong>LEGO Pick a Brick</strong><p class="doux">Pièces neuves LEGO. Téléchargez la liste, puis « Envoyer la liste » sur LEGO.com : votre panier se remplit.${listes.length > 1 ? ` LEGO accepte 200 sortes par envoi, d’où ${listes.length} fichiers.` : ''}${sans ? ` ${nb(sans)} sorte${sans > 1 ? 's' : ''} sans référence LEGO n’y ${sans > 1 ? 'figurent' : 'figure'} pas.` : ''} Les pièces arrêtées manqueront.</p><div class="actions">${listes.map((_, i) => `<button type="button" data-liste="${i}" data-ref="${e(s.ref)}">Télécharger la liste${listes.length > 1 ? ` ${i + 1}` : ''}</button>`).join('')}<a href="https://www.lego.com/fr-fr/pick-and-build/pick-a-brick" target="_blank" rel="noopener">Ouvrir Pick a Brick${icone('sortie')}</a></div></li>` : ''}
    </ul>
    <details><summary>Voir les ${nb(pieces.length)} sortes de pièces</summary><ul class="pieces">${pieces.map(([el, part, coul, qte, img]) => `<li><img src="${e(img ? base + img : `${base}elements/${el}.jpg`)}" alt="" loading="lazy" width="56" height="56"><div><span lang="en">${e(noms[part])}</span><small class="doux"><i style="background:#${e(couleurs[coul]?.[1] ?? '888')}"></i><span lang="en">${e(couleurs[coul]?.[0])}</span> · ${el || e(part)}</small></div><b class="num">${nb(qte)} ×</b></li>`).join('')}</ul></details>
    <p class="petit doux">Inventaire Rebrickable, noms en anglais. ${rebrickable}</p>`;
}

function pageMarques() {
  const enPlus = Object.keys(SITES).filter(m => !marques.some(x => x[0] === m)).map(m => [m, 0]);
  main.innerHTML = `<div class="page"><h1>Marques</h1><p>Mattel Brick Shop, MEGA et iambrick bloquent la lecture automatique de leur catalogue. Leurs sets sont donc peu nombreux ici ; le lien mène à leur boutique.</p><ul class="marques">${[...marques, ...enPlus].map(([m, n]) => `<li><h2>${e(m)}</h2><p class="doux">${nb(n)} set${n > 1 ? 's' : ''}</p><div class="liens"><button type="button" class="lien" data-voir='${e(JSON.stringify({ marques: [m] }))}'>Voir les sets</button>${SITES[m] ? `<a href="${SITES[m]}" target="_blank" rel="noopener">${m === 'CaDA' ? 'Instagram officiel' : 'Site de la marque'}</a>` : ''}</div></li>`).join('')}</ul></div>`;
}

function vitrine() {
  const ids = Object.keys(memoire).filter(i => memoire[i].possede || memoire[i].souhait);
  if (ids.some(i => !parId.has(i)) && !anciens) { chargerAnciens().then(ok => ok && location.hash === '#vitrine' && vitrine()); }
  const L = k => ids.filter(i => memoire[i][k] && parId.has(i)).map(i => parId.get(i)), a = L('possede'), w = L('souhait'), somme = l => l.reduce((t, s) => t + (isFinite(prixMin(s)) ? prixMin(s) : 0), 0);
  main.innerHTML = `<div class="page"><h1>Ma vitrine</h1><p>Vos sets et vos souhaits, gardés dans ce navigateur. Indiquez un prix cible : le set est signalé ici quand une boutique passe dessous.</p>
    <dl class="chiffres">${[['Sets possédés', nb(a.length)], ['Pièces', nb(a.reduce((t, s) => t + (s.p || 0), 0))], ['Valeur au prix du jour', euros(somme(a)) || '0 €'], ['Coût des souhaits', euros(somme(w)) || '0 €']].map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join('')}</dl>
    ${w.length ? `<section class="rail"><header><h2>Souhaits</h2></header><ul class="grille" style="display:grid;grid-auto-flow:row;overflow:visible">${w.map(s => { const c = moi(s.id).cible; return carte(s).replace('</li>', `<div class="souhait"><label>Prix cible €<input type="number" min="0" inputmode="decimal" data-cible="${e(s.id)}" value="${c ?? ''}"></label>${c && prixMin(s) <= c ? '<span class="eco">Prix cible atteint</span>' : ''}</div></li>`); }).join('')}</ul></section>` : ''}
    ${a.length ? `<section><h2 style="margin-bottom:18px">Sets possédés</h2><ul class="grille">${a.map(carte).join('')}</ul></section>` : ''}
    ${ids.length ? '' : '<div class="vide"><h2>Votre vitrine est vide</h2><p>Touchez le cœur d’un set, ou « Je l’ai » sur sa fiche.</p><p style="margin-top:14px"><a class="plein" href="#catalogue">Parcourir le catalogue</a></p></div>'}</div>`;
}

function comparaison() {
  const l = comparer.map(i => parId.get(i)).filter(Boolean);
  if (l.length < 2) { main.innerHTML = '<div class="vide"><h1>Comparer des sets</h1><p>Cochez « Comparer » sur 2 à 4 sets du <a href="#catalogue">catalogue</a>.</p></div>'; return; }
  const ligne = (nom, val, texte, mieux) => { const v = l.map(val), top = mieux && mieux(...v.filter(x => x && isFinite(x))); return `<tr><th scope="row">${nom}</th>${l.map((s, i) => `<td class="${mieux && v[i] === top ? 'mieux' : ''}">${v[i] && v[i] !== Infinity ? texte(v[i], s) : '<span class="doux">Non connu</span>'}</td>`).join('')}</tr>`; };
  main.innerHTML = `<div class="page"><h1>Comparaison</h1><p>La meilleure valeur de chaque ligne est en vert.</p><div class="tableau" tabindex="0"><table><thead><tr><td></td>${l.map(s => `<th scope="col"><a href="#set/${e(s.id)}">${photo(s)}${e(s.n)}</a><br><span class="petit doux">${e(s.b)} ${e(s.ref)}</span></th>`).join('')}</tr></thead><tbody>
    ${ligne('Meilleur prix', prixMin, (v, s) => `${euros(v)}<br><a href="${lienSur(s.o[0][2])}" target="_blank" rel="noopener noreferrer">${e(s.o[0][0])}</a>`, Math.min)}${ligne('Prix par pièce', prixPiece, v => `${(v * 100).toFixed(1).replace('.', ',')} centimes`, Math.min)}${ligne('Pièces', s => s.p, nb, Math.max)}${ligne('Difficulté estimée', difficulte, (v, s) => niveau(s))}${ligne('Note', s => s.r, v => etoiles(v), Math.max)}${ligne('Âge conseillé', s => s.g, e)}${ligne('Boutiques suivies', boutiques, String, Math.max)}</tbody></table></div></div>`;
}
function plateau() {
  const p = $('#plateau'); p.hidden = !comparer.length || location.hash === '#comparer';
  p.innerHTML = `<span>${comparer.length} set${comparer.length > 1 ? 's' : ''} à comparer</span>${comparer.length > 1 ? '<a class="plein" href="#comparer">Comparer</a>' : ''}<button type="button" class="rond" data-vider aria-label="Vider la comparaison">${icone('fermer')}</button>`;
}

async function chargerAnciens() {
  if (anciens) return true;
  try {
    const { themes, rows } = await (await fetch('donnees/anciens.json')).json(), base = 'https://cdn.rebrickable.com/media/sets/';
    for (const [ref, n, a, t, p, i] of rows) { const s = { id: `lego-${ref}`, b: 'LEGO', ref, n, a, t: themes[t], c: UNIVERS.find(([, r]) => r.test(`${n} ${themes[t]}`.toLowerCase()))?.[0] ?? 'Autres', p, i: i && base + i, o: [] }; if (!parId.has(s.id)) { sets.push(s); parId.set(s.id, s); } }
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
function router() {
  const h = decodeURIComponent(location.hash.slice(1)), vue = h.split('/')[0];
  if (vue === 'contenu') return;
  document.title = 'Brickers, brick is love, brick is life';
  ({ catalogue, marques: pageMarques, vitrine, comparer: comparaison, set: () => fiche(h.slice(4)) }[vue] ?? accueil)();
  document.querySelectorAll('.barre nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + vue));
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
  document.startViewTransition(() => {
    if (depart) depart.style.viewTransitionName = '';
    router();
    const p = versFiche && depart && main.querySelector('.fiche > .photo'); if (p) p.style.viewTransitionName = 'produit';
    depart = undefined;
  }).finished.finally(() => main.querySelector('.fiche > .photo')?.style.removeProperty('view-transition-name'));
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
  else if (d.noter) { const m = moi(d.id), n = +d.n; m[d.noter] = m[d.noter] === n ? undefined : n; garder(); $('#noter').innerHTML = noter(d.id); $(`#noter [data-noter="${d.noter}"][data-n="${n}"]`).focus(); }
  else if (d.voir) voir(JSON.parse(d.voir));
  else if (d.demande) demander(d.demande);
  else if (d.retirer) { const k = d.retirer; if (Array.isArray(filtres[k]) && k !== 'sauf') filtres[k] = filtres[k].filter(v => String(v) !== d.valeur); else delete filtres[k]; if (k === 'q') $('#q').value = ''; catalogue(); }
  else if (d.liste) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([listes[d.liste]], { type: 'text/csv' })); a.download = `pieces-${d.ref}${listes.length > 1 ? `-${+d.liste + 1}` : ''}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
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
    visibles = 48; resultats();
  }
});
document.addEventListener('change', ev => { if (ev.target.dataset.cible) vitrine(); });
// Les images viennent des boutiques : si l'une disparaît, on le dit au lieu d'afficher une icône cassée.
document.addEventListener('error', ev => { const p = ev.target.closest?.('.photo'); if (p) p.textContent = 'Photo non disponible'; else if (ev.target.tagName === 'IMG') ev.target.remove(); }, true);

try {
  const lire = async f => { const r = await fetch(`donnees/${f}.json`); if (!r.ok) throw new Error(f); return r.json(); };
  const [d, p] = await Promise.all([lire('sets'), lire('prix').catch(() => ({}))]);
  sets = d.sets; dateReleve = d.date; prixPasses = p; parId = new Map(sets.map(s => [s.id, s]));
  const n = new Map(); for (const s of sets) n.set(s.b, (n.get(s.b) ?? 0) + 1); marques = [...n].sort((a, b) => b[1] - a[1]);
  $('#date-prix').textContent = `Prix relevés le ${jour(dateReleve)}.`;
  addEventListener('hashchange', transition); router();
} catch { main.innerHTML = '<div class="vide" role="alert"><h1>Les prix n’ont pas pu être chargés</h1><p>Vérifiez votre connexion, puis rechargez la page.</p></div>'; }
