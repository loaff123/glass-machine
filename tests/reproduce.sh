#!/bin/bash
set -eu
python3 tools.py full
python3 tools.py replay
sha256sum -c experiments/case.sha256
python3 build.py
if [ "${1:-}" = --browser ]; then bash tests/webcheck.sh; fi
