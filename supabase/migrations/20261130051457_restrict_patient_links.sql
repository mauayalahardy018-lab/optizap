begin;

-- Preserve existing links. Only administrators may establish or change ownership.
create function private.guard_patient_link() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.profile_id is not distinct from old.profile_id then
    return new;
  end if;
  if tg_op = 'INSERT' and new.profile_id is null then
    return new;
  end if;
  if current_user = 'authenticated' and private.current_role() is distinct from 'admin' then
    raise exception 'Administrator required for patient linkage' using errcode = '42501';
  end if;
  if new.profile_id is not null and not exists (
    select 1 from public.profiles where id = new.profile_id and role = 'cliente'
  ) then
    raise exception 'Expected a client account' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_patient_link() from public, anon, authenticated;
create trigger patients_guard_link before insert or update of profile_id on public.patients
for each row execute function private.guard_patient_link();

alter policy clinical_read on public.clinical_records using (
  (select private.current_role()) in ('admin','optometrista') or
  ((select private.current_role()) = 'cliente' and exists (
    select 1 from public.patients p where p.id = patient_id and p.profile_id = (select auth.uid())
  ))
);
commit;
