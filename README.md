# Site vitrine livrets & jeux pour enfants

Next.js 15 (App Router) · TypeScript · Tailwind 3. Données : Supabase (catalogue, livraison, tarifs, admin). Paiement : Stripe. Les demandes de contact partent encore par e-mail.

## Lancer
```bash
npm install
npm run dev
```

## À personnaliser (dans l'ordre)
1. `lib/site.ts` : nom, e-mail, prix de base, réseaux, URL.
2. `lib/catalog.ts` : produits et prix (valeurs indicatives). Photos : déposer dans `public/produits/` et renseigner `image`.
3. `app/a-propos/page.tsx` : votre vraie histoire.
4. `app/legal/[slug]/page.tsx` : mentions légales, CGV, etc. (obligatoires avant de vendre).
5. `lib/themes.ts` : univers proposés.

## Vérifier
```bash
npm run typecheck
node tests/smoke.js   # Playwright, voir l'en-tête du fichier
```

## Données à ajuster
- `lib/catalog.ts` : tableau `META` = âge conseillé et thèmes de chaque produit (valeurs de départ, à corriger).
- `lib/site.ts` : `MASCOT.name` = prénom de la mascotte-nuage.

## Constructeur de livret (`/atelier`)
Étapes : prénom, genre, option → couverture → fiches d'activités (réordonnables) → récapitulatif feuilletable → panier.
- Tout est géré depuis **/admin > Livrets** (voir plus bas) : couvertures, couvertures sur mesure, pages, images, prix, catégories, ordre. Les données sont dans Supabase (`booklet_covers`, `booklet_sheets`).
- `lib/booklet.ts` : types + valeurs de départ (`SEED_BOOKLET`), utilisées seulement si Supabase n'est pas branché ou injoignable.
- Sans image, un dessin de remplacement s'affiche (portrait 3:4 conseillé pour les images).

## Parcours de commande
1. `/panier` : consultation, quantités, suppression, « Commander » (pas de CGV).
2. `/commande` (étapes internes) : **Identification** (connexion / création de compte non branchées, bouton « Passer (test) » et « Continuer en invité » ; à brancher sur Supabase plus tard) → **Coordonnées + point relais Mondial Relay** (carte, frais de port ajoutés au total) → **Récapitulatif** (CGV à cocher, bouton « Valider et passer au paiement »).
3. **Stripe Checkout** : montant verrouillé (articles + livraison), adresse = point relais enregistré dans `metadata` et sur le paiement.
- Carte Mondial Relay : `NEXT_PUBLIC_MR_BRAND` (code enseigne ; `BDTEST` = test).
- Code : `components/Checkout.tsx` (orchestrateur), `components/checkout/*` (étapes), `components/CartPage.tsx`, `app/api/checkout/route.ts`.

## Comptes clients
- Supabase Auth (e-mail + mot de passe) : bouton « personnage » dans l'en-tête, à côté du panier → `/compte` (connexion, création, mot de passe oublié, modifier prénom/nom/téléphone, changer le mot de passe, déconnexion). Le point vert indique une personne connectée.
- À l'étape Identification de la commande : connexion, création ou « Continuer en invité ». Connecté·e = coordonnées préremplies.
- **Réglages Supabase à faire** (Authentication) : *URL Configuration* → ajouter `https://VOTRE-SITE/auth/callback` (et `http://localhost:3000/auth/callback`) dans les Redirect URLs, et régler *Site URL*. *Providers > Email* : « Confirm email » activé ou non (les deux cas sont gérés). Les e-mails d'envoi gratuits de Supabase sont très limités : prévoir un SMTP pour la production.
- **Connexion Google** : bouton officiel Google intégré (`components/GoogleButton.tsx`, variable `NEXT_PUBLIC_GOOGLE_CLIENT_ID`) : la fenêtre affiche le nom du site, pas supabase.co ; jeton échangé via `signInWithIdToken`. Sans la variable, repli sur la redirection (`app/auth/google/route.ts` puis `app/auth/callback`). ID client + secret dans Supabase > Authentication > Sign In / Providers > Google ; dans Google Cloud, l'URI de redirection autorisée est celle affichée par Supabase (`https://<projet>.supabase.co/auth/v1/callback`).
- Un compte client ne donne aucun accès à `/admin` (il faut être dans `admin_users`).
- Les commandes ne sont pas encore reliées au compte (les tables `orders` ne sont pas écrites : webhook Stripe à faire).

## Commande
Simulée : `SITE.orderSimulation = true` dans `lib/site.ts` (aucun paiement ni e-mail, bandeau « démonstration » affiché). Passer à `false` une fois Stripe branché.


## Pompon, la mascotte-nuage

Son prénom se change dans `lib/site.ts` (`MASCOT.name`).

- Elle est purement décorative sur le site (accueil, pied de page, panier, 404, confirmation) : elle ne parle pas.
- Elle ne s'exprime que dans le constructeur de livret (`/atelier`), via les phrases de `components/BookletBuilder.tsx` (variables `say` et `mood` selon l'étape).

## Paiement Stripe (mode test)
1. Copier `.env.example` en `.env.local` et renseigner `STRIPE_SECRET_KEY` (clé `sk_test_…` du Dashboard Stripe en mode test). Mettre `NEXT_PUBLIC_ORDER_SIMULATION=false`.
2. `npm run dev`, ajouter un produit au panier, « Passer la commande » : redirection vers la page Stripe. Carte de test : `4242 4242 4242 4242`, date future, 3 chiffres.
3. Sur Vercel : mêmes variables dans Settings > Environment Variables, puis redéployer.
- Les prix sont recalculés côté serveur (`lib/pricing.ts`) à partir du catalogue : le navigateur n'envoie que les choix du client.
- Livraison : forfait `SITE.shippingFee` (5 €), offerte dès `SITE.freeShippingFrom`. Envoyée à Stripe comme tarif de livraison de la session.
- Les paiements, adresses et téléphones apparaissent dans le Dashboard Stripe (Paiements). Rien n'est encore envoyé par e-mail ni enregistré ailleurs.
- Pour revenir à la commande simulée : retirer la variable `NEXT_PUBLIC_ORDER_SIMULATION` (ou la mettre à `true`).

## Fluidité sur mobile
- Le trait « dessiné à la main » (filtre SVG `#wobble`) et le grain de papier ne s'appliquent que sur ordinateur (voir `app/globals.css`). Sur mobile, ils faisaient ramer le défilement.
- Les animations en boucle (nuages, étoiles, mascotte) sont en CSS : elles tournent sur le processeur graphique, sans JavaScript.
- `components/Reveal.tsx` : un seul observateur partagé + transitions CSS (opacity/transform).
- En-tête collé en haut sur mobile (menu + panier toujours accessibles), menu qui se referme tout seul au changement de page.
- Boutique : filtres repliables sur mobile, plus d'animation de réagencement à chaque filtre.
- Configurateur : barre du bas avec « Mon livret » + « Suivant », poignée de réordonnancement (le tiroir défile normalement au doigt).
- `tests/smoke.js` déplie les filtres sur mobile avant de cliquer dessus.

## Administration (`/admin`)
- Connexion par **Supabase Auth** (e-mail + mot de passe). Le compte doit aussi figurer dans la table `admin_users` (voir `supabase/schema.sql`, bloc 11). Un compte Supabase qui n'est pas dans cette table ne peut pas entrer.
- Permet d'ajouter, modifier, masquer et supprimer des articles : nom, descriptions, prix (et ancien prix barré), photos (envoi depuis le téléphone/ordinateur, plusieurs, réordonnables), collection, sous-catégorie, âges, thèmes, mise en avant, prénom personnalisable, option « prêt à l'emploi ».
- Données : tables Supabase (`products`, etc.). Photos : bucket Storage public `product-images`. Tout le détail et l'état du branchement : `SUPABASE_STATUS.md`.
- Sans variables Supabase (dev local sans `.env.local`) : le site s'affiche avec le catalogue de `lib/catalog.ts`, l'admin reste fermé.
- Les photos sont réduites dans le navigateur avant envoi (Vercel refuse les requêtes de plus de 4,5 Mo) ; l'envoi se fait par lots de 4 Mo maximum.

### Livraison (onglet « Livraison » de `/admin`)
- Plusieurs transporteurs, chacun avec ses tranches « jusqu'à X kg = Y € », un délai, un seuil de livraison offerte et un interrupteur « proposé aux clients ». Un testeur reproduit le calcul du paiement.
- **Poids de l'emballage** (g) : un réglage global, ajouté une fois au poids de chaque commande.
- **Poids des articles** (g) : champ « Poids » dans le formulaire d'un article. Non renseigné = 0 g.
- Au paiement, `lib/quote.ts` (serveur) calcule : poids = Σ(poids × quantité) + emballage, puis propose les transporteurs dont une tranche couvre ce poids ; le client en choisit un (`/api/shipping/quote`, puis `/api/checkout`). Rien n'est repris du navigateur.
- Aucun transporteur actif : retour à l'ancien forfait `SITE.shippingFee` / `freeShippingFrom`. Poids hors de toutes les tranches : le client est invité à nous contacter.
- Enregistré dans les tables `shipping_carriers`, `shipping_tiers` et `shop_settings` (fonction SQL `save_shipping`, une seule transaction).
- Les textes « livraison offerte dès X € » (bandeau, pied de page, accueil, page article, barre du panier) lisent l'admin : X = le plus bas seuil des transporteurs actifs ; aucun seuil = rien n'est affiché ; aucun transporteur actif = ancien réglage `SITE.freeShippingFrom`. Calcul : `freeShippingThreshold()` dans `lib/shipping.ts`.

### Livrets (onglet « Livrets » de `/admin`)
Tout ce que le client voit dans l'atelier `/atelier` se gère ici, sans toucher au code.
- **Couvertures** : ajouter, modifier, masquer, supprimer, réordonner. Nom, prix, genre, image (envoi depuis l'ordinateur ou le téléphone), position du prénom (« Livret de … » en haut / au milieu / en bas / aucun), dessin de remplacement.
- **Sur mesure** : les couvertures « à créer pour le client ». Nom, description, prix, image facultative, et une case « demander un thème au client » (champ « Quel thème ? » dans l'atelier). On peut en créer autant qu'on veut.
- **Pages** : ajouter, modifier, masquer, supprimer, réordonner. Nom, prix, **catégorie libre** (écrire un nouveau nom la crée ; les catégories deviennent les filtres de l'atelier), genre, image, option « afficher le prénom de l'enfant » avec sa position sur l'image.
- L'ordre de chaque liste (flèches ↑ ↓) est l'ordre d'affichage dans l'atelier. Dans la liste des pages filtrée par catégorie, une page passe devant / derrière sa voisine visible.
- **Masquer** retire du site sans rien perdre. **Supprimer** est définitif. Un livret déjà dans le panier d'un client qui contient un élément masqué ou supprimé est refusé au paiement (le client doit le recomposer).
- Les noms doivent être uniques dans leur liste (le panier retrouve les éléments par leur nom), et un nom de page ne peut pas contenir de virgule.
- Les images sont envoyées dans le bucket Storage `product-images` (même envoi que les articles). Seules les images envoyées depuis l'admin (ou un fichier de `public/`) sont acceptées : un lien vers un autre site ferait planter l'affichage.
- Enregistré dans `booklet_covers` et `booklet_sheets` ; le prix de chaque élément est stocké avec lui (l'ancienne table `price_overrides` est vidée par `schema.sql` après report des prix).
- Les pages publiques sont mises en cache 60 s ; chaque enregistrement vide le cache (tag `catalog`).

### Réglages (onglet « Réglages » de `/admin`, ex-« Tarifs »)
- Supplément « prêt à l'emploi », emballage cadeau, et **dernière page du livret** (texte et couleur de fond, visibles dans le livret feuilletable à l'étape « Récap »).
- Enregistré dans `shop_settings`. Le site, le configurateur, le panier et le paiement (recalcul serveur dans `lib/pricing.ts`) les lisent.
- La commande réaffiche les prix actuels recalculés par le serveur, même si le panier a été rempli avant un changement de prix.
- Les prix des couvertures et des pages ne sont plus ici : ils se règlent dans l'onglet **Livrets**.

## Supabase
1. Exécuter `supabase/schema.sql` dans Supabase > SQL Editor (rejouable sans risque : il met aussi à jour une base créée avec une version précédente, et ne remet pas en place les couvertures / pages par défaut que vous avez supprimées).
2. Créer l'utilisateur admin puis l'ajouter à `admin_users` (bloc 11 du fichier SQL).
3. Variables d'environnement (`.env.example`) : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (secrète : jamais de préfixe `NEXT_PUBLIC_`).
4. Pages publiques : lecture en cache 60 s ; chaque enregistrement dans /admin vide le cache (tag `catalog`).
5. L'état du branchement table par table est dans `SUPABASE_STATUS.md` : à mettre à jour à chaque changement.


## Encaissements Stripe dans l'admin
- Onglet **Encaissements** : solde disponible / en attente, prochain virement, historique des virements vers la banque, et tous les mouvements (paiements, remboursements, frais) avec export Excel.
- Le **tableau de bord** affiche en plus : net après frais Stripe, frais Stripe, total à recevoir, prochain virement.
- Les frais Stripe ne sont pas restitués en cas de remboursement : le « net » en tient compte (lecture directe des transactions Stripe, pas un calcul approximatif).
- Lecture seule, via `STRIPE_SECRET_KEY` (déjà configurée). Avec une clé restreinte, donner la lecture « Solde », « Virements » et « Transactions ». Aucune migration SQL nécessaire.

## Espace client, demandes et e-mails
**À faire une seule fois** : coller `supabase/migration-espace-client.sql` dans Supabase > SQL Editor (rejouable, ne touche à aucune donnée existante).

- **Mon compte** (onglets) : Mes commandes (suivi, colis, reçu imprimable, « Commander à nouveau », annulation tant que la commande n'est pas en préparation, avec remboursement automatique), Mes demandes (suivi + messages), Adresses, Cartes, Mes informations.
- **Demandes** : remboursement, rétractation (14 j après réception, hors articles personnalisés), garantie légale (2 ans après livraison), problème de livraison, service client. Le formulaire de contact en fait partie. Admin : onglet **Demandes** (statut, réponse par e-mail, note interne, accès direct à la commande pour rembourser).
- **Cartes** : enregistrées chez Stripe (jamais de numéro de carte chez nous). Au paiement, un client connecté (e-mail confirmé, même adresse) retrouve ses cartes et peut en enregistrer une.
- **E-mails** (admin) : pour chaque type de demande, l'adresse qui la reçoit, le message de confirmation envoyé au client (modifiable, variables {prenom} {numero} {commande}…) et un bouton « Envoyer un test ». Les e-mails de commande (expédiée…) s'ajouteront dans cet onglet plus tard.
- Variables SMTP (inchangées) : `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_REPLY_TO`, `SMTP_TO` (adresse par défaut des demandes).
