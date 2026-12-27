create or replace function spend_credits(act text) returns int language plpgsql security definer set search_path=public as $$
declare cost int; p text; left_ int;
begin
 cost := case act when 'coach_standard' then 10 when 'coach_deep' then 25 when 'coach_max' then 35 when 'thumbnail' then 22 when 'titles' then 5 end;
 if cost is null then raise exception 'Unknown action'; end if;
 select plan into p from profiles where id=auth.uid();
 if (p='free' and act not in('coach_standard','titles')) or (p='boost' and act='coach_max') then raise exception 'Upgrade needed'; end if;
 update profiles set credits=credits-cost where id=auth.uid() and credits>=cost returning credits into left_;
 if left_ is null then raise exception 'Not enough credits'; end if;
 insert into credit_ledger(user_id,action,delta) values(auth.uid(),act,-cost);
 return left_;
end $$;
revoke execute on function spend_credits(text) from public, anon;
grant execute on function spend_credits(text) to authenticated;
