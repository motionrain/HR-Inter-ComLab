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

## Screenshot

![HR inter ComLab Banner](./brand-assets/hr-comlab.png)

### Windows (10 / 11)
1. Alle 3 ZIP-Dateien in **denselben Zielordner** entpacken *(oder Part 1 entpacken und Part 2 & 3 einfach daneben liegen lassen — das Setup-Skript entpackt sie automatisch mit!)*.
2. Im Ordner `hr-inter-comlab` die **`install-and-start-windows.bat`** per Doppelklick starten.
3. Für spätere Starts genügt **`start-windows.bat`**.

### Linux
```bash
cd hr-inter-comlab
chmod +x install-and-start-linux.sh start-linux.sh
./install-and-start-linux.sh
```
Für spätere Starts reicht **`./start-linux.sh`**.

### Update 5.1 Neuheiten
Alle Dateiformate ohne Größenlimit: Über das +-Symbol, per Drag & Drop oder Strg+V lassen sich ab sofort alle Dateitypen versenden (Videos, PDFs, ZIPs, ISOs, Dokumente, Programme usw.) — auch mehrere Dateien gleichzeitig. Uploads werden auf dem Server direkt auf die Festplatte gestreamt (kein RAM-Limit) und im Browser mit Live-Fortschrittsbalken (MB / GB, %) und Abbrechen-Button angezeigt.

Videos & Audio direkt im Chat abspielen: Hochgeladene Videos (.mp4, .webm, .mov, .m4v, .ogv, .mkv) und Audiodateien erscheinen direkt als eingebetteter Player mit Vor-/Zurückspulen (Accept-Ranges: bytes) sowie Download-Button mit Original-Dateinamen.

Code-Blöcke & Inline-Code: Entweder direkt im Chat mit ```js ... ``` (oder `inline code`) schreiben oder den neuen </>-Button in der Eingabeleiste nutzen (mit Sprachauswahl, Tab-Einrückung, Syntax-Färbung und Kopieren-Button).

Link-Vorschauen & Video-Links: Links im Chat erzeugen automatisch eine Vorschaukarte (Titel, Beschreibung, Vorschaubild — auch für lokale LAN-Webdienste). YouTube-, Vimeo- und direkte .mp4/.webm-Links lassen sich direkt im Chat abspielen.

DeprecationWarning behoben: url.parse() wurde in server.js vollständig durch new URL(...) ersetzt.

---

© 2026 Hans Richter
