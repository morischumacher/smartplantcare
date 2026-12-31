-- The history belongs to the plant, not to the sensor.
--
-- So far a plant's history was "everything its current sensor ever measured": move the sensor and the
-- history moves along. Now each assignment has a period, and a reading counts for the plant the sensor
-- was assigned to at that time. Additive only: no reading, watering or link is changed or deleted.

create table sensor_assignments (
  id          uuid primary key default gen_random_uuid(),
  plant_id    uuid not null references plants (id) on delete cascade,
  sensor_id   uuid not null references sensors (id) on delete cascade,
  started_at  timestamptz not null default now(),
  ended_at    timestamptz,                       -- null = still in this pot
  check (ended_at is null or ended_at >= started_at)
);
create unique index sensor_assignments_open on sensor_assignments (plant_id, sensor_id) where ended_at is null;
create index on sensor_assignments (plant_id, started_at desc);
create index on sensor_assignments (sensor_id);

alter table sensor_assignments enable row level security;
-- read only: the triggers below keep it in step with plant_sensors
create policy "owner reads" on sensor_assignments for select to authenticated using ((select private.is_owner()));
revoke all on sensor_assignments from anon, authenticated;
grant select on sensor_assignments to authenticated;
grant all on sensor_assignments to service_role;

-- Existing links: when each one began was never stored. The day the plant was added is the best
-- start there is: before it nothing can be hers. A sensor that moved earlier keeps its old readings here.
insert into sensor_assignments (plant_id, sensor_id, started_at)
select ps.plant_id, ps.sensor_id, p.created_at
from plant_sensors ps join plants p on p.id = ps.plant_id;

-- plant_sensors stays the list of what is plugged in now; adding and removing a link (all the app does)
-- writes the history.
create function private.sensor_assigned() returns trigger
language plpgsql security definer set search_path = '' as $$
declare again uuid;
begin
  -- Saving the plant form removes and re-adds its links, and a wrong tap gets corrected: the same sensor
  -- back in the same plant within the hour continues, unless another plant had it in between.
  select a.id into again
  from public.sensor_assignments a
  where a.plant_id = new.plant_id and a.sensor_id = new.sensor_id and a.ended_at >= now() - interval '1 hour'
    and not exists (
      select 1 from public.sensor_assignments o
      where o.sensor_id = a.sensor_id and o.plant_id <> a.plant_id and coalesce(o.ended_at, 'infinity') > a.ended_at
    )
  order by a.ended_at desc limit 1;
  if again is not null then
    update public.sensor_assignments set ended_at = null where id = again;
  else
    insert into public.sensor_assignments (plant_id, sensor_id) values (new.plant_id, new.sensor_id)
    on conflict do nothing;
  end if;
  return null;
end $$;

create function private.sensor_unassigned() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- shorter than ten minutes: a wrong tap, not a stay
  delete from public.sensor_assignments
  where plant_id = old.plant_id and sensor_id = old.sensor_id and ended_at is null and started_at > now() - interval '10 minutes';
  update public.sensor_assignments set ended_at = now()
  where plant_id = old.plant_id and sensor_id = old.sensor_id and ended_at is null;
  return null;
end $$;
revoke all on function private.sensor_assigned(), private.sensor_unassigned() from public, anon, authenticated;

create trigger sensor_assigned after insert on plant_sensors
  for each row execute function private.sensor_assigned();
create trigger sensor_unassigned after delete on plant_sensors
  for each row execute function private.sensor_unassigned();

-- Same answer as before, but only readings from the time the sensor was in this pot.
create or replace function plant_hourly(p_plant_id uuid, p_since timestamptz)
returns jsonb
language sql stable security invoker
set search_path = public
as $$
  select coalesce(jsonb_agg(h order by h.hour), '[]'::jsonb)
  from (
    select date_trunc('hour', r.ts) as hour,
           round(avg(r.moisture), 1) as moisture,
           round(avg(r.temperature), 1) as temperature,
           round(avg(r.light)) as light,
           round(avg(r.conductivity)) as conductivity
    from sensor_assignments a
    join readings r on r.sensor_id = a.sensor_id and r.ts >= a.started_at and r.ts < coalesce(a.ended_at, 'infinity')
    where a.plant_id = p_plant_id
      and r.ts >= p_since
    group by 1
  ) h;
$$;

-- Moisture over months for the history strip: [[unix seconds, %], …], one value per p_hours.
create function plant_history(p_plant_id uuid, p_since timestamptz, p_hours int default 6)
returns jsonb
language sql stable security invoker
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_array(extract(epoch from h.t)::bigint, h.moisture) order by h.t), '[]'::jsonb)
  from (
    select date_bin(make_interval(hours => greatest(1, least(168, p_hours))), r.ts, timestamptz '2000-01-01 00:00:00+00') as t,
           round(avg(r.moisture), 1) as moisture
    from sensor_assignments a
    join readings r on r.sensor_id = a.sensor_id and r.ts >= a.started_at and r.ts < coalesce(a.ended_at, 'infinity')
    where a.plant_id = p_plant_id
      and r.ts >= p_since
      and r.moisture is not null
    group by 1
  ) h;
$$;
revoke all on function plant_history(uuid, timestamptz, int) from public, anon;
grant execute on function plant_history(uuid, timestamptz, int) to authenticated, service_role;

-- "That was no watering": a rise the user has rejected, so the app stops asking about it.
create table dismissed_waterings (
  plant_id    uuid not null references plants (id) on delete cascade,
  ts          timestamptz not null,              -- time of the detected rise
  created_at  timestamptz not null default now(),
  primary key (plant_id, ts)
);
alter table dismissed_waterings enable row level security;
create policy "owner full access" on dismissed_waterings for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
revoke all on dismissed_waterings from anon;
grant all on dismissed_waterings to authenticated, service_role;
