![HR inter ComLab Banner](./brand-assets/github-banner.png)

# HR inter ComLab (v5)

**HR inter ComLab** ist eine lokale Echtzeit-Chat- und Sprachchat-Anwendung im Discord-Stil auf Basis von **Next.js, React, Tailwind CSS, WebRTC und Node.js (Socket.IO)** — **100 % lokal** für dein internes Netzwerk (LAN / WLAN).

---

## Verwendungszweck (Nur lokal!)

> **Wichtiger Hinweis:** Diese Software ist **ausschließlich für den internen, lokalen Einsatz** innerhalb eines vertrauenswürdigen Heim-, Labor- oder Firmennetzwerks (LAN / WLAN) gedacht.
>
> * Alle Nachrichten, Profile, Emojis, Zertifikate und hochgeladenen Bilder bleiben zu **100 % lokal** auf dem Host-Gerät (`data/`).
> * Keine Cloud, kein externer STUN/TURN-Server, kein Datenabfluss ins Internet.

---

## Alle Features in v5

* **Lokale Voice-Channels (Sprachchat im LAN):** WebRTC Peer-to-Peer mit automatischem lokalem HTTPS (`3443`), grüner Sprechanzeige, Mikrofon-Wechsel, Einzel-Lautstärkereglern und Modus „Nur Zuhören“.
* **Master-Admin, Admin-Rolle & Discord-Moderation:**
  * Master-Admin kann die **Admin-Rolle** an vertrauenswürdige Mitglieder vergeben.
  * Master-Admin & Admins können andere Mitglieder per Klick auf deren Profil oder im Voice-Channel **serverseitig stummschalten**, **in andere Sprach-Channels verschieben**, **aus dem Sprach-Channel trennen** oder **vom Server kicken** (mit Hierarchieschutz).
* **Benutzer-Profile & Status:**
  * Eigenes **Profilbild** hochladen (PNG, JPG, GIF, WEBP), **Position bei der Arbeit**, **Tagesspruch** und **Über mich** hinterlegen.
  * Status-Auswahl: **Online**, **Abwesend**, **Beschäftigt**, **Nicht stören** (unterdrückt Benachrichtigungstöne), **Unsichtbar** sowie **benutzerdefinierter Status** (direkt über die untere Benutzerleiste wechselbar).
* **Eigene Emojis hochladen:** Direkt im Emoji-Picker eigene PNG-/GIF-/WEBP-Emojis hochladen und per `:name:` im Chat (inkl. Jumbo-Ansicht) sowie als Reaktion verwenden.
* **Prioritäts-Farben für Channels:** Jeder Text- und Sprach-Channel kann farblich markiert werden (Voreinstellungen wie *Kritisch*, *Wichtig*, *Aktiv*, *Technik* + freie Farbauswahl).

---

## Installation aus den 3 ZIP-Parts

Alle 3 ZIP-Archive enthalten denselben Zielordner `hr-inter-comlab/`:

1. **`hr-inter-comlab-v5-part1-core.zip`** — Server, Backend, Konfiguration & Windows/Linux-Installer
2. **`hr-inter-comlab-v5-part2-frontend.zip`** — Next.js / React / Tailwind Benutzeroberfläche (`src/`)
3. **`hr-inter-comlab-v5-part3-assets.zip`** — Logos, App-Icons, Favicons & GitHub-Banner (`public/` & `brand-assets/`)

### Windows (10 / 11)
1. Alle 3 ZIP-Dateien in **denselben Zielordner** entpacken *(oder Part 1 entpacken und Part 2 & 3 einfach daneben liegen lassen — das Setup-Skript entpackt sie automatisch mit!)*.
2. Im Ordner `hr-inter-comlab` die **`install-and-start-windows.bat`** per Doppelklick starten.
3. Für spätere Starts genügt **`start-windows.bat`**.

### Linux
```bash
unzip -o hr-inter-comlab-v5-part1-core.zip
unzip -o hr-inter-comlab-v5-part2-frontend.zip
unzip -o hr-inter-comlab-v5-part3-assets.zip
cd hr-inter-comlab
chmod +x install-and-start-linux.sh start-linux.sh
./install-and-start-linux.sh
```
Für spätere Starts reicht **`./start-linux.sh`**.

### Update von v1–v4
Deinen bestehenden Ordner `data/` einfach in den neuen `hr-inter-comlab`-Ordner kopieren — alle vorhandenen Benutzer, Channels, Nachrichten und Bilder werden beim ersten Start automatisch auf v5 migriert.

---

© 2026 Hans Richter
