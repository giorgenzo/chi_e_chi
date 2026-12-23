# 0003 — Backend e database su Supabase, regione UE

- **Stato:** accettata per v0.3a, da rivedere prima di v0.3b
- **Data:** 2026-12-21

## Contesto
La demo legge file JSON e calcola tutto sul telefono. L'app condivisa dal team (ADR 0002) ha bisogno di un database comune, di un login vero e di permessi diversi per Admin e Collaboratori.
La v0.3a ne costruisce le fondamenta e l'import **con soli dati finti**. La scelta dello stack era aperta (`docs/REQUISITI-v2.md`, D3).

## Decisione
1. Backend e database su **Supabase**, regione UE (**eu-west-1**).
2. Accesso **solo su invito**: la registrazione libera è spenta.
3. **Verifica in due passaggi (2FA)** con app di autenticazione.
4. **Sessione unica**: un nuovo accesso chiude il precedente. Supabase la offre oggi solo dal piano Pro (circa 25 $/mese), da attivare quando si costruisce il login (blocco 3 di v0.3a). La forma è provvisoria finché il committente non la conferma.
5. La sicurezza dei dati si basa sulle **regole RLS** (Row Level Security) del database, non sul codice del client.
6. Il sito resta **statico su GitHub Pages**. Nel client stanno solo l'indirizzo del progetto e la chiave «publishable»; la **chiave di servizio non entra mai** nel client né nel repository.
7. In v0.3a solo **dati finti**.

Le schermate continuano a leggere i dati solo dal servizio dati: cambia l'implementazione dietro l'interfaccia, non le schermate.

## Alternative scartate
- **Spring Boot con un database proprio:** login, 2FA, permessi e hosting del server sarebbero tutti da costruire e mantenere, troppo per chi sviluppa da solo.
- **Ibrido (Supabase più un servizio Spring Boot):** due sistemi da pubblicare e proteggere, senza un'esigenza di v0.3a che il solo Supabase non copra.

## Conseguenze
- **Una regola RLS sbagliata espone i dati**: indirizzo e chiave «publishable» sono leggibili da chiunque apra il sito. Ogni tabella nasce con le RLS attive e con test che le provano.
- Le operazioni che richiedono la chiave di servizio (per esempio invitare un utente) vanno in una funzione lato server.
- La sessione precedente non si chiude all'istante: il controllo avviene al rinnovo del token, quindi può durare fino alla scadenza di quello in uso (un'ora se non si cambia).
- «Vale l'ultimo accesso» non significa «un solo telefono»: non c'è nessuna verifica del dispositivo.
- **Costo**: il piano Pro diventa una spesa fissa dal blocco 3.
- Finché il piano è gratuito, Supabase mette in pausa il progetto dopo circa una settimana di poca attività.
- **Dipendenza da un fornitore**: i dati stanno in PostgreSQL e si possono esportare, ma login, permessi e funzioni andrebbero rifatti altrove.
- Prima dei dati reali (v0.3b) si ricontrollano la scelta e l'hosting del sito, oltre agli aspetti privacy (`docs/REQUISITI-v2.md` §8).
