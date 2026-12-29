// Come si può chiamare ogni ruolo: le voci dei menu dei modelli di import e i sinonimi che l'import riconosce.
// Le usa anche l'app, per non ripetere sotto un nome la qualifica ufficiale che dice solo il nostro ruolo.

export const ETICHETTE_RUOLO: Record<string, string[]> = {
  presidente: ['Presidente'],
  'co-presidente': ['Co-presidente', 'Copresidente'],
  patron: ['Patron'],
  'direttore-generale': ['Direttore generale', 'DG'],
  'amministratore-delegato': ['Amministratore delegato', 'AD', 'CEO', 'Amministratore delegato / CEO'],
  'direttore-operativo': ['Direttore operativo'],
  'direttore-area-tecnica': ['Direttore area tecnica'],
  'direttore-tecnico': ['Direttore tecnico'],
  'direttore-sportivo': ['Direttore sportivo', 'DS'],
  'vice-direttore-sportivo': ['Vice direttore sportivo', 'Vice DS'],
  'responsabile-scouting-prima-squadra': [
    'Responsabile scouting prima squadra', 'Responsabile scouting', 'Capo scouting prima squadra',
  ],
  'capo-scouting-internazionale': ['Capo scouting internazionale'],
  'responsabile-scouting-area-italia': ['Responsabile scouting area Italia'],
  'scout-area-italia': ['Scout area Italia'],
  'scout-internazionale': ['Scout internazionale'],
  'scouting-prima-squadra': ['Scouting', 'Scouting prima squadra'],
  'responsabile-sviluppo-calciatori': ['Responsabile sviluppo calciatori'],
  allenatore: ['Allenatore prima squadra', 'Allenatore 1ª squadra'],
  'collaboratore-tecnico': ['Collaboratore tecnico'],
  'club-manager': ['Club Manager'],
  'direttore-academy': ['Direttore Academy'],
  'direttore-sportivo-academy': ['Direttore sportivo Academy'],
  'responsabile-settore-giovanile': ['Responsabile settore giovanile', 'Responsabile SG'],
  'vice-responsabile-settore-giovanile': ['Vice responsabile SG', 'Vice responsabile settore giovanile'],
  'coordinatore-settore-giovanile': ['Coordinatore settore giovanile'],
  'coordinatore-scouting-giovanile': ['Coordinatore scouting giovanile'],
  'capo-scouting': ['Capo scouting SG', 'Capo scouting settore giovanile', 'Capo scouting giovanile'],
  'responsabile-scouting-giovanile-area-italia': ['Responsabile scouting giovanile area Italia'],
  'scouting-settore-giovanile': [
    'Scout Primavera', 'Scout U18/U17', 'Scout U16/U15', 'Scout U14/U13', 'Scouting attività di base',
    'Scouting territoriale', 'Altri osservatori', 'Scouting settore giovanile', 'Scout settore giovanile',
  ],
  'allenatore-giovanile': [
    'Allenatore Juniores Nazionale U19', 'Allenatore Primavera / U19', 'Allenatore Primavera / Juniores',
    'Allenatore Primavera / Juniores U19', 'Allenatore Primavera',
  ],
  'allenatore-altra-squadra-giovanile': [
    'Allenatore altra squadra giovanile', 'Allenatore U23', 'Allenatore U21', 'Allenatore U20', 'Allenatore U18',
    'Allenatore U17', 'Allenatore U16', 'Allenatore U15', 'Allenatore U14', 'Allenatore U13',
  ],
};
