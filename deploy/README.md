# Déploiement — serveur de production

Droplet DigitalOcean **Francfort** (`fra1`), Ubuntu 24.04. La base de données
reste chez Supabase (`eu-central-1`, Francfort aussi).

## Mettre une nouvelle version en ligne

1. `git push` sur `main` : GitHub Actions construit l'image
   `ghcr.io/oulaidoutaalite/omegamesure-v3:latest` (voir `.github/workflows/image.yml`).
2. Sur le serveur : `omx-deployer` (copie de `deploy/omx-deployer` dans
   `/usr/local/bin/`). Il tire l'image, relance le conteneur et **vide le cache
   nginx** — indispensable, les photos de `public/` gardent leur nom quand on
   les remplace.

⚠️ Ne jamais construire sur le serveur : 1 Go de RAM, `next build` en demande ~2.

## nginx

`nginx/omegamesure` → `/etc/nginx/sites-available/omegamesure`,
`nginx/snippets/*.conf` → `/etc/nginx/snippets/`. Puis `nginx -t && systemctl reload nginx`.

Les choix non évidents sont commentés dans le fichier lui-même : cache de pages
(le layout racine appelle `headers()`, ce qui rend l'ISR inopérant), limite de
débit réservée aux pages, en-tête HSTS répété dans chaque `location`.
