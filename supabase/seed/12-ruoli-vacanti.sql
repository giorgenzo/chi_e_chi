-- Generato da scripts/genera-seed-sql.ts (npm run genera-seed): non modificare a mano.
-- Dati inventati della demo (i nomi dei club sono veri).

insert into public.ruoli_vacanti (organizzazione_id, id, club_id, ruolo_id, stagione, fonte_id, verificato_il, nota, dal) values
  ('org-demo', 'vac-01', 'millesimo', 'direttore-sportivo', '2026-27', 'f-com-001', '2026-12-06', 'Dimissioni, nessun sostituto annunciato', '2026-08-20'),
  ('org-demo', 'vac-02', 'imperia', 'direttore-sportivo', '2026-27', 'f-com-002', '2026-12-09', 'Dimissioni, nessun sostituto annunciato', '2026-11-09'),
  ('org-demo', 'vac-03', 'celle-varazze', 'direttore-sportivo', '2026-27', 'f-com-003', '2026-12-10', 'Dimissioni, nessun sostituto annunciato', '2026-08-26'),
  ('org-demo', 'vac-04', 'borgosesia', 'direttore-sportivo', '2026-27', 'f-com-018', '2026-12-11', 'Dimissioni, nessun sostituto annunciato', '2026-12-11'),
  ('org-demo', 'vac-05', 'cagliari', 'amministratore-delegato', '2026-27', 'f-com-024', '2026-12-10', 'Dimissioni, nessun sostituto annunciato', '2026-12-04'),
  ('org-demo', 'vac-06', 'grasshopper', 'direttore-generale', '2026-27', 'f-com-031', '2026-11-28', 'Dimissioni, nessun sostituto annunciato', '2026-11-28');
