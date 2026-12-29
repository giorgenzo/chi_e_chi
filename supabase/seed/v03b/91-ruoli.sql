-- Generato da scripts/genera-seed-sql.ts (npm run genera-seed): non modificare a mano.
-- Dopo la migrazione 0005. Si può rilanciare: inserisce i ruoli che mancano; di quelli già presenti
-- cambia solo `ordine` e `area_predefinita`. Tabella comune a tutte le organizzazioni.

insert into public.ruoli (id, nome, area, multiplo, ordine, competizioni, fuori_standard, in_riga_di, con_qualifica, area_predefinita) values
  ('presidente', 'Presidente', 'prima-squadra', false, 1, null, false, null, false, null),
  ('co-presidente', 'Co-presidente', 'prima-squadra', true, 2, null, true, 'presidente', false, null),
  ('patron', 'Patron', 'prima-squadra', false, 3, null, true, 'presidente', false, null),
  ('direttore-generale', 'Direttore generale', 'prima-squadra', false, 4, null, true, null, false, null),
  ('amministratore-delegato', 'Amministratore delegato / CEO', 'prima-squadra', false, 5, null, true, null, false, null),
  ('direttore-operativo', 'Direttore operativo', 'prima-squadra', false, 6, null, true, null, false, null),
  ('direttore-area-tecnica', 'Direttore area tecnica', 'prima-squadra', true, 7, null, true, null, false, null),
  ('direttore-tecnico', 'Direttore tecnico', 'prima-squadra', true, 8, null, true, null, false, null),
  ('direttore-sportivo', 'Direttore sportivo', 'prima-squadra', false, 9, null, false, null, false, null),
  ('vice-direttore-sportivo', 'Vice direttore sportivo', 'prima-squadra', true, 10, null, true, null, false, null),
  ('responsabile-scouting-prima-squadra', 'Responsabile scouting prima squadra', 'prima-squadra', true, 11, null, true, null, false, null),
  ('capo-scouting-internazionale', 'Capo scouting internazionale', 'prima-squadra', true, 12, null, true, null, false, null),
  ('responsabile-scouting-area-italia', 'Responsabile scouting area Italia', 'prima-squadra', true, 13, null, true, null, false, 'Italia'),
  ('scout-area-italia', 'Scout area Italia', 'prima-squadra', true, 14, null, true, null, false, 'Italia'),
  ('scout-internazionale', 'Scout internazionale', 'prima-squadra', true, 15, null, true, null, false, null),
  ('scouting-prima-squadra', 'Scouting', 'prima-squadra', true, 16, null, false, null, false, null),
  ('responsabile-sviluppo-calciatori', 'Responsabile sviluppo calciatori', 'prima-squadra', true, 17, null, true, null, false, null),
  ('allenatore', 'Allenatore prima squadra', 'prima-squadra', false, 18, null, false, null, false, null),
  ('collaboratore-tecnico', 'Collaboratore tecnico', 'prima-squadra', true, 19, null, true, null, false, null),
  ('club-manager', 'Club Manager', 'prima-squadra', false, 20, null, true, null, false, null),
  ('direttore-academy', 'Direttore Academy', 'settore-giovanile', true, 1, null, true, null, false, null),
  ('direttore-sportivo-academy', 'Direttore sportivo Academy', 'settore-giovanile', true, 2, null, true, null, false, null),
  ('responsabile-settore-giovanile', 'Responsabile settore giovanile', 'settore-giovanile', false, 3, null, false, null, false, null),
  ('vice-responsabile-settore-giovanile', 'Vice responsabile settore giovanile', 'settore-giovanile', true, 4, null, true, null, false, null),
  ('coordinatore-settore-giovanile', 'Coordinatore settore giovanile', 'settore-giovanile', false, 5, null, true, null, false, null),
  ('coordinatore-scouting-giovanile', 'Coordinatore scouting giovanile', 'settore-giovanile', true, 6, null, true, null, true, null),
  ('capo-scouting', 'Capo scouting', 'settore-giovanile', false, 7, null, true, null, true, null),
  ('responsabile-scouting-giovanile-area-italia', 'Responsabile scouting giovanile area Italia', 'settore-giovanile', true, 8, null, true, null, true, 'Italia'),
  ('scouting-settore-giovanile', 'Scouting', 'settore-giovanile', true, 9, null, false, null, true, null),
  ('allenatore-giovanile', 'Allenatore {squadraGiovanile}', 'settore-giovanile', false, 10, null, false, null, false, null),
  ('allenatore-altra-squadra-giovanile', 'Allenatore squadra giovanile', 'settore-giovanile', true, 11, null, true, null, true, null)
on conflict (id) do update set ordine = excluded.ordine, area_predefinita = excluded.area_predefinita;
