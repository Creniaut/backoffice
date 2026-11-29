# Tableau paramétrable — conception

Statut : validée le 2026-11-29 ; étapes 1 (réglages par projet) et 2 (listes communes) faites.

## Pourquoi

Le tableau est réglé une fois pour tous les projets : mêmes colonnes, mêmes champs, mêmes listes de valeurs.
Un projet Marketing n'a pas besoin de « Difficulté », Notia veut « Bloqué », un autre non.
Chaque projet doit pouvoir choisir ce qu'il montre et ce qu'il demande, sans toucher au code.

## Principe

Deux niveaux :

1. **Catalogues communs** : la liste des états (colonnes) et la liste des types, avec leur nom, leur couleur, leur ordre.
   Un seul catalogue pour tout le tableau, sinon la vue « Tous les projets » ne saurait pas aligner ses colonnes.
2. **Réglages par projet**, partagés par tous les membres : quels états et quels types le projet utilise, quels champs il garde,
   ce que la carte affiche. La vue « Tous les projets » montre l'union des colonnes des projets affichés.

Tous les membres peuvent modifier les réglages (il n'y a pas de rôle administrateur). La ligne de réglages garde la date et l'auteur de la dernière modification (`updated_at`, `updated_by`).

## Ce qui se règle

| Réglage              | Niveau    | Choix                                                                                                  |
| -------------------- | --------- | ------------------------------------------------------------------------------------------------------ |
| États (colonnes)     | Catalogue | Ajouter, renommer, recolorer, réordonner ; retirer seulement s'il n'a plus de ticket                   |
| Affichage d'un état  | Projet    | Toujours, seulement s'il contient un ticket, ou masqué                                                 |
| Types                | Catalogue | Ajouter (ex. « Contenu »), renommer, choisir l'icône parmi une liste, réordonner, retirer si inutilisé |
| Types utilisés       | Projet    | Sous-ensemble du catalogue ; type obligatoire ou non à la création                                     |
| Champs du ticket     | Projet    | Type, priorité, difficulté, lien, images, commentaires : actif ou non                                  |
| Champs de la carte   | Projet    | Type, priorité, difficulté, responsable, lien, compteurs, « Claude · hier » : affiché ou non           |
| Priorité, difficulté | Catalogue | Renommer les trois niveaux (pas d'ajout : le tri par priorité repose sur trois niveaux fixes)          |

Un champ désactivé est caché partout (carte, détail, « Nouveau ticket », filtres) ; ses valeurs restent en base et reviennent si on le réactive.

## Rôles fixes des états

Le code s'appuie sur quelques états : « Fait » se replie et sort des compteurs, « Idées » reçoit les avis, « En cours » ouvre la vue téléphone.
Ces trois états restent dans le catalogue et ne se suppriment pas : on peut les renommer, les recolorer, les déplacer.
Chaque état porte un drapeau « terminé » : un état terminé se replie et sort des compteurs, comme « Fait » aujourd'hui.

## Écran « Paramètres »

Lien « Paramètres » dans l'en-tête, page `/parametres` (`?projet=<slug>`). L'étape 1 livre la partie « Projets » ; l'onglet « Listes communes » vient avec l'étape 2 :

```
┌ Paramètres ───────────────────────────────────────────────┐
│ [Projets]  [Listes communes]                               │
│                                                            │
│ Projet : [Notia ▾]                                         │
│                                                            │
│ Colonnes          Toujours   Si non vide   Masquée         │
│  ● Idées            (•)         ( )          ( )           │
│  ● À faire          (•)         ( )          ( )           │
│  ● En cours         (•)         ( )          ( )           │
│  ● Bloqué           ( )         (•)          ( )           │
│  ● À valider        (•)         ( )          ( )           │
│  ● Fait             (•)         ( )          ( )           │
│                                                            │
│ Champs du ticket   [x] Type (obligatoire [x])  [x] Priorité│
│                    [x] Difficulté  [x] Lien  [x] Images    │
│                    [x] Commentaires                        │
│ Types utilisés     [x] Fonctionnalité [x] Amélioration     │
│                    [x] Bug [x] Technique [ ] Contenu       │
│ Sur la carte       [x] Type [x] Priorité [x] Difficulté    │
│                    [x] Responsable [x] Lien [x] Compteurs  │
│                    [x] Claude · hier                       │
└────────────────────────────────────────────────────────────┘
```

L'onglet « Listes communes » édite les catalogues (états, types, libellés de priorité et de difficulté), avec un glisser-déposer pour l'ordre.
Chaque réglage s'enregistre au changement, comme le détail d'un ticket.

## Base de données

- `statuses` : `key` (clé, ex. `blocked`), `label`, `color`, `position`, `closed` (bool), `builtin` (bool).
  Droits par colonne : un membre ajoute (`key`, `label`, `color`, `position`, `closed`) et modifie `label`, `color`, `position`, `closed` ;
  la clé et `builtin` ne bougent pas depuis le client. La policy de suppression exclut les états `builtin` (`idea`, `doing`, `done`) ; un état encore utilisé est refusé par la clé étrangère.
- `ticket_types` : `key`, `label`, `icon` (nom d'une icône de la liste du code, `TYPE_ICONS`), `position`. Mêmes droits par colonne ; suppression refusée tant qu'un ticket l'utilise.
- `level_labels` : (`kind`, `key`) → `label`, clés limitées aux trois niveaux ; pas de ligne = libellé d'origine.
- Les couleurs des états vivent en base (`statuses.color`, choisies dans la palette des projets) ; les jetons `status.*` du thème sont retirés.
- Le front lit les listes avec le tableau (`fetchBoard`) et retombe sur les valeurs d'origine si une table est vide.
- `project_settings` : une ligne par projet (facultative), colonne `settings` en `jsonb` : `columns` (`always`, `nonEmpty`, `hidden` par état),
  `fields` (booléens `type`, `priority`, `difficulty`, `link`, `images`, `comments`), `typeRequired`, `types` (clés des types utilisés), `card` (booléens par élément de la carte).
  Une clé absente ou mal formée prend la valeur par défaut, qui reproduit le tableau d'avant (« Bloqué » en `nonEmpty`). Pas de ligne = réglages par défaut.
- Un filtre mémorisé sur un champ désactivé ne s'applique pas, pour ne pas cacher de tickets sans menu visible.
- Une colonne masquée cache ses tickets ; le choix « Colonne » du détail propose quand même l'état courant d'un ticket.
- `tickets.status` et `tickets.type` passent d'enum à `text` avec clé étrangère vers `statuses` et `ticket_types` :
  les clés actuelles (`idea`, `todo`, `doing`, `blocked`, `review`, `done`, `feature`…) ne changent pas, donc les requêtes SQL des `CLAUDE.md` restent valables.
- Le trigger `tickets_require_type` lit `fields.type` et `typeRequired` du projet (une valeur non booléenne compte comme « oui ») ; les avis de `retours-utilisateurs` restent toujours sans type.
- RLS sur chaque nouvelle table : lecture et écriture par les membres, rien pour `anon`. `check-db` vérifie les droits et les refus (suppression d'un état utilisé, d'un état de base).

## Claude et les consignes

Claude lit les réglages du projet avant de créer un ticket : il ne pose que des états et des types actifs dans le projet,
et ne renseigne pas un champ désactivé. Les `CLAUDE.md` gagnent une requête pour lire ces réglages.

## Découpage

1. **Réglages par projet** sur les listes actuelles : affichage des colonnes, champs du ticket et de la carte, types utilisés, type obligatoire.
   Tables `project_settings` et page « Paramètres » (onglet Projets). C'est la partie qui sert tout de suite.
2. **Listes communes éditables** : passage des enums à des tables, onglet « Listes communes ».
   Le plus délicat (migration des colonnes `status` et `type`, rôles fixes des états).

Chaque étape est une PR, mise en ligne et vérifiée avant la suivante.

## Approches écartées

- **Colonnes propres à chaque projet** (catalogue par projet) : la vue « Tous les projets » ne pourrait plus aligner les colonnes.
- **Réglages par personne** : les membres ne verraient plus le même tableau ; écarté au profit de réglages partagés par projet.
- **Réglages dans un fichier du repo** : chaque changement demanderait une PR.

## Hors sujet

Droits par membre (qui peut régler quoi), champs personnalisés libres (ex. « Date d'échéance »), modèles de projets.
