-- Generato da scripts/genera-seed-sql.ts (npm run genera-seed): non modificare a mano.
-- ATTENZIONE: non è additivo. Modifica righe già nel database: i gironi B-I di Serie D, seminati
-- come non inclusi e senza zone. Senza questo file i loro club entrano ma i gironi restano chiusi.
-- Cambia solo i gironi ancora non inclusi.

update public.gironi set incluso = true, zone = '[{"tipo":"promozione","da":1,"a":1},{"tipo":"playoff","da":2,"a":5},{"tipo":"salvezza","da":13,"a":16,"etichetta":"Playout"},{"tipo":"retrocessione","da":17,"a":18}]'::jsonb
  where competizione_id = 'serie-d' and id = 'B' and not incluso;
update public.gironi set incluso = true, zone = '[{"tipo":"promozione","da":1,"a":1},{"tipo":"playoff","da":2,"a":5},{"tipo":"salvezza","da":13,"a":16,"etichetta":"Playout"},{"tipo":"retrocessione","da":17,"a":18}]'::jsonb
  where competizione_id = 'serie-d' and id = 'C' and not incluso;
update public.gironi set incluso = true, zone = '[{"tipo":"promozione","da":1,"a":1},{"tipo":"playoff","da":2,"a":5},{"tipo":"salvezza","da":13,"a":16,"etichetta":"Playout"},{"tipo":"retrocessione","da":17,"a":18}]'::jsonb
  where competizione_id = 'serie-d' and id = 'D' and not incluso;
update public.gironi set incluso = true, zone = '[{"tipo":"promozione","da":1,"a":1},{"tipo":"playoff","da":2,"a":5},{"tipo":"salvezza","da":13,"a":16,"etichetta":"Playout"},{"tipo":"retrocessione","da":17,"a":18}]'::jsonb
  where competizione_id = 'serie-d' and id = 'E' and not incluso;
update public.gironi set incluso = true, zone = '[{"tipo":"promozione","da":1,"a":1},{"tipo":"playoff","da":2,"a":5},{"tipo":"salvezza","da":13,"a":16,"etichetta":"Playout"},{"tipo":"retrocessione","da":17,"a":18}]'::jsonb
  where competizione_id = 'serie-d' and id = 'F' and not incluso;
update public.gironi set incluso = true, zone = '[{"tipo":"promozione","da":1,"a":1},{"tipo":"playoff","da":2,"a":5},{"tipo":"salvezza","da":13,"a":16,"etichetta":"Playout"},{"tipo":"retrocessione","da":17,"a":18}]'::jsonb
  where competizione_id = 'serie-d' and id = 'G' and not incluso;
update public.gironi set incluso = true, zone = '[{"tipo":"promozione","da":1,"a":1},{"tipo":"playoff","da":2,"a":5},{"tipo":"salvezza","da":13,"a":16,"etichetta":"Playout"},{"tipo":"retrocessione","da":17,"a":18}]'::jsonb
  where competizione_id = 'serie-d' and id = 'H' and not incluso;
update public.gironi set incluso = true, zone = '[{"tipo":"promozione","da":1,"a":1},{"tipo":"playoff","da":2,"a":5},{"tipo":"salvezza","da":13,"a":16,"etichetta":"Playout"},{"tipo":"retrocessione","da":17,"a":18}]'::jsonb
  where competizione_id = 'serie-d' and id = 'I' and not incluso;
