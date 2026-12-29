-- Generato da scripts/genera-seed-sql.ts (npm run genera-seed): non modificare a mano.
-- Tabelle comuni a tutte le organizzazioni.

insert into public.paesi (id, nome, ordine) values
  ('de', 'Germania', 4),
  ('en', 'Inghilterra', 5),
  ('es', 'Spagna', 6),
  ('fr', 'Francia', 7),
  ('nl', 'Paesi Bassi', 8),
  ('be', 'Belgio', 9),
  ('pt', 'Portogallo', 10),
  ('at', 'Austria', 11),
  ('mc', 'Principato di Monaco', 12)
on conflict do nothing;

insert into public.competizioni (id, paese_id, nome, livello, squadra_giovanile_principale, squadre_giovanili, zone) values
  ('bundesliga-germania', 'de', 'Bundesliga', 1, 'U19', array['U23', 'U21', 'U20', 'U19', 'U18', 'U17', 'U16', 'U15', 'U14', 'U13']::text[], '[]'::jsonb),
  ('premier-league', 'en', 'Premier League', 1, 'U19', array['U23', 'U21', 'U20', 'U19', 'U18', 'U17', 'U16', 'U15', 'U14', 'U13']::text[], '[]'::jsonb),
  ('laliga', 'es', 'LaLiga', 1, 'U19', array['U23', 'U21', 'U20', 'U19', 'U18', 'U17', 'U16', 'U15', 'U14', 'U13']::text[], '[]'::jsonb),
  ('ligue-1', 'fr', 'Ligue 1', 1, 'U19', array['U23', 'U21', 'U20', 'U19', 'U18', 'U17', 'U16', 'U15', 'U14', 'U13']::text[], '[]'::jsonb),
  ('eredivisie', 'nl', 'Eredivisie', 1, 'U19', array['U23', 'U21', 'U20', 'U19', 'U18', 'U17', 'U16', 'U15', 'U14', 'U13']::text[], '[]'::jsonb),
  ('pro-league', 'be', 'Pro League', 1, 'U19', array['U23', 'U21', 'U20', 'U19', 'U18', 'U17', 'U16', 'U15', 'U14', 'U13']::text[], '[]'::jsonb),
  ('primeira-liga', 'pt', 'Primeira Liga', 1, 'U19', array['U23', 'U21', 'U20', 'U19', 'U18', 'U17', 'U16', 'U15', 'U14', 'U13']::text[], '[]'::jsonb),
  ('bundesliga-austria', 'at', 'Bundesliga', 1, 'U19', array['U23', 'U21', 'U20', 'U19', 'U18', 'U17', 'U16', 'U15', 'U14', 'U13']::text[], '[]'::jsonb)
on conflict do nothing;
