-- 1) RLS を有効化
alter table public.trips enable row level security;
alter table public.pins enable row level security;
alter table public.subscriptions enable row level security;

-- 2) 既存ポリシーがあったら消す（再実行に強くする）
drop policy if exists "trips_select_own" on public.trips;
drop policy if exists "trips_insert_own" on public.trips;
drop policy if exists "trips_update_own" on public.trips;
drop policy if exists "trips_delete_own" on public.trips;

drop policy if exists "pins_select_own" on public.pins;
drop policy if exists "pins_insert_own" on public.pins;
drop policy if exists "pins_update_own" on public.pins;
drop policy if exists "pins_delete_own" on public.pins;

drop policy if exists "subscriptions_select_own" on public.subscriptions;
drop policy if exists "subscriptions_insert_own" on public.subscriptions;
drop policy if exists "subscriptions_update_own" on public.subscriptions;
drop policy if exists "subscriptions_delete_own" on public.subscriptions;

-- 3) trips：自分の行だけ
create policy "trips_select_own"
on public.trips for select
to authenticated
using (user_id = auth.uid());

create policy "trips_insert_own"
on public.trips for insert
to authenticated
with check (user_id = auth.uid());

create policy "trips_update_own"
on public.trips for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "trips_delete_own"
on public.trips for delete
to authenticated
using (user_id = auth.uid());

-- 4) pins：紐づく trip の owner が自分ならOK
create policy "pins_select_own"
on public.pins for select
to authenticated
using (
  exists (
    select 1
    from public.trips t
    where t.id = pins.trip_id
      and t.user_id = auth.uid()
  )
);

create policy "pins_insert_own"
on public.pins for insert
to authenticated
with check (
  exists (
    select 1
    from public.trips t
    where t.id = pins.trip_id
      and t.user_id = auth.uid()
  )
);

create policy "pins_update_own"
on public.pins for update
to authenticated
using (
  exists (
    select 1
    from public.trips t
    where t.id = pins.trip_id
      and t.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.trips t
    where t.id = pins.trip_id
      and t.user_id = auth.uid()
  )
);

create policy "pins_delete_own"
on public.pins for delete
to authenticated
using (
  exists (
    select 1
    from public.trips t
    where t.id = pins.trip_id
      and t.user_id = auth.uid()
  )
);

-- 5) subscriptions：自分の行だけ
create policy "subscriptions_select_own"
on public.subscriptions for select
to authenticated
using (user_id = auth.uid());

create policy "subscriptions_insert_own"
on public.subscriptions for insert
to authenticated
with check (user_id = auth.uid());

create policy "subscriptions_update_own"
on public.subscriptions for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "subscriptions_delete_own"
on public.subscriptions for delete
to authenticated
using (user_id = auth.uid());
