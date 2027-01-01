// Logique pure du catalogue : univers, recherche, filtres, assistant. Aucun accès à la page.
export const normaliser = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/ß/g, 'ss');

// Les noms viennent de boutiques françaises, allemandes et anglaises : chaque univers couvre les trois langues.
export const UNIVERS = [
  ['Premier âge', /\b(duplo|premier age)\b/],
  ['Trains', /\b(dampflokomotive|hauptbahnhof|bahnsteig|museumsbahn|chemin de fer|rails?|trains?|locomotive|lokomotive|dampflok|tramway|tram|wagons?|gare|bahnhof|railway|railroad|tgv|metro)\b/],
  ['Avions', /\b(avions?|aircraft|airplane|flugzeug|helicopt\w*|hubschrauber|jet|messerschmitt|spitfire|boeing|airbus|concorde|biplan|bomber|corsair|cessna|lockheed|f-?\d{2}[a-z]?|mig-?\d+|heinkel|stuka|mustang p-?51)\b/],
  ['Bateaux', /\b(bateaux?|navires?|ship|schiff|boat|boot|voilier|titanic|sous-marin|u-boot|submarine|fregate|cuirasse|porte-avions|carrier|yacht|galion|paquebot)\b/],
  ['Militaire', /\b(panzerhaubitze|flak|panther|blinde|artillerie|schlachtschiff|chars?|panzer|tank|tiger|sherman|leopard|t-?34|bundeswehr|militaire|army|infanterie|soldats?|abrams|jagdpanther|sd\.?kfz|howitzer|world war|wwii)\b/],
  ['Espace', /\b(espace|space|fusee|rocket|rakete|nasa|star wars|stargate|star trek|spatiale?|astronaut\w*|lune|lunar|apollo|galax\w*|planet\w*|vaisseau|solar system|systeme solaire|shuttle|starship|mars)\b/],
  ['Voitures et engins', /\b(roadster|cabriolet|coupe|pick-?up|berline|limousine|lancia|subaru|alfa romeo|giulia|trabant|skoda|oldtimer|buggy|ambulance|chargeuse|remorque|depanneuse|police|polizei|feuerwehr|rettungswagen|radlader|gelandewagen|rosenbauer|deutz\w*|kipper|moissonneuse\w*|bulldozer|quad|scooter|velo|voitures?|car|auto|automobile|bolide|speed champions|technic|porsche|ferrari|lamborghini|mercedes\w*|bmw|audi|volkswagen|vw|ford|bugatti|mclaren|nissan|toyota|honda|mazda|opel|fiat|renault|peugeot|citroen|jeep|suzuki|corvette|camaro|mustang|shelby|maserati|koenigsegg|dodge|chevrolet|bus|camion|truck|lkw|tracteurs?|traktor|excavat\w*|bagger|pelleteuse|grue|crane|kran|moto|motorcycle|motorrad|racing|racer|f1|formula|supercar|sports car|sportwagen|vehicule|fahrzeug|fendt|claas|krone|pompiers|unimog)\b/],
  ['Fleurs et plantes', /\b(bluten|botanicals|bouleau|chene|sapins?|prunier\w*|cerisier\w*|tournesols?|foret|fleurs?|bouquet|botani\w*|roses?|orchidee|orchid|plantes?|pflanzen?|blumen\w*|flowers?|bonsai|cactus|tulipes?|arbres?|sakura|succulent\w*|sukkulenten)\b/],
  ['Animaux', /\b(loup|wolf|ecureuil|rainette|grenouille|tortue|baleine|dauphin|chibi|hamster|lapin|lievre|vache|cochon|mouton|araignee|abeille|libellule|carlin|pinguin|pingouin|manchot|hippocampe|crocodile|serpent|cygne|canard|martin-pecheur|rouge-gorge|grue cendree|mini ?tier\w*|animaux|animal|chats?|cat|chien|dog|hund|katze|oiseaux?|bird|vogel|cheval|chevaux|pferd|dinosaur\w*|tyrannosaur\w*|t-rex|triceratops|jurassic|lion|tigre|ours|panda|koala|dragon|poissons?|requin|papillon|hibou|perroquet|chiot|corgi|flamant|mesange|elephant|renard)\b/],
  ['Médiéval et pirates', /\b(cote au tresor|schatzkuste|monastere|kloster|festung|schloss|piraten|wikinger|donjon|seigneur|brigands?|poing-de-fer|eisenfausts?|blaustein|chateau|castle|burg|chevaliers?|knights?|ritter|medieval\w*|mittelalter\w*|pirates?|forteresse|viking\w*|taverne|forge)\b/],
  ['Architecture et ville', /\b(friends|creator 3-en-1|cabane|manoir|facade|observatoire|astronomes?|astronomen|leuchtturm|stade|stadion|garage|moulin|ferme|statue|monument|ecole|hopital|marche|neoncity|steampunk|cyberpunk|ruelle|fontaine|place|cour|chalet|architecture|architect\w*|maisons?|house|haus|villa|batiments?|building|gebaude|modular|modulaire|city|ville|stadt|tour|tower|turm|cathedrale|eglise|kirche|temple|tempel|skyline|cafe|restaurant|boutique|shop|store|bibliotheque|library|librairie|musee|museum|gratte-ciel|street|rue|phare|station|pont|bridge|hotel|cinema|book ?nook)\b/],
  ['Films et jeux vidéo', /\b(monkie kid|dreamzzz|la reine des neiges|mercredi|bluey|stranger things|peppa pig|miraculous|grinch|petit prince|kleine prinz|die drei|blade ?runner\w*|brickheadz|destiny|smart play|titi|harry potter|marvel|disney|batman|dc|super mario|minecraft|sonic|zelda|pokemon|fortnite|seigneur des anneaux|lord of the rings|one piece|ninjago|wicked|wednesday|shrek|indiana|avengers|spider-?man|asterix|animal crossing|sherlock|naruto|gremlins|retour vers le futur)\b/],
];
export const univers = texte => { const t = normaliser(texte); return UNIVERS.find(([, r]) => r.test(t))?.[0] ?? 'Autres'; };

export const prixMin = s => s.o.reduce((m, o) => o[1] && o[1] < m ? o[1] : m, Infinity);
export const prixPiece = s => s.p > 20 && isFinite(prixMin(s)) ? prixMin(s) / s.p : Infinity;
export const remise = s => { const ref = s.o.reduce((m, o) => Math.max(m, o[4] || 0), 0), p = prixMin(s); return ref > p ? 1 - p / ref : 0; };

// Une offre 40 % sous la suivante cache souvent des frais de port, un lot incomplet ou une rupture.
export const ecartSuspect = s => { const [a, b] = s.o.map(o => o[1]).filter(Boolean).sort((x, y) => x - y); return !!b && a < b * .6; };
// s.k : coût estimé des pièces à l'unité ; s.vu : prix noté par le visiteur pour un set retiré, qu'aucune boutique suivie ne vend.
export const gainPieces = s => { const p = isFinite(prixMin(s)) ? prixMin(s) : s.vu; return s.k && p ? p - s.k : -Infinity; };
// Baisse relevée au dernier passage, en euros.
export const baisse = (h, date) => h?.length > 1 && h.at(-1)[0] === date ? Math.max(0, h.at(-2)[1] - h.at(-1)[1]) : 0;

export const NIVEAUX = ['', 'Débutant', 'Facile', 'Intermédiaire', 'Avancé', 'Expert'];
// Estimation d'après le nombre de pièces, l'âge conseillé et la mécanique ; aucune marque ne publie de niveau officiel.
export function difficulte(s) {
  if (!s.p) return 0;
  let d = 1 + [150, 500, 1500, 3500].filter(n => s.p >= n).length;
  const age = parseFloat(s.g);
  if (age && age <= 5) d = Math.min(d, age <= 3 ? 1 : 2);
  if (/technic|cada|mould king/i.test(`${s.t} ${s.b}`) && s.p >= 300) d++;
  return Math.min(d, 5);
}

export const TRIS = {
  pertinence: null,
  prix: (a, b) => prixMin(a) - prixMin(b),
  'prix-desc': (a, b) => (isFinite(prixMin(b)) ? prixMin(b) : -1) - (isFinite(prixMin(a)) ? prixMin(a) : -1),
  piece: (a, b) => prixPiece(a) - prixPiece(b),
  note: (a, b) => (b.r || 0) - (a.r || 0),
  remise: (a, b) => remise(b) - remise(a),
  pieces: (a, b) => (b.p || 0) - (a.p || 0),
  recent: (a, b) => (b.a || 0) - (a.a || 0),
};

const index = new WeakMap();
const foin = s => { let t = index.get(s); if (!t) index.set(s, t = normaliser(`${s.n} ${s.b} ${s.ref} ${s.t} ${s.c}`)); return t; };
const racine = m => m.length > 4 ? m.replace(/(aux|x|s)$/, '') : m;

export function chercher(sets, f = {}) {
  const mots = normaliser(f.q).split(/[^a-z0-9-]+/).filter(Boolean).map(racine);
  const res = [];
  for (const s of sets) {
    if (f.marques?.length && !f.marques.includes(s.b)) continue;
    if (f.sauf?.includes(s.b)) continue;
    if (f.univers?.length && !f.univers.includes(s.c)) continue;
    const p = prixMin(s);
    if ((f.min || f.max || f.enVente) && !isFinite(p)) continue;
    if (f.min && p < f.min || f.max && p > f.max) continue;
    if (f.pMin && !(s.p >= f.pMin) || f.pMax && !(s.p <= f.pMax)) continue;
    if (f.niveaux?.length && !f.niveaux.includes(difficulte(s))) continue;
    if (f.note && !(s.r >= f.note)) continue;
    if (f.compare && new Set(s.o.filter(o => o[1]).map(o => o[0])).size < 2) continue;
    if (f.promo && remise(s) < 0.05) continue;
    if (f.pdf && !s.pdf || f.photo && !s.i || f.rentable && !(gainPieces(s) > 0)) continue;
    if (f.age && !(parseFloat(s.g) <= f.age && parseFloat(s.g) >= Math.min(f.age - 4, 10))) continue;
    let score = 0;
    if (mots.length) {
      const t = foin(s);
      if (!mots.every(m => t.includes(m))) continue;
      const nom = normaliser(s.n);
      score = mots.reduce((n, m) => n + (s.ref === m ? 20 : 0) + (new RegExp(`\\b${m}`).test(nom) ? 4 : 0), 0);
    }
    if (isFinite(p)) score += 3;
    if (!s.i && !mots.includes(normaliser(s.ref))) score -= 50; // sans photo : en fin de liste, sauf numéro demandé
    res.push([s, score + s.o.length + (s.r || 0) / 5]);
  }
  const tri = TRIS[f.tri];
  return res.sort(tri ? (a, b) => tri(a[0], b[0]) || b[1] - a[1] : (a, b) => b[1] - a[1]).map(x => x[0]);
}

export function similaires(sets, s, n = 6) {
  return sets.filter(x => x !== s && x.b !== s.b && x.c === s.c && s.c !== 'Autres' && x.p && s.p && Math.abs(Math.log(x.p / s.p)) < 0.6 && isFinite(prixMin(x)))
    .sort((a, b) => prixPiece(a) - prixPiece(b)).slice(0, n);
}

const nombre = s => +s.replace(/[\s.]/g, '').replace(',', '.');
const VIDES = new Set('je tu il on nous vous veux voudrais cherche chercher recherche trouve trouver montre moi un une des de du d le la les l pour a au aux avec sans et ou en sur dans qui que quoi est sont mon ma mes ton fils fille enfant ami cadeau idee idees set sets lego legos brique briques jeu construction plus moins cher chere chers cheres pas budget euros euro eur pieces piece ans an max maximum minimum environ entre meilleur meilleurs meilleure meilleures bon bons rapport qualite prix note notes bien promo promos promotion remise reduction solde soldes alternative alternatives equivalent equivalents marque marques autre autres petit petite grand grande gros grosse quel quelle quels quelles me conseille conseiller conseilles stp svp merci bonjour salut comme type genre j ai aime adore offrir noel anniversaire quelque chose ce cet cette the possible peu c s n ne'.split(' '));

// Traduit une demande en français courant vers des filtres. Marche hors ligne, sans service externe.
export function comprendre(phrase, marques, sets = []) {
  let t = normaliser(phrase).replace(/['’]/g, ' ');
  const f = { enVente: true }, dit = [];
  const prendre = (r, fn) => { const m = t.match(r); if (m) { fn(m); t = t.replace(m[0], ' '); } return !!m; };
  const N = '(\\d[\\d .]*(?:,\\d+)?)', E = '\\s*(?:€|euros?|eur\\b)', P = '\\s*(?:pieces?|briques?|pcs)\\b';
  const alt = /\b(alternatives?|equivalents?)\b/.test(t) && t.match(/\b(\d{4,7})\b/);
  if (alt) { const cible = sets.find(s => s.ref === alt[1]); if (cible) return { cible, filtres: {}, dit: [] }; }
  prendre(/(\d{1,2})\s*ans?\b/, m => { f.age = +m[1]; dit.push(`adapté à ${m[1]} ans`); });
  prendre(new RegExp(`entre\\s*${N}\\s*(?:et|a)\\s*${N}${P}`), m => { f.pMin = nombre(m[1]); f.pMax = nombre(m[2]); });
  prendre(new RegExp(`(?:moins de|max(?:imum)?|jusqu a)\\s*${N}${P}`), m => { f.pMax = nombre(m[1]); });
  prendre(new RegExp(`(?:plus de|au moins|min(?:imum)?)?\\s*${N}${P}`), m => { f.pMin = nombre(m[1]); });
  if (f.pMin || f.pMax) dit.push(`${f.pMin ? f.pMin + (f.pMax ? ' à ' : ' pièces minimum') : ''}${f.pMax ? (f.pMin ? '' : 'jusqu’à ') + f.pMax + ' pièces' : ''}`);
  prendre(new RegExp(`entre\\s*${N}(?:${E})?\\s*(?:et|a)\\s*${N}(?:${E})?`), m => { f.min = nombre(m[1]); f.max = nombre(m[2]); })
    || prendre(new RegExp(`(?:plus de|au moins|a partir de)\\s*${N}${E}`), m => { f.min = nombre(m[1]); })
    || prendre(new RegExp(`(?:moins de|max(?:imum)?|jusqu a|budget(?: de)?|sous|pour)\\s*${N}(?:${E})?`), m => { f.max = nombre(m[1]); })
    || prendre(new RegExp(`${N}${E}`), m => { f.max = nombre(m[1]); });
  if (f.min || f.max) dit.push(f.min && f.max ? `${f.min} à ${f.max} €` : f.max ? `${f.max} € maximum` : `${f.min} € minimum`);
  if (/\b(pas lego|sans lego|autre que lego|alternatives?)\b/.test(t)) { f.sauf = ['LEGO']; dit.push('marques alternatives'); }
  else {
    const vues = marques.filter(m => new RegExp(`\\b${normaliser(m).replace(/[^a-z0-9 ]/g, '.')}\\b`).test(t));
    if (vues.length) { f.marques = vues; dit.push(vues.join(', ')); vues.forEach(m => { t = t.replace(normaliser(m), ' '); }); }
  }
  for (const [r, n, mot] of [[/\b(debutants?|tres facile)\b/, [1], 'niveau débutant'], [/\b(facile|simple)\b/, [1, 2], 'niveau facile'], [/\bintermediaire\b/, [3], 'niveau intermédiaire'], [/\b(experts?)\b/, [5], 'niveau expert'], [/\b(difficile|complexe|avance)\b/, [4, 5], 'niveau avancé ou expert']])
    if (!f.niveaux && prendre(r, () => { f.niveaux = n; })) dit.push(mot);
  if (/\b(promo\w*|remise|reduction|soldes?)\b/.test(t)) { f.promo = true; f.tri = 'remise'; dit.push('en promotion'); }
  else if (/rapport qualite|prix (?:par|a la) piece/.test(t)) { f.tri = 'piece'; dit.push('meilleur prix par pièce'); }
  else if (/\b(moins cher\w*|pas cher\w*)\b/.test(t)) { f.tri = 'prix'; dit.push('du moins cher au plus cher'); }
  else if (/\b(mieux note\w*|meilleure?s?)\b/.test(t)) { f.tri = 'note'; dit.push('les mieux notés'); }
  else if (/\b(plus (?:grand|gros)\w*|enorme|geant)\b/.test(t)) { f.tri = 'pieces'; dit.push('les plus grands'); }
  const reste = t.split(/[^a-z0-9-]+/).filter(m => m.length > 1 && !VIDES.has(m));
  // Un mot qui nomme un univers (« voiture ») filtre par univers ; les autres restent des mots-clés.
  const u = UNIVERS.find(([nom, r]) => reste.some(m => r.test(m) || normaliser(nom).split(' ').some(x => racine(x) === racine(m))));
  if (u) {
    const precis = reste.filter(m => !GENERIQUES.test(m));
    if (precis.length) f.q = precis.join(' '); else { f.univers = [u[0]]; dit.push(u[0].toLowerCase()); }
  } else if (reste.length) f.q = reste.join(' ');
  if (f.q) dit.push(`« ${f.q} »`);
  return { filtres: f, dit };
}
const GENERIQUES = /^(voitures?|car|auto|avions?|bateaux?|navires?|trains?|espace|fleurs?|plantes?|animaux|animal|militaire|chars?|architecture|batiments?|maisons?|ville|chateaux?|medieval\w*|pirates?|camions?|vehicules?|engins?|films?|video)$/;

// Pièces : numéro du fichier qui contient un set, et listes au format de Pick a Brick (200 sortes et 999 exemplaires au maximum).
export const casier = ref => { let h = 0; for (const c of String(ref)) h = (h * 31 + c.charCodeAt(0)) % 512; return h; };
// Réunit les listes de plusieurs sets : une ligne par pièce et couleur, quantités additionnées.
export function fusionner(...listes) {
  const m = new Map();
  for (const p of listes.flat()) { const k = `${p[1]}|${p[2]}`, x = m.get(k); if (x) x[3] += p[3]; else m.set(k, [...p]); }
  return [...m.values()].sort((a, b) => b[3] - a[3]);
}
export function listesPab(pieces) {
  const l = pieces.filter(p => p[0]).map(p => `${p[0]},${Math.min(p[3], 999)}`);
  return Array.from({ length: Math.ceil(l.length / 200) }, (_, i) => ['elementId,quantity', ...l.slice(i * 200, i * 200 + 200)].join('\r\n'));
}
