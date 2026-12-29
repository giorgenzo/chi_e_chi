# Glossario — Chi è Chi

Glossario del dominio. Solo termini e significati: niente scelte tecniche.
Aggiornato al 21/12/2026 (v0.3a; le funzioni di v0.3a non sono ancora approvate dal committente). I termini della demo 1 non più validi sono in fondo.

## Utenti

**Procuratore**
Il committente: agente sportivo che usa l'app con il suo team. È anche Admin.

**Utente**
Chi accede all'app con un account personale, su invito. Può essere **Admin** o **Collaboratore**.

**Admin**
Utente che approva i Cambi proposti e gestisce gli altri utenti.

**Collaboratore**
Utente del team che consulta, segue e segnala. Non modifica i dati direttamente.

**Organizzazione**
Il team cliente a cui appartengono i dati e gli Utenti. Oggi ce n'è una sola.

**Membro**
Un Utente dentro un'Organizzazione: ha un ruolo (Admin o Collaboratore) e uno stato (invitato, attivo, revocato). Solo un Membro attivo vede i dati.
_Da non confondere con_: il Ruolo di una Persona in un Club.

## Geografia e competizioni

**Paese**
Nazione del calcio (Italia, Svizzera…).

**Competizione**
Campionato di un Paese (Serie A, Serie D, Super League…).
_Alias da evitare_: "categoria" (usato nella demo 1, vale solo per l'Italia).

**Stagione**
Annata sportiva (es. 2026-27). Ogni Incarico e ogni appartenenza di un Club a una Competizione si riferiscono a una Stagione.

**Girone**
Suddivisione di una Competizione (Serie C: A-C; Serie D: A-I). Non esiste in tutte.

**Club**
Società calcistica. Appartiene a una Competizione per ogni Stagione. Ha un suo Paese, che può essere diverso da quello della Competizione (es. Vaduz: Liechtenstein, gioca in Super League).

**Partecipazione**
Un Club in una Competizione (e nel suo Girone) per una Stagione.

**Classifica**
Posizione, punti e partite giocate di un Club nel suo Girone o nella sua Competizione. È un dato reale, con la sua fonte e licenza.

**Zona di classifica**
Fascia della Classifica: solo promozione, playoff, salvezza, retrocessione. Il nome a schermo può cambiare (salvezza = "Playout" in Serie D, "Spareggio" in Super League).

## Persone e ruoli

**Persona**
Chi ricopre o ha ricoperto un Ruolo, o ha giocato in un Club. Identificata in modo univoco anche se il nome è scritto in modi diversi.
_Da non confondere con_: un nome uguale (due "Marco Rossi" sono due Persone).

**Ruolo**
Funzione di una Persona in un Club. Fa parte dell'Organigramma standard o degli "Altri dirigenti".

**Organigramma standard**
I ruoli uguali per tutti i Club:
- Prima squadra: Presidente, Direttore sportivo, Scouting, Allenatore prima squadra.
- Settore giovanile: Responsabile settore giovanile, Scouting, Allenatore squadra giovanile principale.

**Scouting**
Ruolo che può avere da 0 a più Persone, sia in Prima squadra sia nel Settore giovanile.

**Squadra giovanile principale**
La squadra giovanile più alta del Club. Il nome dipende dalla Competizione: Primavera (Serie A, B; in Serie C è un'**ipotesi**, D5 aperta), Juniores Nazionale U19 (Serie D), U21 (Svizzera).

**Altri dirigenti**
Ruoli fuori dall'Organigramma standard, mostrati **solo quando c'è una persona**: Direttore generale, Amministratore delegato (distinto dal presidente), Direttore operativo, Co-presidente, Patron (questi ultimi due nella riga del Presidente), Coordinatore e Capo scouting, e da v0.3b i 16 ruoli per Italia ed estero (area tecnica, vice direttore sportivo, responsabili e scout per area, Academy, Collaboratore tecnico, Club Manager…: elenco in `docs/DEMO-SPEC.md`). _Il termine resta provvisorio._

**Qualifica ufficiale**
Come il club chiama l'incarico di una Persona, nella sua lingua («Head of Recruitment»). Sta sull'Incarico, accanto al Ruolo, che resta quello nostro.
_Da non confondere con_: la Squadra seguita.

**Squadra seguita**
La squadra giovanile che uno scout segue o che un tecnico allena («U17»). Solo per i ruoli che la prevedono.

**Area geografica**
I paesi o le zone che una Persona segue per il suo Club («Italia, Spagna»). Alcuni Ruoli ne hanno una predefinita («Scout area Italia»).
_Da non confondere con_: la Squadra seguita.

**Responsabile diretto**
Il superiore diretto di una Persona nel suo Club, scritto per nome e cognome. L'app lo collega alla Persona se nel Club ce n'è una sola in carica con quel nome.

**Ruolo vacante**
Ruolo **certamente scoperto**: una Fonte dice che non c'è nessuno (es. esonero o dimissioni senza sostituto). Mostrato come "Vacante". _Deciso dal committente l'11/12/2026._
_Da non confondere con_: un ruolo di cui le Fonti non dicono nulla, che non compare.

## Incarichi e carriere

**Incarico**
Persona + Ruolo + Club per una o più Stagioni, con date esatte solo se note. Ha sempre una Fonte, una Data di verifica e un'Attendibilità.

**Incarico attuale**
L'Incarico della Stagione in corso, senza data di fine. Se manca, si mostra l'**Ultimo incarico**.

**Incarico concluso**
Incarico della Stagione in corso con la data di fine esatta: la Persona ha lasciato il Ruolo e non è più titolare. Nella scheda club si vede come «Prima: Nome Cognome, fino al GG/MM/AAAA», sotto il titolare o sotto «Vacante». Chi gli è subentrato mostra «In carica dal GG/MM/AAAA».

**Storico**
Tutti gli Incarichi passati di una Persona.

**Carriera da calciatore**
I Club e le Stagioni in cui una Persona ha giocato.

**Fonte**
Da dove arriva un dato (link a sito ufficiale, comunicato, articolo, oppure Conferma interna).

**Conferma interna**
Fonte di un dato che il team conosce direttamente e per cui non c'è un link pubblico. È visibile al team.

**Data di verifica**
Ultimo giorno in cui un dato è stato confermato su una Fonte.

**Attendibilità**
Quanto è sicuro un dato:
- **Alta**: fonte ufficiale o comunicato ripreso integralmente.
- **Media**: fonte secondaria identificabile.
- **Non verificato**: conferma insufficiente. Nel lavoro del procuratore si usa per il ruolo senza nome trovato: nell'app quel ruolo non compare. _Deciso dal committente il 12/12/2026._
- **Fonti discordanti**: fonti in contrasto, nominativo in sospeso.

## Rete

**Collegamento**
Legame tra due Persone che sono state nello stesso Club nella stessa Stagione, in qualunque Ruolo (dirigente, allenatore, calciatore). Dice anche come (es. "compagni di squadra", "DS e allenatore").

**Rete**
Tutti i Collegamenti di una Persona.

**Conoscenza in comune**
Persona collegata a entrambe le Persone di un confronto.

## Aggiornamento

**Cambio**
Variazione di un Incarico: nuovo incarico, uscita, ruolo vacante, cambio di ruolo nello stesso Club.

**Proposta di cambio**
Cambio proposto e non ancora approvato, da qualsiasi origine: trovato dall'AI, segnalato da un Collaboratore, importato da un file o inserito a mano. Sta nella coda **Da approvare**.

**Da verificare**
Dato con un nome ma ancora senza conferma sufficiente. Esiste solo nella coda **Da approvare**: nell'app non entra.
_Da non confondere con_: **Non verificato**, il ruolo per cui non si è trovato nessun nome.

**Segnalazione**
Proposta di cambio inviata da un Collaboratore, con una Fonte.

**Novità**
Elenco dei Cambi approvati, dal più recente.

**Seguito**
Persona o Club che un Utente segue: i loro Cambi sono evidenziati nelle Novità. Una Persona seguita resta seguita anche se cambia Club.
_Alias da evitare_: "Preferito" (demo 1).

---

## Termini della demo 1 non più validi (ADR 0002)
Recente, Numero aggiunto, Numero personale, Numero di ruolo, Recapito del club, Preferito, Categoria (come sinonimo di Competizione), Procuratore come unico utente.
