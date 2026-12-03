#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

echo "============================================================"
echo "  HR inter ComLab - Interner Netzwerk-Chat (Linux Setup)"
echo "============================================================"
echo ""

# Falls das Skript neben der ZIP liegt, automatisch entpacken
if [ ! -f "package.json" ]; then
  if [ -f "hr-inter-comlab/package.json" ]; then
    cd "hr-inter-comlab"
  elif [ -f "hr-inter-comlab.zip" ]; then
    echo "[INFO] Entpacke hr-inter-comlab.zip ..."
    if ! command -v unzip >/dev/null 2>&1; then
      if command -v apt-get >/dev/null 2>&1; then
        sudo apt-get update && sudo apt-get install -y unzip
      elif command -v dnf >/dev/null 2>&1; then
        sudo dnf install -y unzip
      elif command -v pacman >/dev/null 2>&1; then
        sudo pacman -Sy --noconfirm unzip
      fi
    fi
    unzip -o hr-inter-comlab.zip
    if [ -f "hr-inter-comlab/package.json" ]; then
      cd "hr-inter-comlab"
    fi
  fi
fi

if [ ! -f "package.json" ]; then
  echo "[FEHLER] package.json nicht gefunden!"
  echo "Bitte führe dieses Skript im entpackten 'hr-inter-comlab'-Ordner oder neben 'hr-inter-comlab.zip' aus."
  exit 1
fi

PORT="${PORT:-3000}"

# 1. Node.js >= 18 prüfen / installieren
NEED_NODE=0
if ! command -v node >/dev/null 2>&1; then
  NEED_NODE=1
else
  NODE_MAJOR=$(node -v | sed 's/v//' | cut -d. -f1)
  if [ "$NODE_MAJOR" -lt 18 ]; then
    echo "[INFO] Gefundene Node.js-Version ($(node -v)) ist zu alt (benötigt >= v18)."
    NEED_NODE=1
  else
    echo "[1/4] Node.js gefunden: $(node -v) (npm $(npm -v))"
  fi
fi

if [ "$NEED_NODE" -eq 1 ]; then
  echo "[1/4] Installiere Node.js 20 LTS..."
  if command -v apt-get >/dev/null 2>&1; then
    sudo apt-get update
    sudo apt-get install -y ca-certificates curl gnupg
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
  elif command -v dnf >/dev/null 2>&1; then
    sudo dnf install -y nodejs npm
  elif command -v pacman >/dev/null 2>&1; then
    sudo pacman -Sy --noconfirm nodejs npm
  elif command -v zypper >/dev/null 2>&1; then
    sudo zypper install -y nodejs20 npm20
  else
    echo "[FEHLER] Paketmanager nicht erkannt. Bitte installiere Node.js >= 18 manuell: https://nodejs.org"
    exit 1
  fi
  echo "      Installiert: $(node -v)"
fi

# 2. Pakete installieren
echo ""
echo "[2/4] Installiere Pakete (npm install)..."
npm install

# 3. Produktions-Build erstellen
echo ""
echo "[3/4] Erstelle Next.js Produktions-Build (npm run build)..."
npm run build

# 4. Firewall prüfen (ufw / firewalld)
echo ""
echo "[4/4] Prüfe Linux-Firewall für Port ${PORT}/tcp..."
if command -v ufw >/dev/null 2>&1 && sudo ufw status 2>/dev/null | grep -q "Status: active"; then
  if ! sudo ufw status | grep -q "${PORT}/tcp"; then
    read -r -p "      UFW-Firewall ist aktiv. Port ${PORT}/tcp für das LAN freigeben? [J/n]: " FW_ANS
    FW_ANS="${FW_ANS:-J}"
    if [[ "$FW_ANS" =~ ^[JjYy]$ ]]; then
      sudo ufw allow "${PORT}/tcp" comment "HR inter ComLab LAN Chat"
    fi
  else
    echo "      UFW-Regel für Port ${PORT}/tcp ist bereits aktiv."
  fi
elif command -v firewall-cmd >/dev/null 2>&1 && sudo firewall-cmd --state >/dev/null 2>&1; then
  if ! sudo firewall-cmd --list-ports | grep -q "${PORT}/tcp"; then
    read -r -p "      firewalld ist aktiv. Port ${PORT}/tcp freigeben? [J/n]: " FW_ANS
    FW_ANS="${FW_ANS:-J}"
    if [[ "$FW_ANS" =~ ^[JjYy]$ ]]; then
      sudo firewall-cmd --add-port="${PORT}/tcp" --permanent
      sudo firewall-cmd --reload
    fi
  else
    echo "      firewalld-Regel für Port ${PORT}/tcp ist bereits aktiv."
  fi
else
  echo "      Keine aktive Firewall-Blockade erkannt."
fi

chmod +x start-linux.sh 2>/dev/null || true

echo ""
echo "============================================================"
echo "  Installation abgeschlossen! Starte HR inter ComLab Server..."
echo "============================================================"
echo ""

# Browser im Hintergrund öffnen, falls Desktop-Session vorhanden
if [ -n "$DISPLAY" ] && command -v xdg-open >/dev/null 2>&1; then
  (sleep 3 && xdg-open "http://localhost:${PORT}" >/dev/null 2>&1) &
fi

export NODE_ENV=production
export PORT
exec node server.js
