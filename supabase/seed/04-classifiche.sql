-- Generato da scripts/genera-seed-sql.ts (npm run genera-seed): non modificare a mano.
-- Classifiche da Wikipedia in italiano, distribuite con licenza CC BY-SA 4.0
-- (https://creativecommons.org/licenses/by-sa/4.0/deed.it). Dati rielaborati.
-- I dati inventati stanno in altri file e non ricadono sotto questa licenza.
-- Serie A 2026-2027: https://it.wikipedia.org/w/index.php?title=Serie_A_2026-2027&oldid=153800679
-- Serie D 2026-2027 (gironi A-B-C): https://it.wikipedia.org/w/index.php?title=Serie_D_2026-2027_(gironi_A-B-C)&oldid=153785507
-- Super League 2026-2027: https://it.wikipedia.org/w/index.php?title=Super_League_2026-2027&oldid=153798208

insert into public.classifiche (organizzazione_id, id, competizione_id, stagione, girone_id, fonte, titolo, url, revid, data_versione, licenza, licenza_url, segnaposto) values
  ('org-demo', 'serie-a-2026-27', 'serie-a', '2026-27', null, 'Wikipedia in italiano', 'Serie A 2026-2027', 'https://it.wikipedia.org/w/index.php?title=Serie_A_2026-2027&oldid=153800679', 153800679, '2026-12-13', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/deed.it', false),
  ('org-demo', 'serie-d-2026-27-A', 'serie-d', '2026-27', 'A', 'Wikipedia in italiano', 'Serie D 2026-2027 (gironi A-B-C)', 'https://it.wikipedia.org/w/index.php?title=Serie_D_2026-2027_(gironi_A-B-C)&oldid=153785507', 153785507, '2026-12-11', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/deed.it', false),
  ('org-demo', 'super-league-2026-27', 'super-league', '2026-27', null, 'Wikipedia in italiano', 'Super League 2026-2027', 'https://it.wikipedia.org/w/index.php?title=Super_League_2026-2027&oldid=153798208', 153798208, '2026-12-12', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/deed.it', false);

insert into public.righe_classifica (organizzazione_id, classifica_id, club_id, posizione, punti, giocate) values
  ('org-demo', 'serie-a-2026-27', 'lazio', 1, 36, 14),
  ('org-demo', 'serie-a-2026-27', 'roma', 2, 33, 14),
  ('org-demo', 'serie-a-2026-27', 'inter', 3, 33, 14),
  ('org-demo', 'serie-a-2026-27', 'milan', 4, 33, 14),
  ('org-demo', 'serie-a-2026-27', 'como', 5, 32, 15),
  ('org-demo', 'serie-a-2026-27', 'frosinone', 6, 27, 15),
  ('org-demo', 'serie-a-2026-27', 'juventus', 7, 24, 14),
  ('org-demo', 'serie-a-2026-27', 'bologna', 8, 22, 15),
  ('org-demo', 'serie-a-2026-27', 'napoli', 9, 19, 14),
  ('org-demo', 'serie-a-2026-27', 'atalanta', 10, 19, 14),
  ('org-demo', 'serie-a-2026-27', 'genoa', 11, 17, 14),
  ('org-demo', 'serie-a-2026-27', 'cagliari', 12, 17, 15),
  ('org-demo', 'serie-a-2026-27', 'torino', 13, 15, 14),
  ('org-demo', 'serie-a-2026-27', 'monza', 14, 13, 14),
  ('org-demo', 'serie-a-2026-27', 'lecce', 15, 13, 15),
  ('org-demo', 'serie-a-2026-27', 'fiorentina', 16, 12, 14),
  ('org-demo', 'serie-a-2026-27', 'sassuolo', 17, 12, 15),
  ('org-demo', 'serie-a-2026-27', 'venezia', 18, 11, 15),
  ('org-demo', 'serie-a-2026-27', 'udinese', 19, 9, 15),
  ('org-demo', 'serie-a-2026-27', 'parma', 20, 8, 14),
  ('org-demo', 'serie-d-2026-27-A', 'alessandria', 1, 36, 15),
  ('org-demo', 'serie-d-2026-27-A', 'chisola', 2, 31, 15),
  ('org-demo', 'serie-d-2026-27-A', 'biellese', 3, 30, 15),
  ('org-demo', 'serie-d-2026-27-A', 'ligorna', 4, 28, 15),
  ('org-demo', 'serie-d-2026-27-A', 'derthona', 5, 25, 15),
  ('org-demo', 'serie-d-2026-27-A', 'gozzano', 6, 22, 15),
  ('org-demo', 'serie-d-2026-27-A', 'sanremese', 7, 21, 15),
  ('org-demo', 'serie-d-2026-27-A', 'millesimo', 8, 21, 15),
  ('org-demo', 'serie-d-2026-27-A', 'imperia', 9, 20, 15),
  ('org-demo', 'serie-d-2026-27-A', 'saluzzo', 10, 18, 15),
  ('org-demo', 'serie-d-2026-27-A', 'borgosesia', 11, 18, 15),
  ('org-demo', 'serie-d-2026-27-A', 'sestri-levante', 12, 17, 15),
  ('org-demo', 'serie-d-2026-27-A', 'fezzanese', 13, 17, 15),
  ('org-demo', 'serie-d-2026-27-A', 'lascaris', 14, 16, 15),
  ('org-demo', 'serie-d-2026-27-A', 'asti', 15, 15, 15),
  ('org-demo', 'serie-d-2026-27-A', 'valenzana-mado', 16, 13, 15),
  ('org-demo', 'serie-d-2026-27-A', 'celle-varazze', 17, 11, 15),
  ('org-demo', 'serie-d-2026-27-A', 'bra', 18, 11, 15),
  ('org-demo', 'super-league-2026-27', 'young-boys', 1, 40, 17),
  ('org-demo', 'super-league-2026-27', 'lugano', 2, 39, 16),
  ('org-demo', 'super-league-2026-27', 'sion', 3, 30, 16),
  ('org-demo', 'super-league-2026-27', 'san-gallo', 4, 26, 17),
  ('org-demo', 'super-league-2026-27', 'zurigo', 5, 25, 17),
  ('org-demo', 'super-league-2026-27', 'servette', 6, 19, 16),
  ('org-demo', 'super-league-2026-27', 'lucerna', 7, 18, 16),
  ('org-demo', 'super-league-2026-27', 'thun', 8, 18, 16),
  ('org-demo', 'super-league-2026-27', 'basilea', 9, 16, 16),
  ('org-demo', 'super-league-2026-27', 'vaduz', 10, 15, 17),
  ('org-demo', 'super-league-2026-27', 'grasshopper', 11, 15, 17),
  ('org-demo', 'super-league-2026-27', 'losanna', 12, 10, 17);
