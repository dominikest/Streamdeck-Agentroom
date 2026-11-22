# AgentsRoom Deck – Stream-Deck-Plugin für AgentsRoom

Steuert AgentsRoom vom Elgato Stream Deck aus: Diktat per Tastendruck, Freigaben beantworten,
wartende Agenten auf einen Blick, eine Taste pro Agent oder Projekt, gespeicherte Prompts,
Screenshot an den Agenten und beliebige AgentsRoom-Kürzel.

Windows, Stream Deck 7.1 oder neuer (getestet mit 7.6), keine weiteren Abhängigkeiten:
Node 24 bringt Stream Deck selbst mit, der Tastatur-Teil ist ein PowerShell-Skript.

> Inoffizielles Community-Plugin, nicht von den Machern von AgentsRoom. Es nutzt nur deren
> dokumentierte Schnittstellen (Local status API, `agentsroom://`-Links, Tastenkürzel, Webhook-Trigger).

## Aktionen (Kategorie „AgentsRoom Deck“)

| Aktion | Was sie macht | Braucht Status-API |
|---|---|---|
| **Diktat** | Gedrückt halten = sprechen (Push-to-Talk über `Ctrl+Shift+D`), loslassen = Text landet im Entwurf. Danach wird die Taste 20 s lang zur grünen **Senden**-Taste: antippen schickt ab, erneut halten diktiert weiter. Wahlweise automatisch senden nach einstellbarer Wartezeit (Countdown, Antippen bricht ab) oder gar nicht. | nein |
| **Senden** | Holt AgentsRoom nach vorne und drückt Enter: schickt den Entwurf des fokussierten Agenten ab. | nein |
| **Freigabe beantworten** | Springt zum am längsten wartenden Agenten (`Ctrl+Shift+I`) und antwortet: *Ja* (`1`), *Immer ja* (`2`), *Nein* (`Esc`) oder eigene Taste. Leuchtet grün mit Anzahl, wenn jemand wartet. | ja (Sicherheitsprüfung) |
| **Wartende Agenten** | Große Zahl: wie viele Agenten auf dich warten (rot), darunter wie viele arbeiten. Drücken springt zum ältesten. | ja |
| **Agent** | Ein Agent pro Taste mit Live-Farbe (grün bereit, blau arbeitet, rot wartet, orange Problem, grau offline). Drücken öffnet ihn, **halten diktiert direkt an diesen Agenten**. | ja |
| **Projekt** | Zeigt, ob im Projekt jemand arbeitet oder wartet. Drücken wechselt dorthin. | ja |
| **Prompt senden** | Gespeicherter Text („Mach weiter“, „Tests ausführen“ …) wird in den fokussierten oder gewählten Agenten getippt und abgeschickt – oder signiert an einen Webhook-Trigger geschickt. | nur für Agent-Auswahl |
| **Screenshot an Agent** | Bildschirmausschnitt aufnehmen und an den fokussierten Agenten hängen (`Ctrl+Alt+Shift+P`). | nein |
| **Voice Mode sprechen** | Push-to-Talk eines offenen Voice-Mode-Panels (`Alt+Shift+V`). | nein |
| **AgentsRoom-Kürzel** | Suche (`Ctrl+K`), Open Space, Seitenleiste, Neues Projekt, Esc oder ein eigenes Kürzel. | nein |

Alle Kürzel sind pro Taste änderbar, falls du sie in AgentsRoom umgelegt hast.

## Installation (für alle)

Voraussetzungen: Windows 10/11, Stream Deck **7.1 oder neuer**, AgentsRoom Desktop.

1. Die Datei `io.github.dominikest.agentsroom-deck.streamDeckPlugin` aus den
   [Releases](https://github.com/dominikest/Streamdeck-Agentroom/releases) herunterladen und doppelklicken
   → Stream Deck fragt nach, **Installieren**. Kein Neustart, keine Kommandozeile.
2. **Status-API einschalten** (für Live-Status, Agent-/Projekt-Tasten und die Freigabe-Prüfung):
   AgentsRoom › Einstellungen › Dev tools › **Local status API**. Sie lauscht nur auf `127.0.0.1`
   und verlangt ein Token aus `%USERPROFILE%\.agentsroom\local-api.json`.
3. Aktionen aus der Kategorie **AgentsRoom Deck** auf Tasten ziehen und rechts einstellen.

Update: neue `.streamDeckPlugin`-Datei doppelklicken; Tasten und Einstellungen bleiben erhalten.
Deinstallieren: Stream Deck › Einstellungen › Plugins › AgentsRoom Deck › Deinstallieren.

## Paket bauen und weitergeben

`pack.ps1` prüft das Manifest mit Elgatos offiziellem CLI und erzeugt
`dist\io.github.dominikest.agentsroom-deck.streamDeckPlugin` (ein ZIP des Plugin-Ordners, ohne Logs, siehe `.sdignore`).
Diese eine Datei kann man weitergeben.

Entwickler-Installation (Ordner verlinkt statt kopiert, Änderungen nach Stream-Deck-Neustart aktiv):
`install.ps1` / `uninstall.ps1`.

> **Achtung auf dem Entwickler-Rechner:** Vor dem Doppelklick auf das Paket erst `uninstall.ps1`
> ausführen. Sonst ersetzt Stream Deck den verlinkten Ordner – und könnte dabei über die
> Verknüpfung die Quelldateien löschen.

## Prompt per Webhook (optional)

Der Modus „Eintippen“ braucht keine Einrichtung. Für den Modus „Webhook-Trigger“ (zuverlässig,
auch wenn der Agent gerade arbeitet – der Text wartet dann in der Schlange):

1. AgentsRoom › Trigger › Neuer Trigger › **Webhook**, Quelle **Any service (JSON)**, Replay-Schutz an.
2. Ausführer **Existing project agent** → Agent wählen, Anti-burst **One run per call**.
3. Prompt: `{{event.body}}` (der Text der Taste), speichern, aktivieren.
4. URL und Signing secret in die Taste eintragen.

Das Secret liegt im Stream-Deck-Profil dieses Rechners (wie jede Tasten-Einstellung).

## Sicherheit – was das Plugin darf und was nicht

- **Tastatur:** Ein einziger Hilfsprozess (eingebettetes PowerShell-Skript, Quelle `src/native/win-input.ps1`) drückt Tasten und holt das
  AgentsRoom-Fenster nach vorne. Er kennt nur feste Befehle (fokussieren, Tasten drücken/loslassen,
  Text tippen, `agentsroom://`-Link öffnen) und lehnt alles andere ab – auch jede andere URL.
- **Keine hängenden Tasten:** Gehaltene Tasten werden beim Loslassen, beim Verschwinden der Taste,
  nach spätestens 5 Minuten und beim Beenden/Absturz des Plugins freigegeben.
- **Senden nach dem Diktat:** AgentsRoom meldet nicht, wann der Text eingefügt ist. Deshalb sendet
  die Diktat-Taste standardmäßig erst auf deinen Tipp; der Auto-Modus wartet eine feste Zeit. Senden
  wird nur nach einer echten Aufnahme (ab 1 s) angeboten, damit ein versehentlicher Tipper nie einen
  alten Entwurf abschickt.
- **Freigaben:** Standardmäßig wird nur geantwortet, wenn die Status-API wirklich einen wartenden
  Agenten meldet. Standard-Antwort ist `1`, nicht Enter: ein verirrtes „1“ steht sichtbar im
  Entwurf, ein verirrtes Enter würde ihn abschicken.
- **Prompts:** In einen Agenten, der gerade auf eine Antwort wartet, wird nicht getippt (ein Enter
  könnte sonst eine Rechte-Abfrage bestätigen).
- **Status-API:** nur lesend; das Plugin nutzt keine schreibenden Endpunkte.
