#!/bin/bash
# Startet Saitenweg auf dem Mac: kleiner lokaler Webserver + Browser.
# (Das Mikrofon funktioniert nur über http://localhost oder https://, darum der Server.)
cd "$(dirname "$0")"
PORT=8765
if command -v python3 >/dev/null 2>&1; then
  echo "Saitenweg läuft auf http://localhost:$PORT  (zum Beenden dieses Fenster schließen)"
  (sleep 1; open "http://localhost:$PORT") &
  python3 -m http.server $PORT --bind 127.0.0.1
else
  echo "python3 nicht gefunden – öffne die App direkt als Datei (am besten in Chrome)."
  open -a "Google Chrome" index.html 2>/dev/null || open index.html
fi
