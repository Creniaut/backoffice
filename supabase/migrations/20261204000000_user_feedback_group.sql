drop function public.submit_user_feedback(text, text, text);

create function public.submit_user_feedback(p_secret text, p_title text, p_description text, p_group text default null)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expected text;
  v_id bigint;
begin
  select decrypted_secret into v_expected
  from vault.decrypted_secrets where name = 'notia_feedback_secret';
  if v_expected is null or p_secret is null or p_secret <> v_expected then
    raise exception 'invalid secret' using errcode = 'PT403';
  end if;
  if coalesce(btrim(p_title), '') = '' then
    raise exception 'empty title' using errcode = 'PT400';
  end if;
  if (select count(*) from public.tickets
      where project_slug = 'retours-utilisateurs' and created_at > now() - interval '1 hour')
   + (select count(*) from public.ticket_comments c join public.tickets t on t.id = c.ticket_id
      where t.project_slug = 'retours-utilisateurs' and c.author = 'Retour joueur'
        and c.created_at > now() - interval '1 hour') >= 50 then
    raise exception 'rate limited' using errcode = 'PT429';
  end if;
  delete from public.tickets
  where project_slug = 'retours-utilisateurs' and created_at < now() - interval '1 year';

  if coalesce(btrim(p_group), '') <> '' then
    select t.id into v_id
    from public.tickets t
    join public.statuses s on s.key = t.status
    where t.project_slug = 'retours-utilisateurs' and not s.closed
      and left(t.title, char_length(p_group)) = p_group
    order by t.id desc
    limit 1;
    if v_id is not null then
      insert into public.ticket_comments (ticket_id, author, body)
      values (v_id, 'Retour joueur', left(coalesce(nullif(btrim(p_description), ''), btrim(p_title)), 4000));
      return v_id;
    end if;
  end if;

  insert into public.tickets (project_slug, title, description, status, position)
  values ('retours-utilisateurs', left(btrim(p_title), 120), left(coalesce(p_description, ''), 4000), 'idea',
    (select coalesce(min(position), 0) - 1 from public.tickets where status = 'idea'))
  returning id into v_id;
  return v_id;
end
$$;

revoke all on function public.submit_user_feedback(text, text, text, text) from public, authenticated;
grant execute on function public.submit_user_feedback(text, text, text, text) to anon;
