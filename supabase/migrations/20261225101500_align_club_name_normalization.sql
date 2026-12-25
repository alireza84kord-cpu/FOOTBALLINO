-- Keep JavaScript preflight normalization and PostgreSQL's authoritative normalization aligned.
create or replace function public.footballino_normalize_club_name(p_name text)
returns text
language sql
immutable
parallel safe
set search_path=''
as $$
  select regexp_replace(
    replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(
      lower(btrim(coalesce(p_name,''))),
      'ي','ی'),'ى','ی'),'ك','ک'),'أ','ا'),'إ','ا'),'آ','ا'),'ٱ','ا'),
      'ة','ه'),'ۀ','ه'),'ھ','ه'),'ؤ','و'),'ئ','ی'),
    '[[:space:][:punct:][:symbol:][:digit:]۰-۹٠-٩‌‍]+','','g')
$$;

-- Abort instead of silently merging two existing club identities.
do $$
begin
  if exists (
    select public.footballino_normalize_club_name(name)
    from public.clubs
    group by public.footballino_normalize_club_name(name)
    having count(*) > 1
  ) then
    raise exception 'CLUB_NAME_NORMALIZATION_COLLISION';
  end if;
end
$$;

update public.clubs
set normalized_name=public.footballino_normalize_club_name(name)
where normalized_name is distinct from public.footballino_normalize_club_name(name);
