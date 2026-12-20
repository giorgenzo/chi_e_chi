#!/usr/bin/env python3
"""Hook PreToolUse di Claude Code: chiede conferma prima di un push su `main`
o di un push forzato. Un push su `main` pubblica su GitHub Pages: serve l'ok
esplicito di Giorgio ogni volta (CLAUDE.md, «Come lavorare con me").

Non blocca i push dei rami di lavoro. Se non riesce a capire il comando,
chiede conferma (meglio una domanda in piu' che un push non voluto)."""
import json
import os
import re
import shlex
import subprocess
import sys

RAMO_PROTETTO = "main"
OPZIONI_CON_VALORE = {"-o", "--push-option", "--repo", "--receive-pack", "--exec"}


def chiedi(motivo):
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": "ask",
        "permissionDecisionReason": motivo,
    }}))
    sys.exit(0)


def ramo_corrente(cartella):
    try:
        out = subprocess.run(["git", "-C", cartella, "rev-parse", "--abbrev-ref", "HEAD"],
                             capture_output=True, text=True, timeout=5)
        return out.stdout.strip()
    except Exception:
        return ""


def punta_a_main(ref):
    ref = ref.lstrip("+")
    dest = ref.split(":")[-1]
    return dest in (RAMO_PROTETTO, "refs/heads/" + RAMO_PROTETTO)


def controlla(segmento, cartella):
    """Restituisce un motivo per chiedere conferma, oppure None."""
    tok = shlex.split(segmento)
    if "git" not in tok:
        return None
    i = tok.index("git") + 1
    while i < len(tok) and tok[i].startswith("-"):  # git -C dir, git -c k=v
        if tok[i] in ("-C", "-c") and i + 1 < len(tok):
            if tok[i] == "-C":
                cartella = os.path.join(cartella, tok[i + 1])
            i += 2
        else:
            i += 1
    if i >= len(tok) or tok[i] != "push":
        return None
    resto, posizionali, j = tok[i + 1:], [], 0
    forzato = False
    while j < len(resto):
        t = resto[j]
        if t in OPZIONI_CON_VALORE:
            j += 2
            continue
        if t in ("--all", "--mirror", "--branches"):
            return "Push di tutti i rami (compreso main)"
        if t in ("-f", "--force") or t.startswith("--force-with-lease") or t == "--force-if-includes":
            forzato = True
        elif re.fullmatch(r"-[a-zA-Z]*f[a-zA-Z]*", t):
            forzato = True
        elif not t.startswith("-"):
            posizionali.append(t)
        j += 1
    refs = posizionali[1:]
    if any(r.startswith("+") for r in refs):
        forzato = True
    if any(punta_a_main(r) for r in refs):
        return "Push su main: pubblica su GitHub Pages. Serve l'ok esplicito di Giorgio"
    if not refs and ramo_corrente(cartella) == RAMO_PROTETTO:
        return "Push dal ramo main: pubblica su GitHub Pages. Serve l'ok esplicito di Giorgio"
    if forzato:
        return "Push forzato: riscrive la storia del ramo remoto"
    return None


def main():
    try:
        dati = json.load(sys.stdin)
        comando = dati.get("tool_input", {}).get("command", "")
        cartella = dati.get("cwd") or os.getcwd()
    except Exception:
        sys.exit(0)  # input non leggibile: decide il flusso normale dei permessi
    if not re.search(r"\bpush\b", comando):
        sys.exit(0)
    try:
        for segmento in re.split(r"&&|\|\||;|\||\n", comando):
            segmento = segmento.strip()
            m = re.match(r"cd\s+(.+)$", segmento)
            if m:
                cartella = os.path.join(cartella, os.path.expanduser(shlex.split(m.group(1))[0]))
                continue
            motivo = controlla(segmento, cartella)
            if motivo:
                chiedi(motivo)
    except Exception:
        chiedi("Comando con push che il controllo non sa leggere: conferma tu")
    sys.exit(0)


if __name__ == "__main__":
    main()
