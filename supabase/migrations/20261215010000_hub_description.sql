alter table public.hub_nodes add column description text;

update public.hub_nodes as n
set description = v.description
from (values
  ('notias-sas', 'La société : un site de jeux et des cahiers de coloriage.'),
  ('notias', 'Site et application de jeux de culture générale.'),
  ('notias-tasks', 'Tickets du site : fonctionnalités, corrections, chantiers.'),
  ('notias-analytics', 'Audience de notias.fr et de notias.app, mesurée par Umami.'),
  ('notias-errors', 'Erreurs du site et de l''API, remontées dans Bugsink.'),
  ('notias-shorts', 'Registre des vidéos courtes publiées, par plateforme.'),
  ('notias-code', 'Dépôt GitHub du site et de l''API.'),
  ('kids', 'Cahiers de coloriage publiés sur Amazon KDP.'),
  ('kids-catalogue', 'Liste des titres : en ligne, prêts, en préparation.'),
  ('kids-tasks', 'Tickets de Notias Kids.'),
  ('kids-generator', 'Dépôt du générateur des PDF des cahiers.'),
  ('societe', 'Administratif de NOTIAS SAS.'),
  ('societe-legal', 'Statuts, pacte d''associés et décisions : dossier 01 du Drive.'),
  ('societe-bank', 'Compte, factures, devis et notes de frais.'),
  ('societe-decisions', 'Journal des décisions des associés.'),
  ('societe-tasks', 'Tickets de la société.')
) as v (id, description)
where n.id = v.id and n.description is null;
