-- =========================================
-- subscriptions: RLS + policies
-- =========================================

-- 1) 1ユーザー1行に固定（なければ追加）
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_user_id_unique'
  ) then
    alter table public.subscriptions
      add constraint subscriptions_user_id_unique unique (user_id);
  end if;
end $$;

-- 2) RLSを有効化
alter table public.subscriptions enable row level security;

-- 3) 自分だけ読める（SELECT）
drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own"
on public.subscriptions
for select
to authenticated
using (auth.uid() = user_id);

-- 4) ユーザーは書けない（INSERT/UPDATE/DELETE）
drop policy if exists "subscriptions_insert_none" on public.subscriptions;
create policy "subscriptions_insert_none"
on public.subscriptions
for insert
to authenticated
with check (false);

drop policy if exists "subscriptions_update_none" on public.subscriptions;
create policy "subscriptions_update_none"
on public.subscriptions
for update
to authenticated
using (false);

drop policy if exists "subscriptions_delete_none" on public.subscriptions;
create policy "subscriptions_delete_none"
on public.subscriptions
for delete
to authenticated
using (false);
