![HR inter ComLab Banner](./brand-assets/github-banner.png)

# HR inter ComLab

**HR inter ComLab** ist eine lokale, leichtgewichtige Echtzeit-Chat-Anwendung im Discord-Stil auf Basis von **Next.js, React, Tailwind CSS und Node.js (Socket.IO)**.

---

## Verwendungszweck (Nur lokal!)

> **Wichtiger Hinweis:** Diese Software ist **ausschließlich für den internen, lokalen Einsatz** innerhalb eines vertrauenswürdigen Heim-, Labor- oder Firmennetzwerks (LAN / WLAN) konzipiert.
>
> * Alle Nachrichten, Channels und hochgeladenen Bilder bleiben zu **100 % lokal** auf dem Host-Gerät (`data/store.json` und `data/uploads/`).
> * Es findet **keine Cloud-Anbindung** und **kein Datenaustausch mit externen Servern** statt.
> * **Nicht für den direkten Betrieb im öffentlichen Internet gedacht** (kein externes Account-/Passwortsystem, standardmäßig unverschlüsseltes lokales HTTP für einfachen LAN-Zugriff per QR-Code).

---

## Features

* **Discord-Oberfläche (Dark Theme):** Optimiert für Desktop & Smartphones im selben WLAN.
* **Eigene Channels:** Channels anlegen, verwalten und löschen inkl. Ungelesen-Zähler.
* **Echtzeit-Chat:** Live-Nachrichten, Tipp-Anzeige („tippt gerade...“), Antworten/Zitieren, Online-Liste und Suche.
* **Bilder hochladen:** Per Button, Drag & Drop oder Zwischenablage (`Strg+V`) bis 15 MB inkl. Lightbox-Ansicht.
* **Emojis & Reaktionen:** Eingebauter, durchsuchbarer Offline-Emoji-Picker und Reaktionen direkt an Nachrichten.
* **QR-Code & Netzwerk-Link:** Erkennt automatisch die lokale LAN-IP und erzeugt einen Offline-QR-Code zum sofortigen Beitreten per Smartphone.
* **Eigenes Icon- & Logo-Set:** Komplett eingebunden (Favicon, Apple Touch Icon, PWA-Manifest, SVG- & PNG-Logos, Multi-Size `.ico` und GitHub-Banner).

---

## Enthaltene Logos & Icons

| Pfad | Inhalt |
| :--- | :--- |
| `public/logo.svg` & `public/favicon.svg` | Skalierbares Hauptlogo / App-Icon |
| `public/favicon.ico` & `brand-assets/hr-inter-comlab.ico` | Multi-Size Windows/Browser-Icon (`16` bis `256 px`) |
| `public/icons/icon-*.png` | PNG-Icon-Set (`16`, `32`, `48`, `64`, `128`, `180`, `192`, `256`, `512 px`) |
| `public/manifest.json` | Web App Manifest (für Smartphone Home-Bildschirm) |
| `brand-assets/logo-horizontal-dark.*` & `light.*` | Horizontale Wort-Bild-Marke (SVG & PNG, Dark/Light) |
| `brand-assets/github-banner.png` | GitHub-Header / Social-Preview-Banner (`1280×640`) |

---

## Installation & Start

### Windows (10 / 11)
1. ZIP-Archiv entpacken.
2. Im Ordner `hr-inter-comlab` die Datei **`install-and-start-windows.bat`** per Doppelklick ausführen:
   * Prüft auf Node.js und installiert bei Bedarf Node.js LTS.
   * Installiert alle Pakete (`npm install`) und erstellt den Produktions-Build (`npm run build`).
   * Richtet auf Wunsch die Windows-Firewall-Regel für Port `3000` (Privates Netzwerk) ein.
   * Startet den Server und öffnet den Chat im Browser.
3. Für spätere Starts reicht **`start-windows.bat`**.

### Linux (Ubuntu, Debian, Mint, Fedora, Arch, openSUSE)
```bash
cd hr-inter-comlab
chmod +x install-and-start-linux.sh start-linux.sh
./install-and-start-linux.sh
```
Für spätere Starts reicht `./start-linux.sh`.

### Port ändern (optional)
* **Linux:** `PORT=4000 ./start-linux.sh`
* **Windows:** `set PORT=4000 && start-windows.bat`

---

© 2026 Hans Richter
