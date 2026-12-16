create table public.subprojects (
  project_slug text not null references public.projects (slug)
    on update cascade on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  color text not null check (char_length(color) between 1 and 60),
  position double precision not null default 0,
  primary key (project_slug, slug)
);

alter table public.subprojects enable row level security;

revoke all on public.subprojects from anon;
revoke all on public.subprojects from authenticated;
grant select, delete on public.subprojects to authenticated;
grant insert (project_slug, slug, name, color, position), update (name, color, position)
  on public.subprojects to authenticated;

create policy subprojects_select on public.subprojects
  for select to authenticated using (public.is_member());
create policy subprojects_insert on public.subprojects
  for insert to authenticated with check (public.is_member());
create policy subprojects_update on public.subprojects
  for update to authenticated
  using (public.is_member()) with check (public.is_member());
create policy subprojects_delete on public.subprojects
  for delete to authenticated using (public.is_member());

insert into public.subprojects (project_slug, slug, name, color, position)
select 'notia', s.slug, s.name, s.color, s.position
from (values
  ('quiz', 'Quiz', 'oklch(0.55 0.13 250)', 0),
  ('ludix', 'Ludix', 'oklch(0.55 0.14 145)', 1),
  ('placix', 'Placix', 'oklch(0.62 0.13 75)', 2),
  ('multijoueur', 'Multijoueur', 'oklch(0.55 0.12 202)', 3),
  ('interface', 'Interface et comptes', 'oklch(0.6 0.14 340)', 4),
  ('audience', 'Audience', 'oklch(0.58 0.16 25)', 5),
  ('technique', 'Technique', 'oklch(0.55 0.15 300)', 6)
) as s (slug, name, color, position)
where exists (select 1 from public.projects where slug = 'notia');

alter table public.tickets
  add column subproject_slug text,
  add constraint tickets_subproject_fkey
    foreign key (project_slug, subproject_slug)
    references public.subprojects (project_slug, slug)
    on update cascade on delete set null (subproject_slug);

create index tickets_subproject_idx on public.tickets (project_slug, subproject_slug);

alter table public.tickets disable trigger tickets_stamp;

update public.tickets t set subproject_slug = s.slug
from (values
  ('quiz', array[741, 701, 687, 685, 223, 345, 729]),
  ('ludix', array[700, 29, 30, 31, 33, 739, 732, 605, 733]),
  ('placix', array[676, 587, 127, 35, 9, 686]),
  ('multijoueur', array[28, 607]),
  ('interface', array[711, 21, 61, 47, 27, 41, 126, 709, 708, 710, 705, 704, 692]),
  ('audience', array[1054, 737, 707, 699, 697, 593, 89, 57, 56, 703, 735, 32]),
  ('technique', array[696, 37, 22, 24, 1180, 731, 682, 5, 742, 736, 695, 13, 675, 14, 4])
) as s (slug, ids)
where t.project_slug = 'notia' and t.id = any (s.ids);

alter table public.tickets enable trigger tickets_stamp;

create function public.tickets_reset_subproject()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.project_slug is distinct from old.project_slug
    and new.subproject_slug is not distinct from old.subproject_slug then
    new.subproject_slug := null;
  end if;
  return new;
end
$$;

create trigger tickets_reset_subproject
before update of project_slug on public.tickets
for each row execute function public.tickets_reset_subproject();

create or replace function public.tickets_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor text := public.current_actor();
begin
  if tg_op = 'INSERT' then
    insert into public.ticket_events (ticket_id, actor, kind)
    values (new.id, v_actor, 'created');
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.ticket_events (ticket_id, actor, kind, detail)
    values (new.id, v_actor, 'moved', new.status::text);
  end if;

  if new.assignee_email is distinct from old.assignee_email then
    insert into public.ticket_events (ticket_id, actor, kind, detail)
    values (new.id, v_actor, 'assigned', new.assignee_email);
  end if;

  if new.title is distinct from old.title
    or new.description is distinct from old.description
    or new.link is distinct from old.link
    or new.priority is distinct from old.priority
    or new.difficulty is distinct from old.difficulty
    or new.type is distinct from old.type
    or new.project_slug is distinct from old.project_slug
    or new.subproject_slug is distinct from old.subproject_slug then
    insert into public.ticket_events (ticket_id, actor, kind)
    values (new.id, v_actor, 'edited');
  end if;

  return new;
end
$$;
