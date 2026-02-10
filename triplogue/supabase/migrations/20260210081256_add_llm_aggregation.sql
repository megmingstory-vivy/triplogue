-- =========================================================
-- 1) pins の時刻フィールドを整える（trip単位で再計算）
-- =========================================================
create or replace function public.refresh_pins_time_fields(p_trip_id uuid)
returns void
language sql
as $$
  with base as (
    select
      p.id,
      p.trip_id,
      -- pin_occurred_at の材料：occurred_at があれば優先、なければ created_at
      coalesce(p.occurred_at, p.created_at) as inferred_time
    from public.pins p
    where p.trip_id = p_trip_id
  ),
  ranked as (
    select
      b.id,
      b.trip_id,
      b.inferred_time,
      -- 日付ごとに 1,2,3...（同日なら同じ day_index）
      dense_rank() over (partition by b.trip_id order by date(b.inferred_time)) as day_index,
      extract(hour from b.inferred_time) as hh
    from base b
  )
  update public.pins p
  set
    pin_occurred_at = r.inferred_time,
    day_index = r.day_index,
    time_bucket = case
      when r.hh >= 5  and r.hh < 11 then 'morning'
      when r.hh >= 11 and r.hh < 16 then 'afternoon'
      when r.hh >= 16 and r.hh < 20 then 'evening'
      else 'night'
    end
  from ranked r
  where p.id = r.id;
$$;

-- =========================================================
-- 2) LLMに渡しやすい VIEW（旅ごとに素材を整形）
-- =========================================================
create or replace view public.v_trip_llm_material as
select
  t.id as trip_id,
  t.user_id,
  p.id as pin_id,
  p.day_index,
  p.time_bucket,
  p.order_index,
  p.pin_occurred_at,
  p.lat,
  p.lng,
  p.one_liner,
  p.photo_url,
  ph.storage_path as photo_path
from public.trips t
join public.pins p on p.trip_id = t.id
left join public.photos ph on ph.pin_id = p.id;

-- =========================================================
-- 3) pinsが変わったら trips.last_material_at を更新（再生成判定）
-- =========================================================
create or replace function public.touch_trip_last_material_at()
returns trigger
language plpgsql
as $$
begin
  update public.trips
  set last_material_at = now()
  where id = coalesce(new.trip_id, old.trip_id);

  return coalesce(new, old);
end;
$$;

drop trigger if exists touch_trip_on_pins_change on public.pins;
create trigger touch_trip_on_pins_change
after insert or update or delete on public.pins
for each row
execute function public.touch_trip_last_material_at();
