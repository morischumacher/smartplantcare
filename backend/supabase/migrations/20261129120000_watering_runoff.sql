-- "Lief unten raus": water ran out of the bottom of the pot into the saucer. The logged amount is
-- then more than the soil took up, so such a watering does not count for ml-per-point learning;
-- its peak moisture marks how full this pot can get (the app fills to just below it).
alter table waterings add column runoff boolean not null default false;
