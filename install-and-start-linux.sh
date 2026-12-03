#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

echo "============================================================"
echo "  HR inter ComLab v5 - Linux Setup (HTTPS, Voice & Rollen)"
echo "============================================================"
echo ""

# Automatisch Part 1-3 entpacken, falls sie neben dem Ordner liegen
for Z in hr-inter-comlab-v5-part1-core.zip hr-inter-comlab-v5-part2-frontend.zip hr-inter-comlab-v5-part3-assets.zip; do
  if [ -f "$Z" ]; then
    echo "[INFO] Entpacke $Z ..."
    unzip -o "$Z" >/dev/null
  elif [ -f "../$Z" ] && { [ ! -f "src/app/page.js" ] || [ ! -f "public/logo.svg" ]; }; then
    echo "[INFO] Entpacke ../$Z ..."
    (cd .. && unzip -o "$Z" >/dev/null)
  fi
done

if [ ! -f "package.json" ] && [ -f "hr-inter-comlab/package.json" ]; then
  cd "hr-inter-comlab"
fi

if [ ! -f "package.json" ]; then
  echo "[FEHLER] package.json nicht gefunden! Bitte alle 3 Parts in denselben Ordner entpacken."
  exit 1
fi

if [ ! -f "src/app/page.js" ]; then
  echo "[FEHLER] Frontend fehlt (src/app/page.js). Bitte auch hr-inter-comlab-v5-part2-frontend.zip in denselben Ordner entpacken."
  exit 1
fi

HTTPS_PORT="${HTTPS_PORT:-3443}"
HTTP_PORT="${HTTP_PORT:-3000}"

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

echo ""
echo "[2/4] Installiere Pakete (npm install)..."
npm install

echo ""
echo "[3/4] Erstelle Next.js Produktions-Build (npm run build)..."
npm run build

echo ""
echo "[4/4] Prüfe Linux-Firewall für Port ${HTTPS_PORT}/tcp (HTTPS) & ${HTTP_PORT}/tcp (Redirect)..."
if command -v ufw >/dev/null 2>&1 && sudo ufw status 2>/dev/null | grep -q "Status: active"; then
  if ! sudo ufw status | grep -q "${HTTPS_PORT}/tcp"; then
    read -r -p "      UFW-Firewall ist aktiv. Ports ${HTTPS_PORT}/tcp & ${HTTP_PORT}/tcp fürs LAN freigeben? [J/n]: " FW_ANS
    FW_ANS="${FW_ANS:-J}"
    if [[ "$FW_ANS" =~ ^[JjYy]$ ]]; then
      sudo ufw allow "${HTTPS_PORT}/tcp" comment "HR inter ComLab HTTPS"
      sudo ufw allow "${HTTP_PORT}/tcp" comment "HR inter ComLab HTTP Redirect"
    fi
  else
    echo "      UFW-Regel für Port ${HTTPS_PORT}/tcp ist bereits aktiv."
  fi
elif command -v firewall-cmd >/dev/null 2>&1 && sudo firewall-cmd --state >/dev/null 2>&1; then
  if ! sudo firewall-cmd --list-ports | grep -q "${HTTPS_PORT}/tcp"; then
    read -r -p "      firewalld ist aktiv. Ports ${HTTPS_PORT}/tcp & ${HTTP_PORT}/tcp freigeben? [J/n]: " FW_ANS
    FW_ANS="${FW_ANS:-J}"
    if [[ "$FW_ANS" =~ ^[JjYy]$ ]]; then
      sudo firewall-cmd --add-port="${HTTPS_PORT}/tcp" --permanent
      sudo firewall-cmd --add-port="${HTTP_PORT}/tcp" --permanent
      sudo firewall-cmd --reload
    fi
  else
    echo "      firewalld-Regel für Port ${HTTPS_PORT}/tcp ist bereits aktiv."
  fi
else
  echo "      Keine aktive Firewall-Blockade erkannt."
fi

chmod +x start-linux.sh 2>/dev/null || true

echo ""
echo "============================================================"
echo "  Installation abgeschlossen! Starte HR inter ComLab v5..."
echo "============================================================"
echo ""

if [ -n "$DISPLAY" ] && command -v xdg-open >/dev/null 2>&1; then
  (sleep 3 && xdg-open "https://localhost:${HTTPS_PORT}" >/dev/null 2>&1) &
fi

export NODE_ENV=production
export HTTPS_PORT
export HTTP_PORT
exec node server.js
