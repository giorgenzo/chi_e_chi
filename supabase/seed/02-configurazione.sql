-- Generato da scripts/genera-seed-sql.ts (npm run genera-seed): non modificare a mano.
-- Tabelle comuni a tutte le organizzazioni.

insert into public.paesi (id, nome, ordine) values
  ('it', 'Italia', 1),
  ('ch', 'Svizzera', 2),
  ('li', 'Liechtenstein', 3);

insert into public.competizioni (id, paese_id, nome, livello, squadra_giovanile_principale, squadre_giovanili, zone) values
  ('serie-a', 'it', 'Serie A', 1, 'Primavera', array['Primavera', 'U18', 'U17', 'U16', 'U15']::text[], '[{"tipo":"retrocessione","da":18,"a":20}]'::jsonb),
  ('serie-d', 'it', 'Serie D', 4, 'Juniores Nazionale U19', array['Juniores Nazionale U19', 'Allievi Regionali U17', 'Giovanissimi Regionali U15']::text[], '[]'::jsonb),
  ('super-league', 'ch', 'Super League', 1, 'U21', array['U21', 'U19', 'U18', 'U17', 'U16']::text[], '[{"tipo":"salvezza","da":11,"a":11,"etichetta":"Spareggio"},{"tipo":"retrocessione","da":12,"a":12}]'::jsonb);

insert into public.gironi (competizione_id, id, nome, incluso, zone) values
  ('serie-d', 'A', 'Girone A', true, '[{"tipo":"promozione","da":1,"a":1},{"tipo":"playoff","da":2,"a":5},{"tipo":"salvezza","da":13,"a":16,"etichetta":"Playout"},{"tipo":"retrocessione","da":17,"a":18}]'::jsonb),
  ('serie-d', 'B', 'Girone B', false, null),
  ('serie-d', 'C', 'Girone C', false, null),
  ('serie-d', 'D', 'Girone D', false, null),
  ('serie-d', 'E', 'Girone E', false, null),
  ('serie-d', 'F', 'Girone F', false, null),
  ('serie-d', 'G', 'Girone G', false, null),
  ('serie-d', 'H', 'Girone H', false, null),
  ('serie-d', 'I', 'Girone I', false, null);

insert into public.ruoli (id, nome, area, multiplo, ordine, competizioni, fuori_standard, in_riga_di, con_qualifica) values
  ('presidente', 'Presidente', 'prima-squadra', false, 1, null, false, null, false),
  ('co-presidente', 'Co-presidente', 'prima-squadra', true, 2, null, true, 'presidente', false),
  ('patron', 'Patron', 'prima-squadra', false, 3, null, true, 'presidente', false),
  ('direttore-generale', 'Direttore generale', 'prima-squadra', false, 4, null, true, null, false),
  ('amministratore-delegato', 'Amministratore delegato / CEO', 'prima-squadra', false, 5, null, true, null, false),
  ('direttore-operativo', 'Direttore operativo', 'prima-squadra', false, 6, null, true, null, false),
  ('direttore-sportivo', 'Direttore sportivo', 'prima-squadra', false, 7, null, false, null, false),
  ('scouting-prima-squadra', 'Scouting', 'prima-squadra', true, 8, null, false, null, false),
  ('allenatore', 'Allenatore prima squadra', 'prima-squadra', false, 9, null, false, null, false),
  ('responsabile-settore-giovanile', 'Responsabile settore giovanile', 'settore-giovanile', false, 1, null, false, null, false),
  ('coordinatore-settore-giovanile', 'Coordinatore settore giovanile', 'settore-giovanile', false, 2, null, true, null, false),
  ('capo-scouting', 'Capo scouting', 'settore-giovanile', false, 3, null, true, null, true),
  ('scouting-settore-giovanile', 'Scouting', 'settore-giovanile', true, 4, null, false, null, true),
  ('allenatore-giovanile', 'Allenatore {squadraGiovanile}', 'settore-giovanile', false, 5, null, false, null, false),
  ('allenatore-altra-squadra-giovanile', 'Allenatore squadra giovanile', 'settore-giovanile', true, 6, null, true, null, true);
