#!/usr/bin/env python3
"""Hook PreToolUse di Claude Code: prima di un `git commit` o di un `git push`
cerca dati privati in cio' che sta per entrare nel repository pubblico e,
se li trova, chiede conferma (CLAUDE.md, «Repository pubblico: cosa puo'
entrarci»).

Cerca:
  - indirizzi email e numeri di telefono italiani (pattern scritti qui);
  - i nomi elencati in `.claude/nomi-privati.local` (un nome per riga, `#`
    per i commenti). Quel file NON e' versionato: la lista dei nomi reali
    non deve stare nel repository pubblico. Se manca, i nomi non si cercano.

Dove guarda:
  - commit: righe aggiunte (area di staging; con `-a` o con un `git add`
    nello stesso comando anche il resto della cartella), nomi dei file e
    testo del comando (messaggio di commit);
  - push: righe aggiunte e messaggi di tutti i commit non ancora sul remoto.

Non stampa mai il valore trovato, solo `file:riga` e il tipo di dato: cosi'
un nome reale non finisce nella conversazione. Se non riesce a capire il
comando chiede conferma (meglio una domanda in piu' che un dato privato
pubblicato). Il file di feedback del procuratore, gia' nel repository per
decisione del 02/12/2026, e' escluso dal controllo."""
import json
import os
import re
import shlex
import subprocess
import sys

FILE_ESCLUSO = "docs/fonti/feedback-2026-11-30.md"
SENZA_EMAIL = {"package-lock.json"}  # contiene email degli autori dei pacchetti
FILE_DELLA_LISTA = os.path.join(".claude", "nomi-privati.local")
MAX_BYTE = 1_000_000
MAX_SEGNALAZIONI = 10

RE_EMAIL = re.compile(r"(?<![\w.+-])[\w.+-]+@(?:[A-Za-z][A-Za-z0-9-]*\.)+([A-Za-z]{2,})(?![\w-])")
ESTENSIONI_NON_EMAIL = {"png", "jpg", "jpeg", "gif", "svg", "webp", "css", "js", "ts", "tsx", "json"}
RE_TELEFONI = [
    re.compile(r"(?<![\w.])\+39[\s.-]?\d[\d\s.-]{6,11}\d(?![\w])"),
    re.compile(r"(?<![\w.])3\d{9}(?![\w])"),
    re.compile(r"(?<![\w.])3\d{2}[\s.-]\d{3}[\s.-]\d{3,4}(?![\w])"),
]
RE_SEGMENTO = re.compile(
    r"^\s*(?:\w+=\S+\s+)*git((?:\s+(?:-C\s+\S+|-c\s+\S+|--[\w-]+(?:=\S+)?))*)\s+(commit|push|add)\b")


def chiedi(motivo):
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": "ask",
        "permissionDecisionReason": motivo,
    }}))
    sys.exit(0)


def git(cartella, *args):
    r = subprocess.run(["git", "-c", "core.quotepath=off", "-C", cartella, *args],
                       capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=30)
    if r.returncode != 0:
        raise RuntimeError("git " + " ".join(args))
    return r.stdout


def cartella_dopo_opzioni(cartella, opzioni):
    tok = shlex.split(opzioni)
    for i, t in enumerate(tok):
        if t == "-C" and i + 1 < len(tok):
            cartella = os.path.join(cartella, tok[i + 1])
    return cartella


class ListaNomi:
    """Cerca i nomi della lista come sequenze di parole, senza badare a maiuscole
    e separatori (spazio, _, -, . valgono uguale). Tempo lineare nel testo anche
    con migliaia di nomi."""

    def __init__(self, nomi):
        self.per_lunghezza = {}
        for n in nomi:
            parole = tuple(self.parole(n))
            if parole:
                self.per_lunghezza.setdefault(len(parole), set()).add(parole)
        self.prime = {p[0] for insieme in self.per_lunghezza.values() for p in insieme}

    @staticmethod
    def parole(testo):
        return re.findall(r"[^\W_]+", testo.lower())

    def search(self, testo):
        parole = self.parole(testo)
        for i, parola in enumerate(parole):
            if parola not in self.prime:
                continue
            for n, insieme in self.per_lunghezza.items():
                if tuple(parole[i:i + n]) in insieme:
                    return True
        return None


def carica_nomi(cartella):
    candidati = [os.environ.get("CLAUDE_PROJECT_DIR"), cartella]
    try:  # in un worktree la lista sta nella cartella del repository principale
        comune = git(cartella, "rev-parse", "--git-common-dir").strip()
        candidati.append(os.path.dirname(os.path.abspath(os.path.join(cartella, comune))))
    except Exception:
        pass
    for base in filter(None, candidati):
        percorso = os.path.join(base, FILE_DELLA_LISTA)
        if os.path.isfile(percorso):
            with open(percorso, encoding="utf-8") as f:
                nomi = [r.strip() for r in f if r.strip() and not r.lstrip().startswith("#")]
            if nomi:
                return ListaNomi(nomi)
            return None
    return None


def tipi_trovati(testo, re_nomi, con_email=True):
    tipi = []
    if con_email and any(m.group(1).lower() not in ESTENSIONI_NON_EMAIL
                         and not re.search(r"noreply|no-reply|example", m.group(0), re.I)
                         for m in RE_EMAIL.finditer(testo)):
        tipi.append("email")
    if any(r.search(testo) for r in RE_TELEFONI):
        tipi.append("telefono")
    if re_nomi and re_nomi.search(testo):
        tipi.append("nome in lista")
    return tipi


def righe_aggiunte(diff):
    """Da un diff (anche di `git log -p`) -> ([(file, riga, testo)], {file})."""
    righe, file_toccati = [], set()
    percorso, numero, in_testata = None, 0, False
    for r in diff.splitlines():
        if r.startswith("diff --git"):
            percorso, in_testata = None, True
        elif in_testata and r.startswith("+++ "):
            p = r[4:].split("\t")[0]
            percorso = p[2:] if p.startswith("b/") else None
            if percorso:
                file_toccati.add(percorso)
        elif r.startswith("@@"):
            in_testata = False
            m = re.match(r"@@ -\S+ \+(\d+)", r)
            numero = int(m.group(1)) if m else 0
        elif not in_testata and r.startswith("+") and percorso:
            righe.append((percorso, numero, r[1:]))
            numero += 1
    return righe, file_toccati


def file_non_versionati(cartella):
    righe, nomi = [], set()
    elenco = git(cartella, "ls-files", "-z", "--others", "--exclude-standard").split("\0")
    for p in filter(None, elenco):
        nomi.add(p)
        try:
            percorso = os.path.join(cartella, p)
            if os.path.getsize(percorso) > MAX_BYTE:
                continue
            with open(percorso, "rb") as f:
                dati = f.read()
            if b"\0" in dati[:8000]:
                continue
            for n, r in enumerate(dati.decode("utf-8", "replace").splitlines(), 1):
                righe.append((p, n, r))
        except OSError:
            continue
    return righe, nomi


def raccogli_commit(cartella, tutto):
    """Righe e file di un commit imminente."""
    if tutto:
        try:
            righe, nomi = righe_aggiunte(git(cartella, "diff", "HEAD", "-U0", "--no-color", "--no-ext-diff"))
        except RuntimeError:  # primo commit: HEAD non esiste
            righe, nomi = righe_aggiunte(git(cartella, "diff", "--cached", "-U0", "--no-color", "--no-ext-diff"))
        r2, n2 = file_non_versionati(cartella)
        return righe + r2, nomi | n2, ""
    righe, nomi = righe_aggiunte(git(cartella, "diff", "--cached", "-U0", "--no-color", "--no-ext-diff"))
    return righe, nomi, ""


def raccogli_push(cartella):
    try:
        base = git(cartella, "rev-parse", "--verify", "--quiet", "@{u}").strip()
    except RuntimeError:
        base = git(cartella, "rev-parse", "--verify", "--quiet", "origin/main").strip()
    intervallo = base + "..HEAD"
    righe, nomi = righe_aggiunte(git(cartella, "log", "-p", "-U0", "--no-color", "--no-ext-diff",
                                     "--format=", intervallo))
    messaggi = git(cartella, "log", "--format=%B", intervallo)
    return righe, nomi, messaggi


def segnalazioni(righe, nomi_file, messaggio, re_nomi):
    trovate = []
    for percorso, numero, testo in righe:
        if percorso == FILE_ESCLUSO:
            continue
        tipi = tipi_trovati(testo, re_nomi, con_email=os.path.basename(percorso) not in SENZA_EMAIL)
        if tipi:
            trovate.append(f"{percorso}:{numero} ({', '.join(tipi)})")
    for percorso in sorted(nomi_file):
        if percorso != FILE_ESCLUSO and re_nomi and re_nomi.search(percorso):
            trovate.append("un nome di file contiene un nome in lista (vedi git status)")
    tipi = tipi_trovati(messaggio, re_nomi)
    if tipi:
        trovate.append(f"messaggio di commit ({', '.join(tipi)})")
    return list(dict.fromkeys(trovate))


def main():
    try:
        dati = json.load(sys.stdin)
        comando = dati.get("tool_input", {}).get("command", "")
        cartella = dati.get("cwd") or os.getcwd()
    except Exception:
        sys.exit(0)  # input non leggibile: decide il flusso normale dei permessi
    if not re.search(r"\b(commit|push)\b", comando):
        sys.exit(0)

    lavori, con_add = [], False  # lavori: (tipo, cartella, commit con tutto?)
    try:
        for segmento in re.split(r"&&|\|\||;|\||\n", comando):
            segmento = segmento.strip()
            m = re.match(r"cd\s+(.+)$", segmento)
            if m:
                cartella = os.path.join(cartella, os.path.expanduser(shlex.split(m.group(1))[0]))
                continue
            m = RE_SEGMENTO.match(segmento)
            if not m:
                continue
            dove = cartella_dopo_opzioni(cartella, m.group(1))
            if m.group(2) == "add":
                con_add = True
            elif m.group(2) == "commit":
                con_a = bool(re.search(r"(?:^|\s)-[a-zA-Z]*a[a-zA-Z]*(?=\s)|--all\b", segmento))
                lavori.append(("commit", dove, con_a or con_add))
            else:
                lavori.append(("push", dove, False))
    except Exception:
        chiedi("Comando con commit o push che il controllo dei dati privati non sa leggere: conferma tu")
    if not lavori:
        sys.exit(0)

    trovate = []
    try:
        for tipo, dove, tutto in lavori:
            re_nomi = carica_nomi(dove)
            if tipo == "commit":
                righe, nomi, _ = raccogli_commit(dove, tutto)
                messaggio = comando
            else:
                righe, nomi, messaggio = raccogli_push(dove)
            trovate += segnalazioni(righe, nomi, messaggio, re_nomi)
    except Exception:
        chiedi("Non riesco a controllare cosa sta per entrare nel repository: verifica a mano i dati privati")
    if trovate:
        elenco = "; ".join(trovate[:MAX_SEGNALAZIONI])
        altre = len(trovate) - MAX_SEGNALAZIONI
        if altre > 0:
            elenco += f"; e altre {altre} segnalazioni"
        chiedi("Possibili dati privati in ciò che sta per essere salvato o inviato (repository pubblico): "
               + elenco + ". Controlla con git diff; se è un falso allarme, conferma")
    sys.exit(0)


if __name__ == "__main__":
    main()
