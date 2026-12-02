# HANDOFF — margaux-ch.com

À lire en premier par tout nouvel assistant / compte qui reprend le projet.
État au 25 nov. 2026. Détails techniques : `README.md` et `DESIGN.md`.

## Le projet
Site portfolio de Margaux Chalançon (wordmark : "margaux chalançon"), minimal, éditorial, piloté par l'image.
Contenu géré dans **Are.na** (compte `mx-ch`), synchronisé vers `data/content.json`.

## Où est le code
- Repo GitHub : https://github.com/margaux-ch/website
- Branche de travail : **`arena-integration`** (à jour avec origin, tout est poussé)
- `main` est **en retard** (3 commits : upload initial, CNAME, workflow). Tout le travail récent n'y est pas.
- Domaine : `www.margaux-ch.com` (fichier `CNAME`), hébergement GitHub Pages, aucun build côté serveur.
- Dossier local : `~/new website claude/website-repo`.
  `margaux-website-preview/` et `sync_arena.py` à la racine du dossier parent sont d'**anciennes versions** : ne pas les utiliser.

## Stack
- HTML + JS vanilla (`index.html`, `app.js`), routing par hash (`#/photos`, `#/project/<slug>/<n>`).
- Tailwind CSS 4 : tokens dans `src/input.css`, CSS compilé et commité dans `style.css`.
  Rebuild : `tailwindcss -i src/input.css -o style.css --minify` (installé via `brew install tailwindcss`).
- Aperçu local : `python3 -m http.server 8000` puis http://localhost:8000
- Sync Are.na : `scripts/sync_arena.py` (API v3, token `ARENA_TOKEN` en variable d'env / secret GitHub Actions).
- Workflow `.github/workflows/sync-arena.yml` : **manuel uniquement**, produit un artifact de preview, ne publie rien.

## Sections / navigation
photos · videos · projects · things i find pretty · memory triggers · about me · instagram

## Canaux Are.na (dans sync_arena.py)
| Clé | Slug |
|---|---|
| home | website-home-bcopro9yvre |
| photos | website-photography-tebfw1mo95i |
| projects | website-projects-ptf6x2dvqsc |
| pretty | belles-choses |
| memory | memory-triggers-sluo8qbvjka |
Les projets = sous-canaux connectés aux canaux photos / projects. Ordre des images : titre de bloc commençant par un numéro (`1`, `2 sea`, `3. harbour`).

## Design system (résumé, voir DESIGN.md)
- Arial, une seule graisse. Hiérarchie par taille, couleur, espacement uniquement.
- Couleurs via rôles : `paper` stone-50, `ink` neutral-900, `ink-2` neutral-700, `ink-3` neutral-500. Jamais de hex brut.
- Styles texte : `type-title`, `type-body`, `type-ui`, `type-meta`, `type-micro`.
- Espacements : échelle 4px de Tailwind, pas de demi-pas ni de valeurs arbitraires.
- États de page via `data-page="home|inner"` et `data-fit` sur `<body>`. Mobile first, `md:` = 768px.

## Fait
- Homepage : une grande image aléatoire par visite, lien "view project".
- Galeries projet en grille à hauteur de rang fixe, viewer (flèches, swipe, clavier, Esc).
- Viewers pretty / memory, menu mobile, footer sticky, layout viewport-fit.
- Sync Are.na : images redimensionnées, légendes depuis la description, crédits pour images d'autres utilisateurs, lazy loading.
- Refonte styling sur Tailwind 4 (dernier commit `bae9d3c`).

## Reste à faire / questions ouvertes
1. **Merger `arena-integration` dans `main`** (le site en ligne sert probablement encore l'ancienne version, à vérifier dans Settings → Pages).
2. `data/content.json` est **vide** dans le repo : décider comment publier le contenu (commit du JSON après validation, ou étape de publication dans le workflow).
3. Vérifier que le secret `ARENA_TOKEN` existe dans le repo GitHub.
4. Canal Are.na **vidéos** à créer (`videos` est vide en attendant).
5. URL **Instagram** à confirmer (le lien pointe vers instagram.com générique).
6. Texte **about me** manquant.
7. **Droits** des images tierces (surtout pretty / memory) à valider avant publication.
8. Hotlinking des URLs CDN Are.na depuis des canaux privés pas encore testé en production.
9. Limite : 100 premiers éléments par canal seulement.

## Règles
- Ne jamais committer de token ni d'export brut de canaux privés.
- Tout ce qui est publié sur GitHub Pages est public.
