/**
 * Nomi e cognomi per le Persone inventate, per Paese.
 * Cognomi comuni, scelti evitando quelli legati a dirigenti, allenatori o calciatori noti.
 * Le combinazioni sono casuali: il controllo con l'elenco di esclusione (F2c) resta necessario.
 */
export interface ElenchiNomi {
  nomi: string[];
  cognomi: string[];
}

const ITALIA: ElenchiNomi = {
  nomi: [
    'Alessandro', 'Andrea', 'Matteo', 'Lorenzo', 'Davide', 'Simone', 'Federico', 'Riccardo', 'Stefano',
    'Paolo', 'Massimo', 'Fabio', 'Roberto', 'Claudio', 'Enrico', 'Daniele', 'Michele', 'Nicola', 'Luca',
    'Marco', 'Emanuele', 'Valerio', 'Tommaso', 'Gabriele', 'Alberto', 'Sergio', 'Pietro', 'Mirko',
    'Cristian', 'Mauro', 'Ettore', 'Gianluca', 'Raffaele', 'Elia', 'Ivano', 'Chiara', 'Elena', 'Silvia',
  ],
  cognomi: [
    'Bassani', 'Galbiati', 'Mapelli', 'Brambilla', 'Rota', 'Pagani', 'Gritti', 'Bonfanti', 'Arrigoni',
    'Valsecchi', 'Piazzalunga', 'Fumagalli', 'Corna', 'Ghislandi', 'Cortinovis', 'Bertoli', 'Frigerio',
    'Tironi', 'Viscardi', 'Pedretti', 'Agostinelli', 'Marenco', 'Garbarino', 'Pastorino', 'Ottonello',
    'Canepa', 'Balestrieri', 'Righetti', 'Tosetti', 'Vergani', 'Colnaghi', 'Spreafico', 'Airoldi',
    'Sormani', 'Moioli', 'Previtali', 'Carminati', 'Lazzaroni', 'Bonacina', 'Perego', 'Redaelli',
    'Tagliabue', 'Sironi', 'Castelnuovo', 'Ravasio', 'Pesenti', 'Begnini', 'Sangalli', 'Barcella',
    'Ceresoli', 'Belingheri', 'Gualandris', 'Vavassori', 'Cavagna', 'Zublena', 'Ramella', 'Gilardi',
    'Rosazza', 'Gremmo', 'Vercellone', 'Tarello', 'Perino', 'Bertola', 'Rigola', 'Mosca', 'Coda',
  ],
};

const SVIZZERA: ElenchiNomi = {
  nomi: [
    'Lukas', 'Reto', 'Urs', 'Beat', 'Stefan', 'Thomas', 'Martin', 'Daniel', 'Patrick', 'Fabian', 'Simon',
    'Nicolas', 'Julien', 'Olivier', 'Mathieu', 'Yannick', 'Cédric', 'Loris', 'Mattia', 'Sandro', 'Marco',
    'Luca', 'Claudio', 'Corinne', 'Nadia',
  ],
  cognomi: [
    'Keller', 'Meier', 'Brunner', 'Baumann', 'Huber', 'Steiner', 'Gerber', 'Widmer', 'Bachmann', 'Zbinden',
    'Aeschlimann', 'Bühler', 'Hofstetter', 'Lüthi', 'Wüthrich', 'Rochat', 'Pittet', 'Monnier', 'Bonvin',
    'Rossier', 'Chappuis', 'Jaquet', 'Bernasconi', 'Pedrazzini', 'Lepori', 'Ghirlanda', 'Gianella',
    'Pellandini', 'Respini', 'Vassalli', 'Soldati', 'Albertoni',
  ],
};

const PER_PAESE: Record<string, ElenchiNomi> = { it: ITALIA, ch: SVIZZERA };

/** Elenchi di nomi per il Paese della Competizione (Italia se il Paese non ha elenchi propri). */
export function elenchiPer(paeseId: string): ElenchiNomi {
  return PER_PAESE[paeseId] ?? ITALIA;
}

/** Testate inventate per le fonti secondarie (attendibilità Media o Fonti discordanti). */
export const TESTATE: Record<string, string[]> = {
  it: ['Cronache di Campo', 'Il Taccuino Sportivo', 'Voci dal Vivaio', 'Rete Calcio Locale', 'Il Bordocampo'],
  ch: ['Cronaca Rossocrociata', 'Fussball Notizen', 'Tribune du Ballon', 'Il Bordocampo'],
};

export function testatePer(paeseId: string): string[] {
  return TESTATE[paeseId] ?? TESTATE.it;
}
