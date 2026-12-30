#!/bin/bash
# Runs on the cPanel server (cron, every 5 minutes). LiteSpeed starts several
# copies of the app at once after a restart (each holds ~11 threads against the
# account's 100-process limit) and never closes the extras. Keep the 2 newest
# copies of the app and stop the rest; the app starts again on demand.
ps -u "$(whoami)" -o pid=,etimes=,args= \
  | awk '$3 ~ /^lsnode:\/home\/greenpag\/greenpages\// {print $2, $1}' \
  | sort -n | tail -n +3 \
  | while read -r _ pid; do kill "$pid"; done
