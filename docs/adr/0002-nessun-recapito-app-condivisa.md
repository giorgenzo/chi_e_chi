# 0002 — Nessun recapito nell'app: diventa un'anagrafica condivisa dal team

- **Stato:** accettata — **sostituisce la 0001**
- **Data:** 2026-12-01

## Contesto
Dopo la demo 1 il procuratore ha chiarito l'obiettivo: un "Transfermarkt dei dirigenti" da **condividere con tutti i suoi collaboratori**, senza condividere la sua rubrica privata.
La 0001 prevedeva un solo utente, numeri aggiunti dal procuratore (personali o di ruolo) e il recapito della segreteria del settore giovanile.

## Decisione
1. L'app **non contiene recapiti**: nessun numero di telefono né email, né delle persone né dei club.
2. Sono ammessi solo **link a profili professionali pubblici** (LinkedIn, pagine ufficiali).
3. L'app è **multi-utente**: account personali su invito, con ruoli Admin e Collaboratore.
4. Escono dal prodotto: Chiama, WhatsApp, Aggiungi numero (personale/di ruolo), Recenti, Salva nei contatti, Recapito del club.

## Alternative scartate
- **Rubrica privata per ogni utente, visibile solo a lui:** comoda, ma mescola due prodotti diversi e porta di nuovo dati personali sensibili nell'app.
- **Solo recapiti pubblici del club:** valore basso per il procuratore, e comunque un dato da tenere aggiornato.

## Conseguenze
- Il valore dell'app si sposta interamente su **chi è dove, da dove viene e con chi ha lavorato** (profilo, storico, rete) e sull'**aggiornamento**.
- Servono autenticazione, gestione utenti e dati personali per utente (Seguiti) lato backend.
- Rischio privacy più basso sui recapiti, ma restano profilo e rete di persone reali (vedi `docs/REQUISITI-v2.md` §8).
