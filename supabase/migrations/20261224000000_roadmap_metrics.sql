create table public.roadmap_metrics (
  metric text not null check (metric ~ '^[a-z0-9-]+$'),
  day date not null,
  value numeric not null check (value >= 0),
  created_at timestamptz not null default now(),
  primary key (metric, day)
);

alter table public.roadmap_metrics enable row level security;

revoke all on public.roadmap_metrics from anon;
revoke all on public.roadmap_metrics from authenticated;
grant select on public.roadmap_metrics to authenticated;

create policy roadmap_metrics_select on public.roadmap_metrics
  for select to authenticated using (public.is_member());
