-- updated_at を自動更新する関数
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- trips
drop trigger if exists set_updated_at_trips on public.trips;
create trigger set_updated_at_trips
before update on public.trips
for each row
execute function public.set_updated_at();

-- pins
drop trigger if exists set_updated_at_pins on public.pins;
create trigger set_updated_at_pins
before update on public.pins
for each row
execute function public.set_updated_at();

-- subscriptions
drop trigger if exists set_updated_at_subscriptions on public.subscriptions;
create trigger set_updated_at_subscriptions
before update on public.subscriptions
for each row
execute function public.set_updated_at();
