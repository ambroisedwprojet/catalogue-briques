// Fusionne les relevés bruts en donnees/sets.json (en vente), donnees/anciens.json (historique LEGO) et donnees/prix.json (évolution).
// Usage : node outils/assembler.mjs <dossier contenant sets.csv et themes.csv de Rebrickable>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { normaliser, prixMin, univers } from '../recherche.mjs';

const ici = new URL('.', import.meta.url);
const lire = f => JSON.parse(readFileSync(new URL(`brut/${f}.json`, ici), 'utf8'));
const ecrire = (f, t) => writeFileSync(new URL(`../donnees/${f}.json`, ici), t);
const slug = s => normaliser(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const MARQUES = { cobi: 'COBI', 'cobi-factory-sa': 'COBI', cada: 'CaDA', 'mould-king': 'Mould King', lumibricks: 'Lumibricks', funwhole: 'Lumibricks', 'funwhole-lumibricks': 'Lumibricks', pantasy: 'Pantasy', reobrix: 'Reobrix', revell: 'Revell',
  modbrix: 'Modbrix', bryx: 'BRYX', 'bluebrixx-play': 'BlueBrixx', 'bluebrixx-pro': 'BlueBrixx', 'bluebrixx-special': 'BlueBrixx', 'mega-cronstrux': 'MEGA', mega: 'MEGA', wange: 'Wange', sluban: 'Sluban', buildarmy: 'BuildArmy', lego: 'LEGO' };
const marque = m => MARQUES[slug(m)] ?? m;
const code = r => String(r ?? '').toUpperCase().replace(/^(COBI?|MK|LOZ|MOULD ?KING|SLUBAN|WANGE|PANTASY|REOBRIX|REVELL|REV|CADA|DK)[-_ ]?(?=[A-Z]?\d)/, '').replace(/[^A-Z0-9]/g, '');

const sets = [], parEan = new Map(), parCode = new Map();
function ajouter(x, boutique) {
  const b = marque(x.marque), c = code(x.ref), cle = c && `${b}|${c}`;
  let s = x.ean && parEan.get(x.ean) || cle && parCode.get(cle);
  if (!s) { s = { b, ref: c, n: x.nom, o: [] }; sets.push(s); }
  s.p ||= x.pieces || undefined; if (/^https:(?!.*undefined)/.test(x.img ?? '')) s.i ||= x.img; s.t ??= x.theme; s.g ??= x.age;
  if (x.note && !s.r) { s.r = x.note; s.rs = boutique; }
  if (x.nouveau) s.nv = 1;
  if (!s.o.some(o => o[0] === boutique)) s.o.push([boutique, x.prix ?? 0, x.url, x.stock === false ? 0 : 1, x.normal ?? 0]);
  if (x.ean) parEan.set(x.ean, s);
  if (cle) parCode.set(cle, s);
}

const csv = f => { // lecteur CSV minimal, guillemets compris
  const t = readFileSync(`${process.argv[2]}/${f}.csv`, 'utf8'), l = []; let r = [''], q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { r[r.length - 1] += '"'; i++; } else q = false; } else r[r.length - 1] += c; }
    else if (c === '"') q = true; else if (c === ',') r.push(''); else if (c === '\n') { l.push(r); r = ['']; } else if (c !== '\r') r[r.length - 1] += c; }
  return l.slice(1);
};
const themes = new Map(csv('themes').map(([id, nom, parent]) => [id, { nom, parent }]));
const racine = id => { let t = themes.get(id); while (t?.parent) t = themes.get(t.parent); return t?.nom; };
const histo = new Map();
for (const [num, nom, annee, th, pieces, img] of csv('sets')) {
  if (+pieces < 1 || ['Gear', 'Books'].includes(racine(th))) continue;
  histo.set(num.replace(/-1$/, ''), { num: num.replace(/-1$/, ''), nom, annee: +annee, theme: racine(th), pieces: +pieces, img });
}

// LEGO.com puis les boutiques françaises donnent leur nom et leur photo en premier.
for (const x of lire('lego').sets) if (x.pieces || histo.has(x.num)) ajouter({ ...x, marque: 'LEGO', ref: x.num, stock: !/OUT_OF_STOCK|SOLD_OUT|RETIRED|COMING/.test(x.dispo) }, 'LEGO.com');
for (const x of lire('bluebrixx').sets) if (x.pieces) ajouter({ ...x, ref: x.ref ?? x.url.match(/prod\/(\d+)/)?.[1] }, 'BlueBrixx');
const propre = s => s.replace(/, Jouets de construction$/, '').replace(/^(LEGO|COBI|Lumibricks|Sluban)\s+/i, '');
for (const x of lire('alternate').sets) {
  if (x.marque === 'LEGO' && !/^\d{4,7}$/.test(x.ref)) continue; // lots et accessoires sans numéro de set
  ajouter({ ...x, nom: propre(x.nom), theme: x.marque === 'LEGO' ? propre(x.nom).split(' - ')[0] : undefined }, 'Alternate.fr');
}
for (const x of lire('freakware').sets) if (x.marque) ajouter({ ...x, nom: x.nom.replace(/\s*\(\d+ Teile\).*$/, '').replace(/^(CaDA|COBI|Wange|FunWhole|Lumibricks|BuildArmy)\b[®\s-]*/i, ''), img: x.img && new URL(x.img, 'https://www.freakware.de/shop/').href }, 'freakware');
for (const x of lire('steingemachtes').sets) {
  const m = x.nom.match(/^(?:CaDA|COBI|Mould King|Pantasy|Wange|Gudi|LOZ|Reobrix|Revell|Panlos|Decool|Dubie|Feelo|Funwhole|Inbrixx|DK)[\s-]*([A-Z]{0,3}\d{3,}[A-Z]{0,2})\s*[-–]?\s*(.*)$/i);
  ajouter({ ...x, ref: m?.[1] ?? '', nom: m?.[2] || x.nom }, 'Steingemachtes');
}
for (const x of lire('brixies').sets) ajouter(x, 'Brixies');
for (const x of JSON.parse(readFileSync(new URL('manuel.json', ici), 'utf8')).sets) ajouter(x, x.marque);

const pdf = lire('notices').pdf, ids = new Set();
for (const s of sets) {
  const h = s.b === 'LEGO' && histo.get(s.ref);
  if (h) { s.a = h.annee; s.p ||= h.pieces; s.i ||= h.img; histo.delete(s.ref); }
  if (s.b === 'LEGO' && pdf[s.ref]) s.pdf = pdf[s.ref];
  s.t = (s.t || s.b).replace(/[™®]/g, ''); s.n = s.n.replace(/\s+/g, ' ').trim(); s.c = univers(`${s.n} ${s.b === 'LEGO' ? s.t : ''}`);
  const base = `${slug(s.b)}-${s.ref ? slug(s.ref) : slug(s.n).slice(0, 50)}`; let id = base, n = 2;
  while (ids.has(id)) id = `${base}-${n++}`;
  ids.add(s.id = id);
  s.o.sort((a, b) => (a[1] || 1e9) - (b[1] || 1e9));
}
const date = new Date().toISOString().slice(0, 10);
ecrire('sets', JSON.stringify({ date, sets }).replace(/\},\{"b"/g, '},\n{"b"'));
const themesH = [...new Set([...histo.values()].map(h => h.theme))].sort();
const lignes = [...histo.values()].sort((a, b) => b.annee - a.annee).map(h => JSON.stringify([h.num, h.nom, h.annee, themesH.indexOf(h.theme), h.pieces, h.img.replace('https://cdn.rebrickable.com/media/sets/', '')]));
ecrire('anciens', `{"themes":${JSON.stringify(themesH)},"rows":[\n${lignes.join(',\n')}\n]}`);

// Évolution : une ligne n'est ajoutée que si le meilleur prix change.
const f = new URL('../donnees/prix.json', ici), prix = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
for (const s of sets) { const p = prixMin(s), h = prix[s.id] ??= []; if (isFinite(p) && h.at(-1)?.[1] !== p) { if (h.at(-1)?.[0] === date) h.pop(); h.push([date, p]); } if (!h.length) delete prix[s.id]; }
ecrire('prix', JSON.stringify(prix).replace(/\]\],/g, ']],\n'));

const par = {}; for (const s of sets) par[s.b] = (par[s.b] ?? 0) + 1;
console.log(par, '\nen vente', sets.length, '| historique', lignes.length, '| au moins 2 boutiques', sets.filter(s => s.o.filter(o => o[1]).length > 1).length);
