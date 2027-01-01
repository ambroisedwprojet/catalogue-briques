// Écrit donnees/pieces/<0-511>.json : pour chaque set LEGO, sa liste de pièces (Rebrickable, figurines comprises), leur coût à l'unité (Pick a Brick) et les sets en vente qui en partagent le plus.
// Usage : node outils/pieces.mjs <dossier des CSV Rebrickable>. Ces fichiers (environ 60 Mo) sont refaits à chaque publication, jamais enregistrés dans Git.
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { casier } from '../recherche.mjs';

const IMG = 'https://cdn.rebrickable.com/media/parts/';
const champs = l => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m => m[1].startsWith('"') ? m[1].slice(1, -1).replaceAll('""', '"') : m[1]);
async function* csv(f) { let n = 0; for await (const l of createInterface({ input: createReadStream(`${process.argv[2]}/${f}.csv`), crlfDelay: Infinity })) if (n++ && l) yield champs(l); }

const donnees = new URL('../donnees/', import.meta.url), json = f => JSON.parse(readFileSync(new URL(f, donnees), 'utf8'));
const enVente = json('sets.json').sets.filter(s => s.b === 'LEGO' && s.p >= 30 && s.o.some(o => o[1])).map(s => s.ref);
const voulus = new Set([...json('sets.json').sets.filter(s => s.b === 'LEGO').map(s => s.ref), ...json('anciens.json').rows.map(r => r[0])]);

const inv = new Map(); // set ou figurine → [inventaire, version]
for await (const [id, v, num] of csv('inventories')) { const n = num.replace(/-1$/, ''); if ((voulus.has(n) || num.startsWith('fig-')) && !(inv.get(n)?.[1] <= +v)) inv.set(n, [id, +v]); }
const utiles = new Set([...inv.values()].map(x => x[0])), lots = new Map(), figs = new Map();
const pousser = (m, k, v) => m.has(k) ? m.get(k).push(v) : m.set(k, [v]);
for await (const [id, part, coul, qte, rechange, img] of csv('inventory_parts')) if (utiles.has(id) && rechange === 'False') pousser(lots, id, [part, coul, +qte, img]);
for await (const [id, fig, qte] of csv('inventory_minifigs')) if (utiles.has(id)) pousser(figs, id, [fig, +qte]);
const element = new Map(); // pièce|couleur → référence LEGO la plus récente, celle qui a le plus de chances d'être encore vendue
for await (const [el, part, coul] of csv('elements')) { const k = `${part}|${coul}`; if (!(+element.get(k) >= +el)) element.set(k, el); }
const noms = new Map(); for await (const [part, nom] of csv('parts')) noms.set(part, nom);
const couleurs = {}; for await (const [id, nom, rgb] of csv('colors')) couleurs[id] = [nom, rgb];

const casiers = Array.from({ length: 512 }, () => ({ noms: {}, sets: {}, plus: {} })); let faits = 0;
for (const ref of voulus) {
  const [id] = inv.get(ref) ?? [], somme = new Map(); if (!id) continue;
  const ajouter = (l, fois) => { for (const [part, coul, qte, img] of l ?? []) { const k = `${part}|${coul}`, x = somme.get(k); if (x) x[3] += qte * fois; else somme.set(k, [+(element.get(k) ?? 0), part, +coul, qte * fois, img?.replace(IMG, '') ?? '']); } };
  ajouter(lots.get(id), 1); for (const [fig, n] of figs.get(id) ?? []) ajouter(lots.get(inv.get(fig)?.[0]), n);
  if (!somme.size) continue;
  const c = casiers[casier(ref)]; c.sets[ref] = [...somme.values()].sort((a, b) => b[3] - a[3]).map(x => x[4] === `elements/${x[0]}.jpg` ? x.slice(0, 4) : x); faits++;
  for (const [, part] of c.sets[ref]) c.noms[part] = noms.get(part) ?? part;
}

// Coût à l'unité : prix de la pièce exacte, sinon de la même forme dans une autre couleur, sinon prix moyen des autres pièces du set.
const { prix } = JSON.parse(readFileSync(new URL('brut/pab.json', import.meta.url), 'utf8')), moyenne = new Map();
for (const [k, el] of element) if (prix[el]) pousser(moyenne, k.split('|')[0], prix[el]);
for (const [k, l] of moyenne) moyenne.set(k, l.sort((a, b) => a - b)[l.length >> 1]);
function cout(l) {
  let total = 0, connues = 0, dispo = 0, n = 0;
  for (const [el, part, , q] of l) { const p = prix[el] ?? moyenne.get(part); n += q; if (prix[el]) dispo += q; if (p) { total += p * q; connues += q; } }
  return connues < n / 2 ? [0, dispo / n] : [total * n / connues, dispo / n];
}

// Sets proches : pièces en commun (même forme, même couleur) rapportées au total des deux sets, puis ressemblance des couleurs.
const liste = ref => casiers[casier(ref)].sets[ref], candidats = enVente.filter(liste), parPiece = new Map(), parCouleur = new Map(), taille = [];
const palette = (l, n) => { const c = new Map(); for (const [, , coul, q] of l) c.set(coul, (c.get(coul) ?? 0) + q / n); return c; };
const total = l => l.reduce((t, p) => t + p[3], 0);
candidats.forEach((ref, i) => { const l = liste(ref); taille[i] = total(l); for (const [, part, coul, q] of l) pousser(parPiece, `${part}|${coul}`, [i, q]); for (const [c, x] of palette(l, taille[i])) pousser(parCouleur, c, [i, x]); });
function proches(ref) {
  const l = liste(ref), n = total(l), communes = new Float64Array(candidats.length), teinte = new Float64Array(candidats.length);
  for (const [, part, coul, q] of l) for (const [i, x] of parPiece.get(`${part}|${coul}`) ?? []) communes[i] += Math.min(q, x);
  for (const [c, q] of palette(l, n)) for (const [i, x] of parCouleur.get(c) ?? []) teinte[i] += Math.min(q, x);
  return candidats.map((r, i) => [r, communes[i], Math.round(teinte[i] * 100), communes[i] / (n + taille[i] - communes[i]) + teinte[i] * .1]).filter(x => x[0] !== ref && x[1] >= 10 && x[1] >= n * .08).sort((a, b) => b[3] - a[3]).slice(0, 8).map(x => x.slice(0, 3));
}
const couts = {};
for (const c of casiers) for (const ref in c.sets) { const [k, d] = cout(c.sets[ref]); c.plus[ref] = [Math.round(k * 100) / 100, Math.round(d * 100), proches(ref)]; }
for (const ref of enVente) { const k = casiers[casier(ref)].plus[ref]?.[0]; if (k) couts[ref] = k; }

mkdirSync(new URL('pieces/', donnees), { recursive: true });
casiers.forEach((c, i) => writeFileSync(new URL(`pieces/${i}.json`, donnees), JSON.stringify(c)));
writeFileSync(new URL('pieces/couleurs.json', donnees), JSON.stringify(couleurs));
writeFileSync(new URL('pieces/couts.json', donnees), JSON.stringify(couts));
console.log(faits, 'listes de pièces sur', voulus.size, 'sets LEGO');
if (faits < voulus.size * .7) process.exit(1); // fichier Rebrickable tronqué : on garde le site en ligne tel quel
