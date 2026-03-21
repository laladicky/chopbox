begin;

alter table public.profiles
  add column if not exists username text;

update public.profiles
set phone = nullif(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), ''),
    username = case
      when username is null then null
      else lower(username)
    end;

alter table public.profiles
  drop constraint if exists profiles_username_format_check;

alter table public.profiles
  add constraint profiles_username_format_check
  check (
    username is null
    or username ~ '^[a-z0-9_]{3,20}$'
  );

create or replace function public.normalize_profile_identity()
returns trigger
language plpgsql
as $$
begin
  if new.phone is not null then
    new.phone := nullif(regexp_replace(new.phone, '\D', '', 'g'), '');
  end if;

  if new.username is not null then
    new.username := lower(new.username);
  end if;

  return new;
end;
$$;

drop trigger if exists normalize_profile_identity on public.profiles;
create trigger normalize_profile_identity
before insert or update on public.profiles
for each row
execute function public.normalize_profile_identity();

create unique index if not exists profiles_phone_unique
on public.profiles (phone)
where phone is not null;

create unique index if not exists profiles_username_unique
on public.profiles (username)
where username is not null;

commit;
