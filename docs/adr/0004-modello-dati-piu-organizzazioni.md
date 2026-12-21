# 0004 — Modello dati predisposto a più organizzazioni, scritture solo per approvazione

- **Stato:** accettata per v0.3a, da rivedere prima di v0.3b
- **Data:** 2026-12-21

## Contesto
Oggi l'app serve un solo team. In seguito può servire più clienti (`docs/REQUISITI-v2.md` §9, v2): aggiungere dopo il proprietario dei dati vorrebbe dire rifare tabelle e permessi quando contengono già dati.
Inoltre i dati arrivano da più parti (import, inserimento a mano, in futuro l'aggiornamento automatico) e nessuno deve entrare nel catalogo senza il controllo di un Admin.
Le tabelle e il loro SQL si definiscono nel blocco 1: qui si fissano le regole.

## Decisione
1. **Organizzazioni**: esiste la tabella, ma in v0.3a c'è **una sola organizzazione**.
2. **Membri**: collegano un Utente a un'organizzazione, con **ruolo** (Admin o Collaboratore) e **stato** (per esempio per revocare l'accesso). Questo ruolo è distinto dal Ruolo di una Persona in un Club (`CONTEXT.md`).
3. I dati esistenti (**Club, Persone, Ruoli, Incarichi, Fonti** e quanto ne deriva) portano un riferimento all'**organizzazione proprietaria**.
4. Il **catalogo si legge** solo se si è membri dell'organizzazione.
5. Il catalogo **si scrive solo approvando** una Proposta di cambio dalla coda **Da approvare**. Il client non vi scrive direttamente, nemmeno quello di un Admin.
6. Il tipo di Fonte **«Conferma interna»** è ammesso, e il tipo di Fonte si salva per ogni dato.
7. L'Attendibilità **«Da verificare»** esiste **solo in coda**: nel catalogo non entra.
8. La **nazionalità** sta sulla Persona. **Niente foto né data di nascita.**
9. Un ruolo **«Non trovato»** (né un nome né «Vacante») si salva ma **non si mostra**.
10. **Nessun recapito** (ADR 0002).

La coda, l'import, l'inserimento a mano, la nazionalità e la «Conferma interna» vanno oltre i requisiti già confermati dal committente: non li ha ancora approvati. Si possono costruire in v0.3a su rami non pubblicati, ma non entrano in `main` senza il suo riscontro.

## Alternative scartate
- **Nessuna organizzazione, un solo insieme di dati:** più semplice oggi, ma la separazione tra clienti andrebbe aggiunta su tabelle e regole RLS già in uso.
- **Un progetto o un database per cliente:** separazione netta, ma costi e aggiornamenti moltiplicati per ogni cliente.
- **Admin che scrive direttamente nel catalogo:** meno passaggi, ma si perdono un percorso unico di controllo e la traccia di chi ha cambiato cosa.

## Conseguenze
- Ogni lettura e ogni regola RLS deve filtrare per organizzazione, anche se ora ce n'è una sola. Va provato con test, compreso il caso di un utente che non è membro.
- L'approvazione è un'operazione lato server, in una sola transazione: scrive il dato e registra il Cambio che compare in Novità.
- Anche il primo caricamento dei dati finti deve dire come entra nel catalogo (semina fatta lato server, fuori dal client): si decide nel blocco 1.
- Con più clienti andrà deciso se il catalogo resta per organizzazione o diventa in parte comune: questa decisione non lo anticipa.
- `CONTEXT.md` non ha ancora i termini Organizzazione, Membro, «Conferma interna» e «Da verificare», e oggi dice che la coda contiene i Cambi trovati dall'AI o segnalati: va aggiornato quando si costruisce.
