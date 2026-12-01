-- Photo reminders came too often: every 14 days per plant plus extra requests. New default is
-- 30 days; plants still on the old default move along, custom intervals stay as they are.
alter table plants alter column photo_interval_days set default 30;
update plants set photo_interval_days = 30 where photo_interval_days = 14;
