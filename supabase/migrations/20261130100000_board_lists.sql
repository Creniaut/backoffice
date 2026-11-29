create table public.statuses (
  key text primary key check (key ~ '^[a-z0-9-]+$'),
  label text not null check (char_length(btrim(label)) between 1 and 40),
  color text not null check (char_length(color) between 1 and 60),
  position double precision not null,
  closed boolean not null default false,
  builtin boolean not null default false
);

insert into public.statuses (key, label, color, position, closed, builtin) values
  ('idea', 'Idées', 'oklch(0.7 0.01 255)', 0, false, true),
  ('todo', 'À faire', 'oklch(0.6 0.12 252)', 1, false, false),
  ('doing', 'En cours', 'oklch(0.72 0.14 75)', 2, false, true),
  ('blocked', 'Bloqué', 'oklch(0.6 0.18 25)', 3, false, false),
  ('review', 'À valider', 'oklch(0.6 0.14 300)', 4, false, false),
  ('done', 'Fait', 'oklch(0.62 0.12 150)', 5, true, true);

create table public.ticket_types (
  key text primary key check (key ~ '^[a-z0-9-]+$'),
  label text not null check (char_length(btrim(label)) between 1 and 40),
  icon text not null check (char_length(icon) between 1 and 40),
  position double precision not null
);

insert into public.ticket_types (key, label, icon, position) values
  ('feature', 'Fonctionnalité', 'star', 0),
  ('improvement', 'Amélioration', 'trending-up', 1),
  ('bug', 'Bug', 'bug', 2),
  ('tech', 'Technique', 'wrench', 3);

create table public.level_labels (
  kind text not null check (kind in ('priority', 'difficulty')),
  key text not null,
  label text not null check (char_length(btrim(label)) between 1 and 40),
  primary key (kind, key),
  check (
    (kind = 'priority' and key in ('high', 'medium', 'low'))
    or (kind = 'difficulty' and key in ('easy', 'medium', 'hard'))
  )
);

alter table public.tickets alter column status drop default;
alter table public.tickets alter column status type text using status::text;
alter table public.tickets alter column status set default 'todo';
alter table public.tickets
  add constraint tickets_status_fkey foreign key (status)
  references public.statuses (key) on update cascade;

alter table public.tickets alter column type type text using type::text;
alter table public.tickets
  add constraint tickets_type_fkey foreign key (type)
  references public.ticket_types (key) on update cascade;

drop type public.ticket_status;
drop type public.ticket_type;

alter table public.statuses enable row level security;
alter table public.ticket_types enable row level security;
alter table public.level_labels enable row level security;

revoke all on public.statuses, public.ticket_types, public.level_labels from anon, authenticated;
grant select, delete on public.statuses, public.ticket_types to authenticated;
grant insert (key, label, color, position, closed) on public.statuses to authenticated;
grant update (label, color, position, closed) on public.statuses to authenticated;
grant insert (key, label, icon, position) on public.ticket_types to authenticated;
grant update (label, icon, position) on public.ticket_types to authenticated;
grant select, insert, update on public.level_labels to authenticated;

create policy statuses_select on public.statuses
  for select to authenticated using (public.is_member());
create policy statuses_insert on public.statuses
  for insert to authenticated with check (public.is_member());
create policy statuses_update on public.statuses
  for update to authenticated using (public.is_member()) with check (public.is_member());
create policy statuses_delete on public.statuses
  for delete to authenticated using (public.is_member() and not builtin);

create policy ticket_types_select on public.ticket_types
  for select to authenticated using (public.is_member());
create policy ticket_types_insert on public.ticket_types
  for insert to authenticated with check (public.is_member());
create policy ticket_types_update on public.ticket_types
  for update to authenticated using (public.is_member()) with check (public.is_member());
create policy ticket_types_delete on public.ticket_types
  for delete to authenticated using (public.is_member());

create policy level_labels_select on public.level_labels
  for select to authenticated using (public.is_member());
create policy level_labels_insert on public.level_labels
  for insert to authenticated with check (public.is_member());
create policy level_labels_update on public.level_labels
  for update to authenticated using (public.is_member()) with check (public.is_member());
