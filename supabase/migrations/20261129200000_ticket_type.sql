create type public.ticket_type as enum ('feature', 'improvement', 'bug', 'tech');

alter table public.tickets add column type public.ticket_type;

create function public.tickets_require_type()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.type is null and new.project_slug <> 'retours-utilisateurs' then
    raise exception 'ticket type required' using errcode = 'P0001';
  end if;
  return new;
end
$$;

create trigger tickets_require_type
before insert on public.tickets
for each row execute function public.tickets_require_type();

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
    or new.project_slug is distinct from old.project_slug then
    insert into public.ticket_events (ticket_id, actor, kind)
    values (new.id, v_actor, 'edited');
  end if;

  return new;
end
$$;
