// Écrit donnees/pieces/<0-511>.json : la liste des pièces de chaque set LEGO, figurines comprises, d'après Rebrickable.
// Usage : node outils/pieces.mjs <dossier des CSV Rebrickable>. Ces fichiers (environ 60 Mo) sont refaits à chaque publication, jamais enregistrés dans Git.
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { casier } from '../recherche.mjs';

const IMG = 'https://cdn.rebrickable.com/media/parts/';
const champs = l => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m => m[1].startsWith('"') ? m[1].slice(1, -1).replaceAll('""', '"') : m[1]);
async function* csv(f) { let n = 0; for await (const l of createInterface({ input: createReadStream(`${process.argv[2]}/${f}.csv`), crlfDelay: Infinity })) if (n++ && l) yield champs(l); }

const donnees = new URL('../donnees/', import.meta.url), json = f => JSON.parse(readFileSync(new URL(f, donnees), 'utf8'));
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

const casiers = Array.from({ length: 512 }, () => ({ noms: {}, sets: {} })); let faits = 0;
for (const ref of voulus) {
  const [id] = inv.get(ref) ?? [], somme = new Map(); if (!id) continue;
  const ajouter = (l, fois) => { for (const [part, coul, qte, img] of l ?? []) { const k = `${part}|${coul}`, x = somme.get(k); if (x) x[3] += qte * fois; else somme.set(k, [+(element.get(k) ?? 0), part, +coul, qte * fois, img?.replace(IMG, '') ?? '']); } };
  ajouter(lots.get(id), 1); for (const [fig, n] of figs.get(id) ?? []) ajouter(lots.get(inv.get(fig)?.[0]), n);
  if (!somme.size) continue;
  const c = casiers[casier(ref)]; c.sets[ref] = [...somme.values()].sort((a, b) => b[3] - a[3]).map(x => x[4] === `elements/${x[0]}.jpg` ? x.slice(0, 4) : x); faits++;
  for (const [, part] of c.sets[ref]) c.noms[part] = noms.get(part) ?? part;
}
mkdirSync(new URL('pieces/', donnees), { recursive: true });
casiers.forEach((c, i) => writeFileSync(new URL(`pieces/${i}.json`, donnees), JSON.stringify(c)));
writeFileSync(new URL('pieces/couleurs.json', donnees), JSON.stringify(couleurs));
console.log(faits, 'listes de pièces sur', voulus.size, 'sets LEGO');
if (faits < voulus.size * .7) process.exit(1); // fichier Rebrickable tronqué : on garde le site en ligne tel quel
