// Relève les prix publics des boutiques. Usage : node outils/collecter.mjs [lego|bluebrixx|steingemachtes|alternate|freakware|notices|pab]
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dossier = fileURLToPath(new URL('./brut/', import.meta.url));
mkdirSync(dossier, { recursive: true });
const pause = ms => new Promise(r => setTimeout(r, ms));

export async function page(url) {
  await pause(900); // une requête à la fois, pour ménager les boutiques
  for (let essai = 0; essai < 3; essai++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(40000) });
      if (r.status === 404) return '';
      if (r.status === 429 || r.status === 403) throw Object.assign(new Error(`${r.status} ${url}`), { refus: true });
      if (r.ok) return new TextDecoder(/8859-1/i.test(r.headers.get('content-type')) || url.includes('freakware') ? 'latin1' : 'utf8').decode(await r.arrayBuffer());
    } catch (e) { if (e.refus) throw e; }
    await pause(4000);
  }
  console.error('ignorée', url);
  return '';
}
const texte = s => s.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const meta = (h, p) => h.match(new RegExp(`itemprop="${p}"\\s+content="([^"]*)"`))?.[1];

async function lego() {
  const sets = new Map();
  for (let n = 1; n < 80; n++) {
    const h = await page(`https://www.lego.com/fr-fr/categories/all-sets?page=${n}`);
    const json = h.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)?.[1];
    if (!json) break;
    const objets = {};
    (function lire(o) { // les fiches sont rangées à plat dans le cache Apollo
      if (!o || typeof o !== 'object') return;
      for (const [k, v] of Object.entries(o)) { if (/^(SingleVariantProduct|ProductVariant):/.test(k)) objets[k] = v; lire(v); }
    })(JSON.parse(json));
    const avant = sets.size;
    for (const p of Object.values(objets)) {
      if (p.__typename !== 'SingleVariantProduct') continue;
      const v = objets[p.variant?.__ref] ?? {}, a = v.attributes ?? {};
      sets.set(p.productCode, { num: p.productCode, nom: p.name, theme: p.brandCategory?.name, url: 'https://www.lego.com' + p.pdpPath, img: p.primaryImage,
        prix: v.price && v.price.centAmount / 100, normal: v.listPrice && v.listPrice.centAmount / 100, pieces: a.pieceCount, age: a.ageRange, note: a.rating, dispo: a.availabilityStatus, nouveau: a.isNew });
    }
    if (sets.size === avant) break;
  }
  return [...sets.values()];
}

async function bluebrixx() {
  const urls = new Map();
  for (const m of ['cobi', 'lumibricks', 'modbrix', 'mould-king', 'pantasy', 'reobrix', 'revell', 'bryx', 'bluebrixx-play', 'bluebrixx-pro', 'bluebrixx-special']) {
    for (let n = 1; n < 60; n++) {
      const blocs = (await page(`https://www.bluebrixx.com/fr/marques/${m}/?p=${n}`)).split('data-product-information="').slice(1);
      const avant = urls.size;
      for (const b of blocs) {
        const url = b.match(/href="(https:\/\/www\.bluebrixx\.com\/fr\/prod\/[^"]+)"/)?.[1];
        const prix = b.match(/class="product-price[^"]*">\s*([\d.\s]+,\d\d)/)?.[1];
        if (!url || urls.has(url)) continue;
        urls.set(url, { url, marque: m, nom: JSON.parse(texte(b.slice(0, b.indexOf('"')))).name, prix: prix && +prix.replace(/[.\s]/g, '').replace(',', '.'),
          pieces: +(b.match(/pieces-txt">\s*([\d.]+)/)?.[1].replace('.', '') ?? 0) || null, img: b.match(/srcset="[^"]*?(https:\S+_460x460\S+)/)?.[1] ?? b.match(/<img src="([^"]+)"/)?.[1] });
      }
      if (urls.size === avant) break;
    }
    console.log(m, urls.size);
  }
  // Le numéro du fabricant et le code-barres n'existent que sur la fiche ; ils servent à rapprocher les offres.
  for (const s of urls.values()) {
    if (/^(bluebrixx|modbrix|bryx)/.test(s.marque)) continue;
    const h = await page(s.url);
    s.ean = meta(h, 'gtin13'); s.ref = meta(h, 'mpn'); s.stock = /schema\.org\/InStock/.test(h);
    s.prix ??= +meta(h, 'price') || undefined;
  }
  return [...urls.values()];
}

async function steingemachtes() {
  const sets = new Map();
  for (const m of ['CaDA_1', 'Cobi_2', 'DK_1', 'Decool_2', 'Dubie_2', 'Feelo_2', 'Funwhole_1', 'Gudi_2', 'Inbrixx_1', 'LOZ_2', 'MEGA_1', 'Mould-King_2', 'Panlos_1', 'Pantasy_1', 'Reobrix_2', 'Revell_1', 'Wange_2']) {
    for (let n = 1; n < 40; n++) {
      const blocs = (await page(`https://steingemachtes.de/${m}${n > 1 ? '_s' + n : ''}`)).split(/class="col product-wrapper/).slice(1);
      const avant = sets.size;
      for (const b of blocs) {
        const url = b.match(/<a href="(https:\/\/steingemachtes\.de\/[^"]+)"/)?.[1];
        if (!url || sets.has(url)) continue;
        sets.set(url, { url, marque: m.replace(/_\d$/, ''), nom: texte(b.match(/ alt="([^"]*)"/)?.[1] ?? ''), prix: +meta(b, 'price') || undefined,
          stock: /ribbon-8|Auf Lager/.test(b), img: b.match(/(https:\/\/\S+\/md\/\S+) 620w/)?.[1] ?? b.match(/<img src="([^"]+)"/)?.[1] });
      }
      if (sets.size === avant) break;
    }
    console.log(m, sets.size);
  }
  return [...sets.values()];
}

async function alternate() {
  const sets = new Map();
  for (const [m, chemin] of [['LEGO', 'Blocs-de-serrage/Jouets/LEGO'], ['COBI', 'Jouets/Blocs-de-serrage/COBI'], ['Lumibricks', 'Jouets/Blocs-de-serrage/Lumibricks'], ['Sluban', 'Jouets/Blocs-de-serrage/SLUBAN']]) {
    for (let n = 1; n < 60; n++) {
      const blocs = (await page(`https://www.alternate.fr/${chemin}?page=${n}`)).split(/<a href="(?=[^"]*\/html\/product\/)/).slice(1);
      const avant = sets.size;
      for (const b of blocs) {
        const url = 'https://www.alternate.fr' + encodeURI(texte(b.slice(0, b.indexOf('"'))));
        const prix = b.match(/class="price[^"]*">\s*(?:€\s*)?([\d.\s]+(?:,\d\d)?)/)?.[1];
        if (sets.has(url) || !b.includes('productBox')) continue;
        const avis = b.match(/aria-description="([\d.,]+)[^"]*?(\d+)\s+[ée]valuations?"/);
        sets.set(url, { url, marque: m, nom: texte(b.match(/class="product-name[^>]*>(.*?)<\/div>/s)?.[1] ?? ''), ref: texte(b.match(/product-name-sub">([^<]*)/)?.[1] ?? ''),
          prix: prix && +prix.replace(/[.\s]/g, '').replace(',', '.'), pieces: +(b.match(/Pi[èe]ces:\s*([\d\s.]+)/)?.[1].replace(/[\s.]/g, '') ?? 0) || null,
          img: 'https://www.alternate.fr' + b.match(/<img src="(\/p\/[^"]+)"/)?.[1], stock: />\s*En stock/.test(b), note: avis && +avis[1].replace(',', '.'), avis: avis && +avis[2] });
      }
      if (sets.size === avant) break;
    }
    console.log('alternate', m, sets.size);
  }
  for (const s of sets.values()) { // beaucoup de listes omettent le numéro du set, la fiche le donne toujours
    if (/^\d{4,7}$/.test(s.ref)) continue;
    const h = await page(s.url);
    s.ref = h.match(/"mpn":\s*"([^"]*)"/)?.[1] ?? ''; s.ean = h.match(/"gtin\d*":\s*"(\d+)"/)?.[1];
  }
  return [...sets.values()];
}

async function freakware() {
  const h = await page('https://www.freakware.de/klemmbausteine-w19950');
  const champ = (b, p) => texte(b.match(new RegExp(`itemprop="${p}"[^>]*>([^<]*)`))?.[1] ?? '');
  return h.split('itemtype="https://schema.org/Product"').slice(1).map(b => ({ url: b.match(/href="([^"?]+)/)?.[1], marque: champ(b, 'brand'), nom: champ(b, 'name'), prix: +champ(b, 'price') || undefined,
    ref: champ(b, 'sku'), ean: champ(b, 'gtin13'), stock: champ(b, 'availability') === 'InStock', pieces: +(b.match(/\((\d+) Teile\)/)?.[1] ?? 0) || null, img: b.match(/<img[^>]*src="([^"]*(?:artikel|\/p\/|bilder|images)[^"]*)"/)?.[1] }));
}

// Notices LEGO : 400 nouveaux sets par passage, le reste aux passages suivants. Rien n'est relu deux fois.
async function notices() {
  const f = `${dossier}notices.json`, connus = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).pdf : {};
  const reste = JSON.parse(readFileSync(`${dossier}lego.json`, 'utf8')).sets.filter(s => s.pieces && !connus[s.num]).slice(0, 400);
  for (const { num } of reste) {
    const h = await page(`https://www.lego.com/fr-fr/service/building-instructions/${num}`);
    const ids = [...new Set([...h.matchAll(/\/pdf\/([^/"]+\/\d+)\.pdf/g)].map(m => m[1]))];
    if (ids.length) connus[num] = ids; // sans notice aujourd'hui (set à paraître) : on retentera
  }
  writeFileSync(f, JSON.stringify({ pdf: connus }).replace(/\],/g, '],\n'));
  console.log('notices', Object.keys(connus).length);
}

// Prix à l'unité de chaque pièce vendue par LEGO Pick a Brick : sert à estimer le coût d'un set en pièces.
async function pab() {
  const f = `${dossier}pab.json`, avant = existsSync(f) ? Object.keys(JSON.parse(readFileSync(f, 'utf8')).prix).length : 0, prix = {};
  for (let n = 1, vus = -1; n < 40 && Object.keys(prix).length > vus; n++) {
    vus = Object.keys(prix).length;
    const json = (await page(`https://www.lego.com/fr-fr/pick-and-build/pick-a-brick?perPage=400&page=${n}`)).match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)?.[1];
    if (!json) break;
    (function lire(o) { if (!o || typeof o !== 'object') return; if (/^(Sibling|SearchResultElement)$/.test(o.__typename) && o.price?.formattedValue) prix[o.id] = o.price.formattedValue; Object.values(o).forEach(lire); })(JSON.parse(json));
  }
  const n = Object.keys(prix).length;
  if (!n || n < avant * .5) return console.error('pab', `conservé : ${n} prix lus contre ${avant}`);
  writeFileSync(f, JSON.stringify({ date: new Date().toISOString().slice(0, 10), prix }).replace(/,"/g, ',\n"'));
  console.log('pab', n, 'prix de pièces');
}

const sources = { freakware, lego, bluebrixx, steingemachtes, alternate };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const choix = ['notices', 'pab'].includes(process.argv[2]) ? [] : process.argv[2] ? [process.argv[2]] : Object.keys(sources);
  // Une boutique en panne ou qui refuse garde son dernier relevé : elle ne doit ni bloquer les autres ni vider le site.
  await Promise.all(choix.map(async s => {
    const f = `${dossier}${s}.json`, avant = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).sets.length : 0;
    let r; try { r = await sources[s](); } catch (e) { return console.error(s, 'conservé :', e.message); }
    if (r.filter(x => x.prix).length < avant * 0.5 || !r.length) return console.error(s, `conservé : ${r.length} fiches lues contre ${avant}`);
    writeFileSync(`${dossier}${s}.json`, JSON.stringify({ date: new Date().toISOString().slice(0, 10), sets: r }, null, 1));
    console.log(s, r.length, 'fiches,', r.filter(x => x.prix).length, 'prix');
  }));
  if (!process.argv[2] || process.argv[2] === 'notices') await notices();
  if (!process.argv[2] || process.argv[2] === 'pab') await pab().catch(e => console.error('pab conservé :', e.message));
}
