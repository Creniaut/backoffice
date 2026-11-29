create table public.ticket_comments (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.tickets (id) on delete cascade,
  author text not null default public.current_actor(),
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  created_at timestamptz not null default now()
);

create index ticket_comments_ticket_idx on public.ticket_comments (ticket_id, created_at);

alter table public.ticket_comments enable row level security;

revoke all on public.ticket_comments from anon;
revoke all on public.ticket_comments from authenticated;
grant select, insert, delete on public.ticket_comments to authenticated;

create policy ticket_comments_select on public.ticket_comments
  for select to authenticated using (public.is_member());
create policy ticket_comments_insert on public.ticket_comments
  for insert to authenticated
  with check (public.is_member() and author = public.current_actor());
create policy ticket_comments_delete on public.ticket_comments
  for delete to authenticated
  using (public.is_member() and author = public.current_actor());
