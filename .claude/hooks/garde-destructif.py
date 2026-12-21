#!/usr/bin/env python3
"""Hook PreToolUse (Bash) : bloque les commandes destructrices.

Claude Code envoie l'appel d'outil en JSON sur l'entrée standard.
Code de sortie 2 = commande refusée, le message sur stderr est renvoyé au modèle.
Ces actions demandent toujours le feu vert du propriétaire, quel que soit le mode
(voir docs/MODES_AUTONOMIE.md, section « Pauses toujours actives »).
"""
import json
import re
import sys

MOTIFS = [
    (r"\bDROP\s+(TABLE|DATABASE|SCHEMA)\b", "suppression de table ou de base"),
    (r"\bTRUNCATE\b", "vidage de table"),
    (r"\bDELETE\s+FROM\s+\w+\s*(;|$)", "DELETE sans WHERE"),
    (r"\brm\s+(-[a-zA-Z]*[rR][a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*[rR])[a-zA-Z]*\s+(/|~|\$HOME|\.\.)", "rm -rf hors du dossier du projet"),
    (r"\brm\s+(-[a-zA-Z]*\s+)*\S*\.git(\s|$)", "suppression du dossier .git"),
    (r"\bgit\s+push\b.*(--force|-f\b|--force-with-lease)", "push forcé"),
    (r"\bgit\s+reset\s+--hard\s+origin/(main|master)\b", "reset forcé de la branche principale"),
    (r"\bchmod\s+-R\s+777\b", "permissions ouvertes à tous"),
    (r"(^|[\s;&|])(\./|bash\s+)?ops/deploy\.sh\b", "déploiement en production"),
    (r"\bvercel\b.*--prod\b", "déploiement Vercel en production"),
]


def verifier(commande: str):
    for motif, raison in MOTIFS:
        if re.search(motif, commande, flags=re.IGNORECASE):
            return raison
    return None


def main() -> int:
    try:
        appel = json.load(sys.stdin)
    except (json.JSONDecodeError, ValueError):
        return 0
    commande = (appel.get("tool_input") or {}).get("command") or ""
    raison = verifier(commande)
    if raison:
        print(
            f"Bloqué par garde-destructif : {raison}. "
            "Cette action demande le feu vert explicite du propriétaire "
            "(docs/MODES_AUTONOMIE.md). Prépare un dry-run et demande.",
            file=sys.stderr,
        )
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
