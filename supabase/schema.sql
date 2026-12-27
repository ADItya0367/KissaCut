create table profiles(id uuid primary key references auth.users on delete cascade,
 plan text not null default 'free' check(plan in('free','boost','max')), credits int not null default 150 check(credits>=0));
create table channels(id bigint generated always as identity primary key,
 user_id uuid not null default auth.uid() references profiles on delete cascade,
 handle text not null check(handle ~ '^@[^ ,/]{3,60}$'), unique(user_id,handle));
create table credit_ledger(id bigint generated always as identity primary key,
 user_id uuid not null references profiles on delete cascade, action text not null, delta int not null, created_at timestamptz not null default now());
alter table profiles enable row level security;
alter table channels enable row level security;
alter table credit_ledger enable row level security;
create policy own_profile on profiles for select using(id=auth.uid());
create policy own_channels on channels for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy own_ledger on credit_ledger for select using(user_id=auth.uid());

create function new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id) values(new.id); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();
-- backfill accounts made before this script ran
insert into profiles(id) select id from auth.users;

create function channel_limit() returns trigger language plpgsql security definer set search_path=public as $$
declare p text;
begin select plan into p from profiles where id=new.user_id for update;
 if (select count(*) from channels where user_id=new.user_id) >= case p when 'free' then 3 else 20 end
 then raise exception 'Channel limit reached for your plan'; end if; return new; end $$;
create trigger limit_channels before insert or update of user_id on channels for each row execute function channel_limit();

-- prices live here, so the browser cannot choose them
create function spend_credits(act text) returns int language plpgsql security definer set search_path=public as $$
declare cost int; p text; left_ int;
begin
 cost := case act when 'coach_standard' then 10 when 'coach_deep' then 25 when 'coach_max' then 35 when 'thumbnail' then 22 end;
 if cost is null then raise exception 'Unknown action'; end if;
 select plan into p from profiles where id=auth.uid();
 if (p='free' and act<>'coach_standard') or (p='boost' and act='coach_max') then raise exception 'Upgrade needed'; end if;
 update profiles set credits=credits-cost where id=auth.uid() and credits>=cost returning credits into left_;
 if left_ is null then raise exception 'Not enough credits'; end if;
 insert into credit_ledger(user_id,action,delta) values(auth.uid(),act,-cost);
 return left_;
end $$;
revoke execute on function spend_credits(text) from public, anon;
grant execute on function spend_credits(text) to authenticated;
