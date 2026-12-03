# Suivi Supabase — où on en est

_Dernière mise à jour : 1er décembre 2026_
Fichier SQL de référence : `supabase/schema.sql` (rejouable, ne casse rien s'il est relancé).
**Règle : chaque fois qu'on ajoute une table, une colonne, une fonction ou une policy, on l'ajoute dans `schema.sql` ET on met ce fichier à jour.**

## Étape actuelle : code branché (produits, livraison, tarifs, upload, login admin). Reste : Stripe→commandes, contact, configurateur.

| Élément | Base (SQL) | Code connecté | Où dans le code |
|---|---|---|---|
| `products` (articles) | ✅ | ✅ | `lib/store.ts` : `getItems`, `getPublicItems`, `upsertItem`, `deleteItem` ; `app/api/admin/products` |
| `shipping_carriers` + `shipping_tiers` | ✅ | ✅ | `lib/store.ts` : `getShipping`, `saveShipping` (fonction SQL `save_shipping`) |
| `shop_settings` (prêt à l'emploi, cadeau, poids emballage, dernière page du livret) | ✅ | ✅ | `lib/store.ts` : `getSettings`, `saveShipping` (emballage), `saveSettings` (upsert) |
| `price_overrides` (ancien système de prix) | ✅ | ➖ abandonnée : prix déplacés dans `booklet_*`, table vidée par `schema.sql` | — |
| `admin_users` + `is_admin()` | ✅ | ✅ | `lib/admin-auth.ts`, `lib/supabase-auth.ts`, `middleware.ts`, `app/api/admin/login` et `logout` |
| Storage `product-images` (public) | ✅ | ✅ | `app/api/admin/upload/route.ts` (l'ancienne route `/api/img` est supprimée) |
| `booklet_covers`, `booklet_sheets` (couvertures, sur mesure, pages) | ✅ + seed (une seule fois, si table vide) | ✅ | `lib/store.ts` : `getBooklet`, `getPublicBooklet`, `saveBookletEntry`, `deleteBookletEntry`, `reorderBooklet` ; `app/api/admin/booklet` ; `components/admin/BookletAdmin.tsx` |
| Comptes clients (Supabase Auth, prénom/nom/tél dans `user_metadata`, aucune table à ajouter) | ✅ | ✅ | `app/api/account/route.ts`, `app/auth/callback/route.ts`, `components/AuthProvider.tsx`, `AuthForm.tsx`, `AccountPage.tsx`, `app/compte` |
| `orders`, `order_items` | ✅ (+ bloc 6b : dates d'étapes, note interne, lien de suivi, source) | ✅ | `lib/orders.ts` ; `app/api/checkout` (commande « pending » avant paiement) ; `app/api/stripe/webhook` (→ « paid ») ; `app/api/order-simulation` (mode démo) ; `app/api/admin/orders` ; `components/admin/OrdersAdmin.tsx` |
| `customer_addresses` (bloc 6c) + `orders.user_id` | ✅ | ✅ | `lib/addresses.ts` ; `app/api/account/addresses` ; `components/AddressBook.tsx` (Mon compte) ; `components/useAddresses.ts` ; `components/checkout/Delivery.tsx` ; mémorisation auto dans `app/api/stripe/webhook` et `app/api/order-simulation` |
| `contact_messages` | ✅ | ✅ | `app/api/contact` (enregistre + envoie l'e-mail via `lib/mail.ts`), `components/ContactForm.tsx` |
| Storage `customer-photos` (privé) | ✅ | ❌ | à faire : envoi de la photo après commande |
| Realtime | — | ❌ volontairement non utilisé | optionnel : `alter publication supabase_realtime add table public.orders;` |

## Clients Supabase (`lib/supabase.ts`)
- `publicClient()` : clé anon, soumis à la RLS (lectures du site, mises en cache 60 s, tag `catalog`).
- `adminClient()` : clé service role, contourne la RLS. Utilisé seulement dans les routes admin après `isAdmin()`.
- Sans variables d'environnement : le site affiche le catalogue de départ (`lib/catalog.ts`), l'admin est fermé.

## RLS
- Activée sur toutes les tables.
- Lecture publique : produits publiés, transporteurs/tranches, réglages, prix, couvertures/fiches publiées.
- Écriture : admins uniquement (`is_admin()`). Les fonctions `save_shipping` / `save_settings` ne sont exécutables que par la service role.
- Commandes, lignes de commande, messages : lecture admin uniquement ; écritures par le serveur (service role).

## Variables d'environnement (Vercel + `.env.local`)
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (secrète), `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_ORDER_SIMULATION`, `NEXT_PUBLIC_STRIPE_TEST`.
À venir avec le webhook : `STRIPE_WEBHOOK_SECRET`.
Supprimée : `ADMIN_SECRET` (ancien login en dur admin/admin, retiré).

## À faire (dans l'ordre)
1. [ ] Exécuter `supabase/schema.sql` dans Supabase > SQL Editor.
2. [ ] Créer l'utilisateur admin, l'insérer dans `admin_users` (bloc 11 du SQL), désactiver les inscriptions publiques.
3. [ ] Ajouter les variables dans Vercel, redéployer.
4. [ ] Tester sur le site : connexion /admin, modifier un prix, envoyer une photo.
5. [x] Commandes → table `orders` + onglet /admin > Commandes (fait le 2026-12-02). **Reste à faire côté Stripe** : créer le webhook (`/api/stripe/webhook`, événements `checkout.session.completed` et `checkout.session.expired`) et mettre `STRIPE_WEBHOOK_SECRET` dans Vercel. **Rejouer `supabase/schema.sql`** (bloc 6b).
6. [x] Formulaire de contact → `contact_messages` + e-mail SMTP (variables `SMTP_*`, voir `.env.example`).
7. [x] Configurateur lu depuis `booklet_covers` / `booklet_sheets` (fait le 2026-12-01). **Rejouer `supabase/schema.sql` avant de déployer cette version** : il ajoute les colonnes `ask_theme`, `name_pos`, `booklet_back_text`, `booklet_back_tint`, lève la limite sur les catégories et reporte les anciens prix.

## Vérifié
- `schema.sql` exécuté deux fois de suite sur PostgreSQL 16 (auth/storage simulés) : aucune erreur.
- RLS testée avec les rôles anon, utilisateur non-admin, admin : lectures et écritures conformes.
- `save_shipping` / `save_settings` : remplacement complet en transaction, réglages non touchés conservés.
- `tsc --noEmit` : OK. Pas encore testé contre un vrai projet Supabase (à faire à l'étape 4).

## Journal
- 2026-12-02 : carnet d'adresses (points relais) : table `customer_addresses` (RLS propriétaire, max 10, un seul « par défaut »), colonne `orders.user_id`. Le point relais d'une commande payée est mémorisé automatiquement (et prénom/nom/tél du profil complétés s'ils étaient vides). **Rejouer `supabase/schema.sql`** (bloc 6c).
- 2026-12-02 : gestion des commandes. Flux : paiement lancé → commande `pending` (invisible) → webhook Stripe → `paid` (« Nouvelle ») → `preparing` → `shipped` → `delivered` (ou `cancelled` / `refunded`). Mode démo : les commandes simulées sont enregistrées (badge TEST). Suivi Mondial Relay / Chronopost : champs transporteur, n° et lien de suivi déjà en base, automatisation à venir.
- 2026-12-01 : configurateur entièrement géré depuis /admin > Livrets (couvertures, sur mesure, pages, images, catégories libres, ordre, masquage). Dernière page du livret réglable (Réglages). `schema.sql` : nouvelles colonnes, catégorie libre, report des prix `price_overrides`, seed des livrets seulement si table vide. `lib/pricing.ts` lit désormais le catalogue en base (éléments masqués refusés, liste de pages jusqu'à 4000 caractères).
- 2026-12-01 : écriture du schéma complet (10 tables, 2 buckets, RLS, seed depuis `lib/catalog.ts` et `lib/booklet.ts`).
- 2026-12-01 : branchement du code : store, upload Storage, login Supabase Auth, middleware de session. Suppression de `/api/img`, du dossier `data/` et du login admin/admin.
- 2026-12-01 : correctif panier : les lignes du panier mémorisent maintenant la photo du produit (`CartLine.image`), affichée dans `CartDrawer`. Les paniers déjà enregistrés dans un navigateur gardent l'ancienne icône tant que l'article n'est pas retiré puis rajouté.
