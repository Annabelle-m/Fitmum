-- Une ligne par élément enregistré (séance, pesée, repas gardé, courses, réglages).
create table public.donnees (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cle text not null check (char_length(cle) between 1 and 64),
  valeur jsonb not null check (octet_length(valeur::text) <= 50000),
  modifie_le timestamptz not null default now(),
  primary key (user_id, cle)
);

-- Chaque personne connectée n'accède qu'à ses propres lignes. Sans compte : aucun accès.
alter table public.donnees enable row level security;

create policy "Chacun gère ses propres données" on public.donnees
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.donnees from anon, authenticated;
grant select, insert, update, delete on public.donnees to authenticated;

-- Supprime le compte de la personne connectée ; ses données partent avec (on delete cascade).
create function public.supprimer_mon_compte() returns void
  language sql security definer set search_path = ''
  as $$ delete from auth.users where id = (select auth.uid()) $$;

revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;
