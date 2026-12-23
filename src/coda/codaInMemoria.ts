// La coda in memoria: serve ai test (e a chi vuole provare la schermata senza rete). Dietro ha lo stesso gemello
// dell'approvazione di `applica.ts`, quindi un'approvazione cambia il catalogo come la funzione SQL.
import type { Tabelle } from '../data/supabase/righe';
import type { Attendibilita, DataIso } from '../domain/types';
import { applicaProposta, type Catalogo, type GeneraId } from './applica';
import { ErroreCoda } from './errori';
import { creaRiferimenti, type DatiCoda, type ServizioCoda } from './servizio';
import type { Proposta, PropostaNuova } from './tipi';

export interface OpzioniCodaInMemoria {
  catalogo: Catalogo;
  proposte: Proposta[];
  /** Chi guarda (per «creata da te»). */
  utenteId?: string;
  /** Il giorno di oggi (per la data di verifica). Senza, quello del dispositivo. */
  oggi?: DataIso;
  /** Falso: come un Collaboratore, ogni decisione è rifiutata. */
  puoDecidere?: boolean;
  /** Il catalogo come righe del database: serve solo a chi prova l'import. */
  tabelle?: Tabelle;
}

export class CodaInMemoria implements ServizioCoda {
  catalogo: Catalogo;
  proposte: Proposta[];
  /** Con `false` ogni chiamata fallisce come senza rete. */
  rete = true;
  /** Le chiamate fatte, nell'ordine: «leggi», «approva:id», «scarta:id», «conferma:id». */
  readonly chiamate: string[] = [];
  private readonly utenteId?: string;
  private readonly oggi: DataIso;
  private readonly puoDecidere: boolean;
  private readonly tabelle?: Tabelle;
  private contatore = 0;
  private readonly genera: GeneraId = (prefisso) => `${prefisso}-nuovo-${++this.contatore}`;

  constructor({ catalogo, proposte, utenteId, oggi, puoDecidere = true, tabelle }: OpzioniCodaInMemoria) {
    this.tabelle = tabelle;
    this.catalogo = catalogo;
    this.proposte = proposte;
    this.utenteId = utenteId;
    this.oggi = oggi ?? new Date().toISOString().slice(0, 10);
    this.puoDecidere = puoDecidere;
  }

  private controlla() {
    if (!this.rete) throw new ErroreCoda('rete');
  }

  private inAttesaPerId(id: string): Proposta {
    if (!this.puoDecidere) throw new ErroreCoda('non-autorizzato');
    const p = this.proposte.find((x) => x.id === id);
    if (!p) throw new ErroreCoda('proposta-non-trovata');
    if (p.stato !== 'in-attesa') throw new ErroreCoda('non-in-attesa');
    return p;
  }

  private sostituisci(p: Proposta) {
    this.proposte = this.proposte.map((x) => (x.id === p.id ? p : x));
  }

  async leggi(): Promise<DatiCoda> {
    this.chiamate.push('leggi');
    this.controlla();
    if (!this.puoDecidere) return { proposte: [], riferimenti: creaRiferimenti({ persone: [], club: [], ruoli: [], incarichi: [] }), utenteId: this.utenteId };
    const c = this.catalogo;
    return {
      proposte: [...this.proposte].sort((a, b) => b.creataIl.localeCompare(a.creataIl)),
      riferimenti: creaRiferimenti({ persone: c.persone, club: c.club, ruoli: c.ruoli, incarichi: c.incarichi }),
      utenteId: this.utenteId,
    };
  }

  async inAttesa(): Promise<number> {
    this.controlla();
    return this.puoDecidere ? this.proposte.filter((p) => p.stato === 'in-attesa').length : 0;
  }

  async approva(id: string, nota?: string): Promise<void> {
    this.chiamate.push(`approva:${id}`);
    this.controlla();
    const p = this.inAttesaPerId(id);
    // Tutto o niente: se `applicaProposta` lancia, né il catalogo né la proposta sono toccati.
    this.catalogo = applicaProposta(this.catalogo, p, this.oggi, this.genera);
    this.sostituisci({
      ...p, stato: 'approvata', decisaIl: this.oggi, ...(this.utenteId ? { decisaDa: this.utenteId } : {}),
      ...(nota?.trim() ? { nota: nota.trim() } : {}),
    });
  }

  async scarta(id: string, nota?: string): Promise<void> {
    this.chiamate.push(`scarta:${id}`);
    this.controlla();
    const p = this.inAttesaPerId(id);
    this.sostituisci({
      ...p, stato: 'scartata', decisaIl: this.oggi, ...(this.utenteId ? { decisaDa: this.utenteId } : {}),
      ...(nota?.trim() ? { nota: nota.trim() } : {}),
    });
  }

  async confermaAttendibilita(id: string, attendibilita: Attendibilita): Promise<void> {
    this.chiamate.push(`conferma:${id}`);
    this.controlla();
    this.sostituisci({ ...this.inAttesaPerId(id), attendibilita });
  }

  async inserisci(proposte: PropostaNuova[]): Promise<void> {
    this.chiamate.push(`inserisci:${proposte.length}`);
    this.controlla();
    if (!this.puoDecidere) throw new ErroreCoda('non-autorizzato');
    this.proposte = [...this.proposte, ...proposte.map((p): Proposta => ({
      ...p, id: `importata-${++this.contatore}`, tipo: p.contenuto.tipo, stato: 'in-attesa', problemi: [],
      creataDa: this.utenteId ?? '', creataIl: `${this.oggi}T00:00:00.000Z`,
    }))];
  }

  async perImport() {
    this.controlla();
    if (!this.tabelle) throw new ErroreCoda('sconosciuto');
    return { tabelle: this.tabelle, proposte: this.proposte };
  }
}
