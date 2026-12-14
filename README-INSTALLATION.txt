FITFORM — INSTALLATION NETLIFY
================================

CONTENU
- index.html : page du site + balise meta Google Search Console
- style.css / app.js : design et interface interactive
- netlify/functions/generate-look.js : analyse la photo et compose une tenue avec IA
- netlify.toml / package.json : configuration Netlify et dépendances
- robots.txt / sitemap.xml : référencement

1. METTRE LE SITE EN LIGNE
- Décompresse FITFORM-NETLIFY.zip.
- Dans Netlify, choisis "Add new site" puis "Deploy manually".
- Glisse le CONTENU du dossier décompressé dans la zone de déploiement.
- Pour que l'IA fonctionne, relie le site à un dépôt Git (GitHub par exemple) afin que Netlify puisse installer les dépendances et construire les fonctions. La méthode la plus simple : pousse tous ces fichiers dans un dépôt, puis importe ce dépôt dans Netlify.
- Build command : npm install
- Publish directory : .
- Functions directory : netlify/functions (déjà défini dans netlify.toml).

2. ACTIVER LA GÉNÉRATION IA (OBLIGATOIRE)
- Crée une clé API OpenAI depuis la plateforme développeur OpenAI.
- Dans Netlify : Site configuration > Environment variables.
- Ajoute OPENAI_API_KEY avec ta clé comme valeur.
- Ne mets JAMAIS cette clé dans app.js, index.html ou un fichier public.
- Redéploie le site après avoir ajouté la variable.
- La fonction utilise le modèle gpt-4o-mini avec analyse d'image. L'usage de l'API peut être payant et nécessite un compte API avec facturation configurée. Le site ne fonctionne pas en génération IA sans cette variable.

3. GOOGLE SEARCH CONSOLE
- Ouvre Google Search Console et ajoute la propriété correspondant à ton URL Netlify.
- Choisis la méthode "Balise HTML".
- Copie le jeton fourni par Google.
- Dans index.html, remplace REMPLACE_PAR_TON_CODE_GOOGLE_SEARCH_CONSOLE dans :
  <meta name="google-site-verification" content="...">
- Remplace TON-SITE.netlify.app par ton vrai sous-domaine Netlify dans la balise canonical, robots.txt et sitemap.xml.
- Redéploie, puis clique sur "Valider" dans Search Console.
- Dans Search Console, soumets ensuite : https://TON-SITE.netlify.app/sitemap.xml
- L'indexation Google n'est pas instantanée et n'est jamais garantie.

4. COMMENT FONCTIONNE LE GÉNÉRATEUR
- Choisis un univers : Stockholm, It boy, Vintage, Casual, Old money ou Streetwear.
- Ajoute une photo d'un vêtement (8 Mo max).
- Choisis ton budget et ta coupe.
- L'IA identifie la pièce et propose pantalon, chaussures, accessoires et éventuellement une couche supplémentaire.
- Les liens ouvrent une recherche Google Shopping basée sur la proposition : ils permettent de retrouver des articles similaires, mais ne garantissent pas une référence précise, un prix ou un stock.
- La photo est transmise à l'API d'IA pour analyse. Évite les visages et les informations personnelles.

5. PERSONNALISATION
- Le nom FITFORM, les textes, couleurs et styles sont modifiables dans index.html et style.css.
- Ajoute une vraie page Politique de confidentialité et des mentions légales avant une exploitation publique.
- Si le site est utilisé commercialement, vérifie les règles de protection des données, les conditions d'utilisation des services et les obligations légales applicables.

IMPORTANT
La fonction IA est un vrai point de départ prêt pour Netlify Functions, mais elle nécessite une clé API secrète et un déploiement avec installation des dépendances. Un simple glisser-déposer statique ne suffit pas à faire fonctionner l'IA.
