-- Chiffre clé d'un sujet (« 5,2 k » + « vues »), écrit en base, et ordre d'affichage parmi les sujets du même parent.
alter table public.hub_nodes
  add column kpi text check (kpi is null or char_length(btrim(kpi)) > 0),
  add column kpi_label text check (kpi_label is null or char_length(btrim(kpi_label)) > 0),
  add column position integer not null default 0,
  add constraint hub_nodes_kpi_pair check ((kpi is null) = (kpi_label is null));

-- Un membre range les boîtes en les glissant sur la carte.
grant update (position) on public.hub_nodes to authenticated;

-- Bloc « Réseaux sociaux », ajouté à la main en production le 16/12/2026 : repris ici pour qu'une base neuve l'ait aussi.
insert into public.hub_nodes (id, label, parent_id, kind, url, description) values
  ('reseaux', 'Réseaux sociaux', 'notias-sas', 'group', null,
    'Vidéos courtes et comptes de Notias sur les réseaux.'),
  ('reseaux-youtube', 'YouTube', 'reseaux', 'tool', 'https://www.youtube.com/@Notias.fr-culture-g',
    'Chaîne YouTube française (@Notias.fr-culture-g).'),
  ('reseaux-instagram', 'Instagram', 'reseaux', 'tool', 'https://www.instagram.com/notias.fr/',
    'Compte Instagram français (@notias.fr).'),
  ('reseaux-facebook', 'Facebook', 'reseaux', 'tool', 'https://www.facebook.com/profile.php?id=1529363000256751',
    'Page Facebook Notias.fr.'),
  ('reseaux-tiktok', 'TikTok', 'reseaux', 'tool', 'https://www.tiktok.com/@notias.fr',
    'Compte TikTok français (@notias.fr).')
on conflict (id) do nothing;

update public.hub_nodes set id = 'reseaux-shorts', parent_id = 'reseaux' where id = 'notias-shorts';

insert into public.hub_links (a_id, b_id, note) values
  ('notias-code', 'reseaux', 'Les vidéos courtes sont produites par scripts/shorts du dépôt.')
on conflict (a_id, b_id) do nothing;

-- Notias.fr en haut à droite et « Code » en tête de ses sujets : le lien vers « Réseaux sociaux » ne passe sur aucune boîte.
update public.hub_nodes set position = -1 where id in ('notias', 'notias-code');

-- Total de la colonne « Vues » du registre des vidéos courtes, relevé du 14/12/2026 (5 152 vues).
update public.hub_nodes
set kpi = '5,2 k', kpi_label = 'vues',
  description = 'Registre des vidéos courtes publiées, par plateforme. Chiffre : total des vues du registre, relevé du 14/12/2026.'
where id = 'reseaux-shorts' and kpi is null;
