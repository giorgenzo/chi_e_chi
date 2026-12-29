# 0004 — Modello dati predisposto a più organizzazioni, scritture solo per approvazione

- **Stato:** accettata per v0.3a, da rivedere prima di v0.3b
- **Data:** 2026-12-21

## Contesto
Oggi l'app serve un solo team. In seguito può servire più clienti (`docs/REQUISITI-v2.md` §9, v2): aggiungere dopo il proprietario dei dati vorrebbe dire rifare tabelle e permessi quando contengono già dati.
Inoltre i dati arrivano da più parti (import, inserimento a mano, in futuro l'aggiornamento automatico) e nessuno deve entrare nel catalogo senza il controllo di un Admin.
Qui si fissano le regole; le tabelle e il loro SQL, definiti nel blocco 1, stanno in `supabase/migrations/`.

## Decisione
1. **Organizzazioni**: esiste la tabella, ma in v0.3a c'è **una sola organizzazione**.
2. **Membri**: collegano un Utente a un'organizzazione, con **ruolo** (Admin o Collaboratore) e **stato** (per esempio per revocare l'accesso). Questo ruolo è distinto dal Ruolo di una Persona in un Club (`CONTEXT.md`).
3. Le tabelle si dividono così:
   - **comuni** a tutte le organizzazioni (configurazione): Paesi, Competizioni, Gironi, Ruoli;
   - **di un'organizzazione**: Club, Persone, Fonti, Incarichi, Ruoli vacanti, periodi di Carriera da calciatore, Partecipazioni, Classifiche con le loro righe, e la coda delle Proposte di cambio. Ognuna porta il riferimento all'**organizzazione proprietaria**, e la chiave è la coppia (organizzazione, id);
   - **di sistema**: organizzazioni, Membri, registro delle azioni.

   Partecipazioni e Classifiche stanno nell'organizzazione perché puntano a un Club, che è di un'organizzazione: fuori, il database non potrebbe garantire che quel Club esista.
4. Il **catalogo si legge** solo se si è membri attivi: le tabelle di un'organizzazione solo dai suoi membri, quelle comuni da qualsiasi membro. Chi non ha fatto l'accesso non legge niente.
5. Il catalogo **si scrive solo approvando** una Proposta di cambio dalla coda **Da approvare**. Il client non vi scrive direttamente, nemmeno quello di un Admin.
6. Il tipo di Fonte **«Conferma interna»** è ammesso, e il tipo di Fonte si salva per ogni dato.
7. L'Attendibilità **«Da verificare»** esiste **solo in coda**: nel catalogo non entra.
8. La **nazionalità** sta sulla Persona. **Niente foto né data di nascita.**
9. Un ruolo **«Non trovato»** (né un nome né «Vacante») si salva ma **non si mostra**.
10. **Nessun recapito** (ADR 0002).
11. **I Cambi non sono una tabella**: si ricavano dalle date degli Incarichi e dai Ruoli vacanti, come nella demo.

La coda, l'import, l'inserimento a mano, la nazionalità e la «Conferma interna» vanno oltre i requisiti già confermati dal committente: non li ha ancora approvati. Si possono costruire in v0.3a su rami non pubblicati, ma non entrano in `main` senza il suo riscontro.

## Aggiunte di v0.3b (29/12/2026, migrazione 0005)
- L'Incarico può avere **qualifica ufficiale**, **aree geografiche** e **responsabile diretto** (testo: il collegamento alla Persona si ricava leggendo, non è una chiave). Il Ruolo può avere un'**area predefinita**, applicata in lettura.
- La **data di verifica** viaggia nella Fonte della Proposta: l'approvazione usa quella (mai nel futuro) e, solo se manca, il giorno dell'approvazione.
- La regola 5 non cambia: anche i campi nuovi si scrivono solo approvando.

## Alternative scartate
- **Nessuna organizzazione, un solo insieme di dati:** più semplice oggi, ma la separazione tra clienti andrebbe aggiunta su tabelle e regole RLS già in uso.
- **Un progetto o un database per cliente:** separazione netta, ma costi e aggiornamenti moltiplicati per ogni cliente.
- **Admin che scrive direttamente nel catalogo:** meno passaggi, ma si perdono un percorso unico di controllo e la traccia di chi ha cambiato cosa.

## Conseguenze
- Ogni lettura e ogni regola RLS deve filtrare per organizzazione, anche se ora ce n'è una sola. Va provato con test, compreso il caso di un utente che non è membro.
- L'approvazione è un'operazione lato server, in una sola transazione: scrive l'Incarico o il Ruolo vacante con le sue date, e Novità ricava da lì il Cambio. Dal client non si può segnare una Proposta come approvata.
- I dati finti entrano nel catalogo con la semina (`supabase/seed/`, generata da `npm run genera-seed`), eseguita lato server e fuori dal client.
- **Svantaggio delle Classifiche nell'organizzazione:** un secondo cliente avrebbe la sua copia di Partecipazioni e Classifiche, da aggiornare a parte. Se e come renderle comuni si decide più avanti, insieme ai Club.
- Con più clienti andrà deciso se il catalogo resta per organizzazione o diventa in parte comune: questa decisione non lo anticipa.
- I termini Organizzazione, Membro, «Conferma interna» e «Da verificare» sono in `CONTEXT.md`.
