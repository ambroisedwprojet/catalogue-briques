# Brickers

Catalogue et comparateur de prix de sets de briques, LEGO et marques alternatives, en français. Site statique, sans dépendance à installer.

- `index.html`, `style.css`, `app.js` : le site. `recherche.mjs` : recherche, filtres, difficulté et assistant.
- `outils/collecter.mjs` : relève les prix sur les pages publiques des boutiques, une requête à la fois. Une boutique qui refuse garde son dernier relevé.
- `outils/assembler.mjs` : rapproche les offres par code-barres ou numéro de set et écrit `donnees/`.
- `outils/pieces.mjs` : écrit la liste des pièces de chaque set LEGO dans `donnees/pieces/` (refait à chaque publication, absent de Git). À lancer une fois pour travailler en local.
- `outils/brut/pab.json` : prix à l'unité des pièces LEGO Pick a Brick, pour estimer le coût d'un set en pièces. Le même script `pieces.mjs` cherche aussi les sets en vente qui partagent le plus de pièces.
- `?compare=10316,cobi-2803` : ouvre la comparaison de 2 à 4 sets.
- `.github/workflows/site.yml` : relève tout chaque nuit, puis publie sur GitHub Pages.

Essayer : `python -m http.server 4173`, puis http://localhost:4173. Tester : `node --test`.

Données historiques : [Rebrickable](https://rebrickable.com/downloads/). LEGO® est une marque du Groupe LEGO, qui ne sponsorise ni n'approuve ce projet.
