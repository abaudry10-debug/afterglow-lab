#!/bin/bash
# outils/lot.sh "versions" args… : calcule plusieurs versions l'une après l'autre
V=$1; shift; for v in $V; do outils/bl.sh rendu.py v=$v "$@" 2>&1 | grep -E "^v[0-9]|FIN|Error|line [0-9]" | grep -v HIP; done; echo LOT FINI "$V"
