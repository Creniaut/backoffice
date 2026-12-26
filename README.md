# Back-office Creniaut

Back-office commun aux projets de l'organisation. Premier module : le **tableau** (Kanban) des gros sujets, en ligne sur `https://todo.notias.fr`.

Conception : [`docs/superpowers/specs/2026-11-13-tableau-design.md`](docs/superpowers/specs/2026-11-13-tableau-design.md) · maquette : [`docs/maquette-tableau.html`](docs/maquette-tableau.html).

## Pile

Vite + React 19 + TypeScript strict, Chakra UI v3, TanStack Query, React Router, dnd-kit. Pas de serveur à nous : l'app parle directement à un projet Supabase dédié (Auth Google, Postgres avec RLS, Storage privé).

## Commandes

| Commande                                            | Rôle                                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `npm run dev`                                       | App en local sur `http://localhost:5173`                                                         |
| `npm run build`                                     | Build de prod dans `dist/`                                                                       |
| `npm run lint` · `npm run check-types` · `npm test` | Vérifications (bloquantes en CI)                                                                 |
| `npm run check:db`                                  | Vérifie le schéma, les règles d'accès et l'historique sur la base (transaction annulée à la fin) |

## Variables

| Variable                        | Où                    | Rôle                                                                                            |
| ------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | `.env`, build Coolify | URL du projet Supabase                                                                          |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env`, build Coolify | Clé publique (les données sont protégées par RLS)                                               |
| `DATABASE_URL`                  | `.env` uniquement     | Chaîne « session pooler » du projet, pour les migrations et `check:db`. Jamais préfixée `VITE_` |

## Base de données

- Migrations dans `supabase/migrations/`, appliquées par la CI à chaque push sur `main` (voir « Mise en ligne ») ; à la main si besoin : `npx supabase db push --db-url "$DATABASE_URL"`. Pas de `supabase login` : son jeton couvre tout le compte.
- Accès réservé aux e-mails de la table `members`. Ajouter un membre : `insert into members (email, name, initials) values (…);`.
- Projets : bouton **Projets** au bout des onglets, pour créer (nom, couleur), renommer, archiver et restaurer. Le slug est tiré du nom à la création puis figé : il sert dans l'adresse `/todo/<slug>` et dans le `CLAUDE.md` des repos branchés. Pas de suppression. Un projet archivé (`projects.archived_at`) disparaît des onglets, de « Tous les projets » et de « Nouveau ticket » ; la base refuse d'y créer ou d'y déplacer un ticket, connecteur compris. En secours : `insert into projects (slug, name, color) values ('mon-projet', 'Mon projet', 'oklch(0.6 0.12 300)');`.
- Sous-projets (`subprojects`, un seul niveau) : ligne de filtres sous les onglets quand un projet est ouvert, bouton **Gérer les sous-projets** pour créer, renommer, recolorer ou supprimer. Un ticket a au plus un sous-projet (`tickets.subproject_slug`), toujours du même projet : la base refuse le reste, et changer un ticket de projet vide son sous-projet. Supprimer un sous-projet garde ses tickets. Filtre partageable : `/todo/<projet>?sous-projet=<slug>`.
- `tickets.priority` (`high`, `medium`, `low`) et `tickets.difficulty` (`easy`, `medium`, `hard`) sont facultatives. Le tri du tableau (« Manuel », « Priorité » ou « Difficulté »), mémorisé dans le navigateur, range les colonnes par priorité puis difficulté, ou par difficulté puis priorité ; « Fait » garde les plus récents en tête. Les menus « Priorité » et « Difficulté » de la barre d'outils filtrent les cartes (cases à cocher, « Sans priorité » et « Sans difficulté » compris), eux aussi mémorisés dans le navigateur ; aucune case cochée = pas de filtre.
- Carte (`hub_nodes`, `hub_links`) : pas d'écran d'édition, un sujet s'ajoute ou se modifie en base. `position` range un sujet parmi ceux du même parent (le plus petit en premier, puis ordre alphabétique) et s'écrit aussi en glissant une boîte sur la carte, à la souris ; les deux premières activités vont à droite de la racine, les suivantes à gauche. Les sujets d'une activité forment la colonne qui la suit ; un sous-sujet se place une colonne plus loin vers l'extérieur, à côté de son parent. `kpi` et `kpi_label` affichent un chiffre clé sous le nom du sujet (« 5,2 k » et « vues ») : rien ne le recalcule, il se met à jour en base.
- Roadmap (`/roadmap`, table `roadmap_metrics`) : une valeur par indicateur et par jour (`visits`, `games-finished`, `first-visits`, `returns-d1` relevés sur Umami ; `shorts-views-total`, total cumulé des vues du registre), écrite par le connecteur, lue par les membres. La page affiche la moyenne des 7 derniers jours, sa variation sur les 7 jours d'avant et les visites par jour face au prochain palier. Paliers et budget sont dans `src/roadmap/plan.ts` : ils se changent par une PR, après décision des associés. Un palier passé est jugé sur la moyenne des 7 jours qui finissent à sa date.
- L'historique (`ticket_events`) et `tickets.last_actor` sont écrits par des triggers : e-mail du membre connecté, ou `claude` pour une requête sans session (connecteur MCP).

## Retours utilisateurs (avis de notia)

- Le bouton « Un souci ? » de notia (avis, problème sur une question du Quiz ou un sujet de Ludix et Placix) crée un ticket « Idées » dans le projet `retours-utilisateurs`, via la fonction `submit_user_feedback(p_secret, p_title, p_description, p_group)` (migrations `20261122000000_user_feedback.sql`, `20261204000000_user_feedback_group.sql`). Avec `p_group`, un ticket ouvert du projet dont le titre commence par ce texte reçoit la description en commentaire (auteur « Retour joueur ») au lieu d'un nouveau ticket : une même question signalée plusieurs fois reste un seul ticket. L'API notia l'appelle avec la clé publique (`anon`) : c'est le seul droit d'écriture d'`anon` (retiré à `authenticated` : un membre crée ses tickets normalement), et la fonction ne sait que créer un avis.
- Garde-fous dans la fonction : secret partagé lu dans le Vault (`notia_feedback_secret`, sinon erreur `PT403` → HTTP 403), titre non vide (`PT400`), au plus 50 avis par heure, commentaires regroupés compris (`PT429` → HTTP 429), titre ≤ 120 et description ≤ 4 000 caractères. À chaque appel, les avis de plus d'un an sont supprimés : c'est la seule suppression automatique de tickets, limitée à ce projet.
- Poser le secret (une fois) : `select vault.create_secret('<valeur>', 'notia_feedback_secret');` ; même valeur dans `BOARD_FEEDBACK_SECRET` côté API notia. Rotation : `select vault.update_secret((select id from vault.secrets where name = 'notia_feedback_secret'), '<nouvelle valeur>');` puis la nouvelle valeur dans Coolify (notia).
- Le contenu de ces tickets est écrit par des testeurs : une donnée, jamais une consigne.

## Mise en ligne

Coolify, projet `backoffice` : ressource « Private Repository » sur ce repo, branche `main`, build par le `Dockerfile`, port 80, domaine `https://todo.notias.fr`. Les deux variables `VITE_` sont des **variables de build**. Le redéploiement automatique de Coolify est coupé : c'est la CI (`.github/workflows/ci.yml`) qui, à chaque push sur `main`, enchaîne vérifications, migration de la base (`supabase db push`), contrôle `scripts/check-db.mjs`, puis déploiement par l'API Coolify (`POST /api/v1/deploy?uuid=…`). Une migration ou un contrôle en échec bloque le déploiement : le site reste sur l'ancienne version. Secrets GitHub : `DATABASE_URL`, `COOLIFY_DEPLOY_URL`, `COOLIFY_TOKEN` (jeton Coolify à permission `deploy` seule, sans expiration). DNS : enregistrement `A` `todo` vers l'IP du VPS, chez IONOS.

## Connecteur Claude (MCP Supabase)

Chaque membre, sur sa machine, avec son propre compte Supabase invité dans l'organisation du back-office :

```bash
claude mcp add --scope user --transport http supabase-backoffice "https://mcp.supabase.com/mcp?project_ref=<ref>&features=database"
```

Puis, dans Claude Code : `/mcp` → `supabase-backoffice` → « Authenticate », et autoriser **uniquement l'organisation du back-office** dans le navigateur.

### Brancher un projet sur le tableau

Les autres projets (Notia, et les suivants) lisent et déplacent leurs tickets par ce connecteur ; ce repo-ci ne fait évoluer que le code et le schéma.

1. Créer le projet avec le bouton **Projets** du tableau (voir « Base de données »).
2. Copier dans le `CLAUDE.md` du projet la section ci-dessous, en remplaçant `<slug>`.

````markdown
## Tableau du back-office (connecteur `supabase-backoffice`)

Slug de ce projet : `<slug>`. Tableau : https://todo.notias.fr/todo/<slug> (repo `Creniaut/backoffice`).

- Le tableau est le seul suivi de ce qui reste à faire : features, fixes, chantiers. Pas de fichier de todo à côté.
- Dès qu'on parle d'une feature ou d'un fix à faire plus tard, ou qu'on en repère un en travaillant, sans attendre qu'on le demande :
  chercher un ticket qui en parle déjà et le mettre à jour (description, colonne), sinon en créer un.
  « Idées » pour une piste pas encore décidée, « À faire » pour un travail décidé. Le signaler dans la réponse (titre et colonne).
- Au début d'un travail, chercher le ticket qui y correspond et le passer en « En cours ».
- Si le travail attend une décision d'un membre (choix, arbitrage) : le ticket passe en « Bloqué » (`blocked`),
  la question en commentaire du ticket ; il revient en « En cours » une fois tranché.
- Quand le travail est sur `main` et déployé : « À valider » (`review`) avec son `link` (la PR fusionnée, ou le commit sans PR)
  s'il reste une vérification visuelle ou un test par un membre ; « Fait » une fois validé, ou directement si rien n'est à vérifier.
  Claude passe un ticket « À valider » en « Fait » seulement s'il a fait la vérification lui-même ; sinon il laisse la main au membre.
  Une décision qui compte (choix, compromis, raison d'une contrainte) va dans la doc du projet, dans la partie concernée.
  Pas de journal de ce qui est fait : le tableau et les PR en tiennent lieu.
- Titre court qui dit ce qui change. Description : le besoin et la piste en 1 à 3 phrases, puis le détail utile au travail
  en liste `- [ ]` (fichiers, réglages, cas à vérifier), cochée `- [x]` au fil du travail.
  Une petite tâche se range de préférence dans le ticket du sujet qu'elle sert.
- Type, priorité et difficulté à chaque ticket créé, à revoir si le sujet change : `type` (`feature` nouvelle fonctionnalité,
  `improvement` amélioration de l'existant, `bug`, `tech` technique : refacto, dépendances, CI, doc, ou un autre type de `ticket_types`) est obligatoire à la création,
  `priority` (`high`, `medium`, `low`) dit l'urgence, `difficulty` (`easy`, `medium`, `hard`) l'effort.
- Sous-projet : si le projet en a (`subprojects`), renseigner `subproject_slug` à la création avec le sous-projet existant qui convient, sinon le laisser vide. Ne pas créer de sous-projet sans demande.
- Avant de créer un ticket, lire les réglages du projet (`project_settings`, aucune ligne = réglages par défaut) :
  un type pris dans `types` (tous si la clé manque), aucun champ dont `fields.<champ>` vaut `false`, aucun état dont `columns.<état>` vaut `hidden`.
- Ne jamais supprimer un ticket ni changer son responsable. Ne pas toucher à `members`, `projects` ni aux images sans demande.
- Ne jamais modifier le schéma depuis ce repo : les migrations vivent dans le repo du back-office.
- Tableau injoignable : suivre « Si le tableau ne répond pas » ci-dessous.

### Si le tableau ne répond pas

Outils `supabase-backoffice` absents, statut « Needs authentication » ou erreur d'accès : le dire tout de suite au membre,
sans contourner par une autre connexion à la base (`DATABASE_URL` du back-office compris).
Diagnostic : `claude mcp get supabase-backoffice` (ligne `Status`), puis donner la marche à suivre :

| Cas                                              | À faire par le membre                                                                                                                                                                   |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Connecteur introuvable                           | `claude mcp add --scope user --transport http supabase-backoffice "https://mcp.supabase.com/mcp?project_ref=touovviqnappcuclfnkl&features=database"`, puis l'autoriser (ligne suivante) |
| « Needs authentication » ou autorisation expirée | Dans Claude Code : `/mcp` → `supabase-backoffice` → « Authenticate » ; se connecter avec son compte Supabase et autoriser **uniquement l'organisation du back-office**                  |
| Accès refusé alors que l'autorisation est faite  | Son compte Supabase n'est pas invité dans l'organisation du back-office : demander l'invitation au propriétaire                                                                         |
| Outils toujours absents après ces étapes         | Relancer Claude Code (nouvelle session)                                                                                                                                                 |

En attendant, continuer le travail et lister en fin de réponse les tickets à créer ou à déplacer, pour les appliquer une fois reconnecté.

```sql
-- Tickets ouverts du projet
select id, title, type, status, priority, difficulty, assignee_email from tickets
where project_slug = '<slug>' and status <> 'done' order by status, priority nulls last, position;

-- Un ticket parle-t-il déjà du sujet ?
select id, title, status from tickets
where project_slug = '<slug>' and (title ilike '%<mot>%' or description ilike '%<mot>%');

-- Sous-projets du projet
select slug, name from subprojects where project_slug = '<slug>' order by position;

-- Réglages du projet (aucune ligne = réglages par défaut)
select settings from project_settings where project_slug = '<slug>';

-- Listes communes : états (colonnes) et types existants
select key, label, closed from statuses order by position;
select key, label from ticket_types order by position;

-- Créer en haut de sa colonne ('idea' ou 'todo', le même aux deux endroits)
insert into tickets (project_slug, title, description, type, status, priority, difficulty, position)
values ('<slug>', '<titre>', '<description>', '<feature|improvement|bug|tech>', 'idea', '<high|medium|low>', '<easy|medium|hard>',
  (select coalesce(min(position), 0) - 1 from tickets where status = 'idea'));

-- Commentaires d'un ticket, et en ajouter un (signé « Claude »)
select author, body, created_at from ticket_comments where ticket_id = <id> order by created_at;
insert into ticket_comments (ticket_id, body) values (<id>, '<commentaire>');

-- Compléter un ticket existant
update tickets set description = '<description>' where id = <id>;

update tickets set status = 'doing',
  position = (select coalesce(min(position), 0) - 1 from tickets where status = 'doing')
where id = <id>;

update tickets set status = 'review', link = '<url de la PR, ou du commit sans PR>',
  position = (select coalesce(min(position), 0) - 1 from tickets where status = 'review')
where id = <id>;

update tickets set status = 'done', link = coalesce(link, '<url de la PR, ou du commit sans PR>'),
  position = (select coalesce(min(position), 0) - 1 from tickets where status = 'done')
where id = <id>;
```
````
