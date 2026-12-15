create table public.hub_nodes (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  label text not null check (char_length(btrim(label)) > 0),
  parent_id text references public.hub_nodes (id) on update cascade,
  kind text not null check (kind in ('tasks', 'tool', 'document', 'group')),
  url text check (url is null or url ~ '^https://'),
  project_slug text references public.projects (slug) on update cascade,
  x double precision,
  y double precision,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is distinct from id),
  check ((x is null) = (y is null))
);

create index hub_nodes_parent_idx on public.hub_nodes (parent_id);

create table public.hub_links (
  id bigint generated always as identity primary key,
  a_id text not null references public.hub_nodes (id) on update cascade,
  b_id text not null references public.hub_nodes (id) on update cascade,
  note text,
  created_at timestamptz not null default now(),
  check (a_id < b_id),
  unique (a_id, b_id)
);

alter table public.tickets
  add column hub_node_id text references public.hub_nodes (id)
    on update cascade on delete set null;

create index tickets_hub_node_idx on public.tickets (hub_node_id);

create function public.hub_nodes_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

create trigger hub_nodes_stamp
before update on public.hub_nodes
for each row execute function public.hub_nodes_stamp();

alter table public.hub_nodes enable row level security;
alter table public.hub_links enable row level security;

revoke all on public.hub_nodes, public.hub_links from anon;
revoke all on public.hub_nodes, public.hub_links from authenticated;
grant select on public.hub_nodes, public.hub_links to authenticated;
grant update (x, y) on public.hub_nodes to authenticated;

create policy hub_nodes_select on public.hub_nodes
  for select to authenticated using (public.is_member());
create policy hub_nodes_update on public.hub_nodes
  for update to authenticated
  using (public.is_member()) with check (public.is_member());

create policy hub_links_select on public.hub_links
  for select to authenticated using (public.is_member());

insert into public.hub_nodes (id, label, parent_id, kind, url, project_slug) values
  ('notias-sas', 'NOTIAS SAS', null, 'group', null, null),
  ('notias', 'Notias.fr', 'notias-sas', 'group', null, null),
  ('notias-tasks', 'Tâches', 'notias', 'tasks', null,
    (select slug from public.projects where slug = 'notia')),
  ('notias-analytics', 'Analytics', 'notias', 'tool', 'https://analytics.notias.fr', null),
  ('notias-errors', 'Erreurs', 'notias', 'tool', 'https://erreurs.notias.fr', null),
  ('notias-shorts', 'Vidéos courtes', 'notias', 'document',
    'https://docs.google.com/spreadsheets/d/1v8oaAMiEsmoU94mzjQVCGyr0707GNorWtIzsUD1I1Eo', null),
  ('notias-code', 'Code', 'notias', 'tool', 'https://github.com/Creniaut/notia', null),
  ('kids', 'Notias Kids', 'notias-sas', 'group', null, null),
  ('kids-catalogue', 'Catalogue', 'kids', 'document',
    'https://docs.google.com/spreadsheets/d/1AAMsxE4wTw8KOsCM6B58yI5dh-oy33RFxQ90yPSDmcM', null),
  ('kids-tasks', 'Tâches', 'kids', 'tasks', null,
    (select slug from public.projects where slug = 'kids')),
  ('kids-generator', 'Générateur', 'kids', 'tool', 'https://github.com/Creniaut/notias-kids', null),
  ('societe', 'Société', 'notias-sas', 'group', null, null),
  ('societe-legal', 'Juridique', 'societe', 'document', null, null),
  ('societe-bank', 'Banque', 'societe', 'tool', 'https://app.qonto.com', null),
  ('societe-decisions', 'Décisions', 'societe', 'document',
    'https://docs.google.com/document/d/1kqzTbTCfoz1RJD-urjB5o-XiEGt-CDIFZfn9eBPizK4', null),
  ('societe-tasks', 'Tâches', 'societe', 'tasks', null,
    (select slug from public.projects where slug = 'societe'))
on conflict (id) do nothing;

insert into public.hub_links (a_id, b_id) values
  ('notias-analytics', 'notias-shorts'),
  ('notias-analytics', 'societe-tasks')
on conflict (a_id, b_id) do nothing;
