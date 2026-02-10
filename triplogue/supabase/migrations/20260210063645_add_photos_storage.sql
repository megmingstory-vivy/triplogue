-- 1) photos テーブル（1 pin = 1 photo を想定）
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  pin_id uuid not null unique references public.pins(id) on delete cascade,

  bucket text not null default 'photos',
  storage_path text not null, -- 例: userId/tripId/pinId.jpg

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists photos_pin_id_idx on public.photos(pin_id);

-- 2) updated_at トリガー（photosにも付ける）
drop trigger if exists set_updated_at_photos on public.photos;
create trigger set_updated_at_photos
before update on public.photos
for each row
execute function public.set_updated_at();

-- 3) Storage bucket を作る（無ければ）
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;
