-- Size of the watering can in ml, optional: null = no can, the app only shows ml.
alter table care_settings add column can_ml integer check (can_ml between 200 and 20000);
