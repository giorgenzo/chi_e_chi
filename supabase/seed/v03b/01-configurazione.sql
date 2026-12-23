-- Generato da scripts/genera-seed-sql.ts (npm run genera-seed): non modificare a mano.
-- Tabelle comuni a tutte le organizzazioni.

insert into public.competizioni (id, paese_id, nome, livello, squadra_giovanile_principale, squadre_giovanili, zone) values
  ('serie-b', 'it', 'Serie B', 2, 'Primavera', array['Primavera', 'U18', 'U17', 'U16', 'U15']::text[], '[{"tipo":"promozione","da":1,"a":2},{"tipo":"playoff","da":3,"a":8},{"tipo":"salvezza","da":16,"a":17,"etichetta":"Playout"},{"tipo":"retrocessione","da":18,"a":20}]'::jsonb),
  ('serie-c', 'it', 'Serie C', 3, 'Primavera', array['Primavera', 'U18', 'U17', 'U16', 'U15']::text[], '[{"tipo":"promozione","da":1,"a":1},{"tipo":"playoff","da":2,"a":10},{"tipo":"salvezza","da":16,"a":19,"etichetta":"Playout"},{"tipo":"retrocessione","da":20,"a":20}]'::jsonb)
on conflict do nothing;

insert into public.gironi (competizione_id, id, nome, incluso, zone) values
  ('serie-c', 'A', 'Girone A', true, null),
  ('serie-c', 'B', 'Girone B', true, null),
  ('serie-c', 'C', 'Girone C', true, null)
on conflict do nothing;
