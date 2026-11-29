alter type public.ticket_status add value if not exists 'blocked' before 'done';
alter type public.ticket_status add value if not exists 'review' before 'done';
