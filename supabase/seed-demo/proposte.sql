-- Proposte di cambio FINTE per provare la coda «Da approvare» (blocco 5), sui dati finti della semina.
-- Persone e fonti sono inventate; i club sono quelli della semina. Nessun dato reale.
--
-- Da eseguire UNA volta, dopo la semina (supabase/seed/) e la migrazione 0004, quando c'è almeno un Admin attivo
-- in `membri`: le proposte risultano create da lui. Si può rilanciare senza danni (stessi id: non duplica).
-- Cambia solo `proposte`: dopo, la riga «proposte» di supabase/seed/CONTROLLO.sql dà 7 righe e non più 0.
--
-- Cosa deve succedere dall'app, nell'ordine in cui compaiono (la più recente per prima):
--   1. uscita            Nicola Redaelli lascia l'Atalanta (DS)                      -> si approva
--   2. nuovo incarico    persona nuova, Direttore generale dell'Atalanta (sito)      -> si approva
--   3. ruolo vacante     Monza, allenatore: chi c'è lascia e il ruolo resta vacante  -> si approva (chiude l'incarico)
--   4. cambio di ruolo   Elena Belingheri: da Scouting a Direttore operativo        -> si approva
--   5. DA VERIFICARE     Brescia, Direttore generale, persona nuova                  -> Approva non c'è: «Conferma come…», poi si approva
--   6. CONFERMA INTERNA  Monza, Amministratore delegato, persona nuova               -> si approva (fonte senza indirizzo)
--   7. DEVE FALLIRE      Monza, Presidente: il ruolo è già occupato                  -> errore «Il ruolo è già occupato…»

insert into public.proposte (organizzazione_id, id, tipo, contenuto, fonte, attendibilita, creata_da, creata_il)
select 'org-demo', v.id::uuid, v.tipo, v.contenuto::jsonb, v.fonte::jsonb, v.attendibilita,
  (select m.utente_id from public.membri m
    where m.organizzazione_id = 'org-demo' and m.ruolo = 'admin' and m.stato = 'attivo'
    order by m.invitato_il limit 1),
  now() - v.fa
from (values
  ('00000000-0000-4000-8000-0000000d0001', 'uscita',
    '{"prima": {"incaricoId": "inc-0022"}, "dopo": {"fine": "2026-12-10"}}',
    '{"tipo": "comunicato", "nome": "Comunicato Atalanta, 10/12", "url": "atalanta.example/comunicati/2026-12-10"}',
    'alta', interval '1 hour'),
  ('00000000-0000-4000-8000-0000000d0002', 'nuovo-incarico',
    '{"prima": null, "dopo": {"persona": {"nome": "Leonardo", "cognome": "Bressanelli", "nazionalita": "Italia"},
      "clubId": "atalanta", "ruoloId": "direttore-generale", "dalla": "2026-27", "inizio": "2026-12-12"}}',
    '{"tipo": "sito-ufficiale", "nome": "Sito ufficiale Atalanta", "url": "atalanta.example/societa/organigramma"}',
    'alta', interval '2 hours'),
  ('00000000-0000-4000-8000-0000000d0003', 'ruolo-vacante',
    '{"prima": {"incaricoId": "inc-0105"}, "dopo": {"clubId": "monza", "ruoloId": "allenatore", "stagione": "2026-27",
      "dal": "2026-12-12", "nota": "Esonero, sostituto non ancora annunciato"}}',
    '{"tipo": "articolo", "nome": "Articolo sull''esonero a Monza", "url": "giornale.example/monza/esonero"}',
    'media', interval '3 hours'),
  ('00000000-0000-4000-8000-0000000d0004', 'cambio-ruolo',
    '{"prima": {"incaricoId": "inc-0041"}, "dopo": {"ruoloId": "direttore-operativo", "dalla": "2026-27", "inizio": "2026-12-11"}}',
    '{"tipo": "articolo", "nome": "Articolo sulla nuova struttura dell''Atalanta", "url": "giornale.example/atalanta/struttura"}',
    'media', interval '4 hours'),
  ('00000000-0000-4000-8000-0000000d0005', 'nuovo-incarico',
    '{"prima": null, "dopo": {"persona": {"nome": "Matteo", "cognome": "Cassinari", "nazionalita": "Italia"},
      "clubId": "brescia", "ruoloId": "direttore-generale", "dalla": "2026-27", "inizio": "2026-12-09"}}',
    '{"tipo": "articolo", "nome": "Indiscrezione su Brescia", "url": "giornale.example/brescia/indiscrezione"}',
    'da-verificare', interval '5 hours'),
  ('00000000-0000-4000-8000-0000000d0006', 'nuovo-incarico',
    '{"prima": null, "dopo": {"persona": {"nome": "Paola", "cognome": "Ghezzi", "nazionalita": "Italia"},
      "clubId": "monza", "ruoloId": "amministratore-delegato", "dalla": "2026-27"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', interval '6 hours'),
  ('00000000-0000-4000-8000-0000000d0007', 'nuovo-incarico',
    '{"prima": null, "dopo": {"persona": {"nome": "Stefano", "cognome": "Tavecchio"},
      "clubId": "monza", "ruoloId": "presidente", "dalla": "2026-27", "inizio": "2026-12-08"}}',
    '{"tipo": "comunicato", "nome": "Comunicato Monza, 08/12", "url": "monza.example/comunicati/2026-12-08"}',
    'alta', interval '7 hours')
) as v(id, tipo, contenuto, fonte, attendibilita, fa)
on conflict (organizzazione_id, id) do nothing;
