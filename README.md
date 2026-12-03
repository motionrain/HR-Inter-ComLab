# HR-Inter-ComLab

# HR inter ComLab

**HR inter ComLab** ist eine lokale, selbst gehostete Chat-Anwendung im Stil von Discord, entwickelt mit **Next.js**, **React**, **Tailwind CSS** und **Node.js (Socket.IO)**.

Die Anwendung ermöglicht schnelle Echtzeit-Kommunikation in Teams, Büros, Werkstätten oder im Heimnetzwerk – komplett ohne Cloud-Zwang, externe Server oder Benutzerkonten.

---

## ⚠️ Wichtiger Hinweis zum Verwendungszweck

> **Nur für den lokalen Einsatz (LAN / internes Netzwerk) bestimmt!**
>
> **HR inter ComLab** ist ausschließlich für den Betrieb in vertrauenswürdigen, internen Netzwerken (z. B. Firmen-LAN, lokales WLAN, Laborumgebung) konzipiert. Die Software verzichtet bewusst auf komplexe Authentifizierungs- und Verschlüsselungsmechanismen für das öffentliche Internet. **Bitte stelle diese Anwendung nicht direkt über das öffentliche Internet (Port-Forwarding o. Ä.) zur Verfügung.**

---

## ✨ Features

* **Discord-ähnliche Oberfläche:** Modernes Dark-Theme, responsives Design für Desktop und Smartphones im WLAN.
* **Eigene Channels:** Erstelle und verwalte eigene Text-Channels (inkl. Ungelesen-Zähler).
* **Echtzeit-Chat:** Sofortige Nachrichtenübertragung über Socket.IO, Tipp-Anzeige, Antworten/Zitieren und Online-Benutzerliste.
* **Bilder-Upload:** Direktes Hochladen von Bildern (PNG, JPG, GIF, WEBP bis 15 MB) per Button, Drag & Drop oder Zwischenablage (`Strg+V`), inklusive Vollbild-Ansicht.
* **Emojis & Reaktionen:** Integrierter Offline-Emoji-Picker sowie Reaktionen direkt unter Nachrichten.
* **QR-Code & LAN-Link:** Automatische Erkennung der lokalen IPv4-Adresse mit offline generiertem QR-Code und Kopier-Link zum schnellen Beitreten im Netzwerk.
* **100 % Lokal:** Alle Nachrichten, Channels und hochgeladenen Bilder werden ausschließlich lokal im Ordner `data/` gespeichert.

---

## 🚀 Installation & Start

### Windows (10 / 11)
1. Repository klonen oder ZIP entpacken.
2. Im Projektordner die Datei **`install-and-start-windows.bat`** ausführen (installiert bei Bedarf Node.js LTS, alle Pakete, erstellt den Build und richtet optional die Windows-Firewall für Port `3000` ein).
3. Für spätere Starts genügt ein Doppelklick auf **`start-windows.bat`**.

### Linux (Ubuntu, Debian, Fedora, Arch, openSUSE)
1. Repository klonen oder ZIP entpacken.
2. Im Terminal ausführen:
   ```bash
   chmod +x install-and-start-linux.sh start-linux.sh
   ./install-and-start-linux.sh
   ```
3. Für spätere Starts genügt **`./start-linux.sh`**.

Nach dem Start ist der Chat lokal unter `http://localhost:3000` sowie über die angezeigte LAN-IP (bzw. den QR-Code) für alle Geräte im selben Netzwerk erreichbar.

---

## 🛠️ Technologie-Stack

* **Frontend:** Next.js (App Router), React, Tailwind CSS
* **Backend:** Node.js, Socket.IO
* **Datenspeicherung:** Lokales Dateisystem (`data/store.json` & `data/uploads/`)

---

## 📄 Lizenz & Copyright

© 2026 Hans Richter
