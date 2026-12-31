#!/bin/bash
# Runs on the cPanel server (cron, every 5 minutes, or by hand / at startup).
# LiteSpeed starts several copies of the app at once after a restart (each holds
# ~11 threads against the account's 100-process limit) and never closes the extras.
# Keeps the N newest copies of the app (default 2) and stops all older ones; the
# app starts again on demand. Usage: trim-lsnode.sh [N]
KEEP="${1:-2}"
ps -u "$(whoami)" -o pid=,etimes=,args= \
  | awk '$3 ~ /^lsnode:\/home\/greenpag\/greenpages\// {print $2, $1}' \
  | sort -n | tail -n +"$((KEEP + 1))" \
  | while read -r _ pid; do kill "$pid"; done
