-- Vérifie le cloisonnement des comptes. Tout est annulé à la fin : aucune donnée ne reste.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@exemple.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@exemple.test');

do $$
declare n int;
begin
  set local role authenticated;

  -- A enregistre une pesée.
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
  insert into public.donnees (cle, valeur) values ('w-test', '{"kg": 80}');
  select count(*) into n from public.donnees;
  assert n = 1, 'A doit voir sa ligne';

  -- B ne peut ni lire, ni modifier, ni supprimer, ni écrire au nom de A.
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
  select count(*) into n from public.donnees;
  assert n = 0, 'B ne doit rien voir';
  update public.donnees set valeur = '{}';
  get diagnostics n = row_count;
  assert n = 0, 'B ne doit rien modifier';
  delete from public.donnees where cle = 'w-test';
  get diagnostics n = row_count;
  assert n = 0, 'B ne doit rien supprimer';
  begin
    insert into public.donnees (user_id, cle, valeur) values ('00000000-0000-4000-8000-00000000000a', 'pirate', '{}');
    raise exception 'B a écrit au nom de A';
  exception when insufficient_privilege then null;
  end;

  -- Sans compte, la lecture et la suppression de compte sont refusées.
  set local role anon;
  begin
    perform count(*) from public.donnees;
    raise exception 'Lecture possible sans compte';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.supprimer_mon_compte();
    raise exception 'Suppression possible sans compte';
  exception when insufficient_privilege then null;
  end;

  -- A supprime son compte : ses données partent aussi, B reste.
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
  perform public.supprimer_mon_compte();
  reset role;
  select count(*) into n from public.donnees;
  assert n = 0, 'Les données de A doivent être supprimées';
  select count(*) into n from auth.users where email in ('a@exemple.test', 'b@exemple.test');
  assert n = 1, 'Seul le compte de A doit être supprimé';
end $$;
rollback;
select 'accès vérifiés' as resultat;
