create table public.project_settings (
  project_slug text primary key references public.projects (slug)
    on update cascade on delete cascade,
  settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz not null default now(),
  updated_by text not null default public.current_actor()
);

create function public.project_settings_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := public.current_actor();
  return new;
end
$$;

create trigger project_settings_stamp
before insert or update on public.project_settings
for each row execute function public.project_settings_stamp();

alter table public.project_settings enable row level security;

revoke all on public.project_settings from anon;
revoke all on public.project_settings from authenticated;
grant select, insert, update on public.project_settings to authenticated;

create policy project_settings_select on public.project_settings
  for select to authenticated using (public.is_member());
create policy project_settings_insert on public.project_settings
  for insert to authenticated with check (public.is_member());
create policy project_settings_update on public.project_settings
  for update to authenticated
  using (public.is_member()) with check (public.is_member());

insert into public.project_settings (project_slug, settings)
select slug, '{"typeRequired": false}'::jsonb
from public.projects where slug = 'retours-utilisateurs'
on conflict (project_slug) do nothing;

create function public.setting_flag(p_value jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(p_value) = 'boolean' then p_value::text::boolean else true end
$$;

create or replace function public.tickets_require_type()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings jsonb;
begin
  if new.type is not null or new.project_slug = 'retours-utilisateurs' then
    return new;
  end if;
  select settings into v_settings
  from public.project_settings where project_slug = new.project_slug;
  if public.setting_flag(v_settings -> 'fields' -> 'type')
    and public.setting_flag(v_settings -> 'typeRequired') then
    raise exception 'ticket type required' using errcode = 'P0001';
  end if;
  return new;
end
$$;
