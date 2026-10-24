# Anpassungen

## Welteneinstellungen

Einige Welteinstellungen können nur von der SL gesetzt werden und tauchen im Einstellungsdialog
für Spielerinnen garnicht auf. Sie lassen sich über den letzten Tab in der Seitenleiste öffnen.

![worldsettings](img/world_settings.png)

- **Platzbedarf berücksichtigen**: Platzbedarf ist eine Hausregel aus Ilaris Advanced. Ohne Haken wird der Platzbedarf nicht angezeigt und in Berechnungen als 0 angenommen. Änderung dieser Einstellungen benötigt einen Neustart von Foundry
- **Echte Patzer und Krits** (persönliche Präferenz der Entwickler): Die Worldsetting ist für alle gedacht, die es nicht mögen, dass eine 1 kein Patzer ist, weil die Probe mit einem Würfelwurf von 1 gelungen wäre oder es kein Krit mit 20 ist, weil die Probe mehr als eine 20 benötigen würde.
- **Energiekosten-Einstellung einschränken**: Wenn aktiviert, können Energiekosten nur bei Unitatio-Vorteil oder nicht-numerischen Kosten gesetzt werden. Wenn deaktiviert, können Energiekosten immer manuell gesetzt werden.
- **Hexagonale Token-Bilder**: Wenn aktiviert, werden Charakterbilder auf Hexfeld-Karten als Hexagone zugeschnitten. Dies verbessert die visuelle Darstellung von Token auf Karten mit Hexfeld-Gittern, indem die Token-Bilder an die Form der Hexfelder angepasst werden.
- **Charakter-Synchronisation Button ausblenden**: Als Option, wenn man seinen Charakter nicht über den Sync-Button updaten will. Wenn aktiviert, wird der Button "Charakter mit Kompendium-Vorteilen Synchronisieren" auf dem Heldensheet ausgeblendet.

## Nebeneffekte

Im Tab **Allgemein** kann die Spielleitung Nebeneffekte einzeln verwalten: Anzeigename, Standard-Prüfattribut und Regelwirkung. Die Auswahl **Regelwirkung** beschreibt die Folge einer misslungenen Probe; zur Wahl stehen die sechs bereits umgesetzten Folgen. Das Prüfattribut wird separat konfiguriert, während die auslösende Schadens- oder Zauberregel die Probe und ihre Schwierigkeit bestimmt. Der technische Key eines Nebeneffekts bleibt nach dem Anlegen fest, damit bestehende Zauber und Schadensarten weiter darauf verweisen können. In der Schadensart wird der Nebeneffekt per Suche nach seinem Anzeigenamen ausgewählt; gespeichert wird sein Key. Frei eingegebene, unbekannte Namen werden nicht übernommen.

Die Voreinstellungen sind Nachbrennen (Feuer, KO), Erfrieren (Eis, KO), Ertränken (Wasser, GE), Fesseln (Humus, GE), Niederschmettern (Erz, KK) und Zurückstoßen (Luft, KK). Eine eigene Zuordnung der Spielleitung hat Vorrang. Fehlt in einer älteren Welt eine solche Zuordnung, ergänzt **Fehlende Standard-Nebeneffekte ergänzen** sie zunächst nur in der geöffneten Liste. Prüfe die Änderung und speichere erst danach die Einstellungen; vorhandene Zuordnungen werden dabei nicht überschrieben.

Mit **Standard-Nebeneffekte und Zuordnungen zurücksetzen** lassen sich die sechs Standard-Nebeneffekte samt ihren Zuordnungen zu vorhandenen Standard-Schadensarten wiederherstellen. Ein Bestätigungsdialog nennt die betroffenen Zuordnungen und erklärt, dass eigene Nebeneffekte und Schadensarten, andere Eigenschaften sowie übrige Einstellungen erhalten bleiben. Entfernte Standard-Schadensarten werden nicht neu angelegt. Zauber und eigene Schadensarten, die einen Standard-Nebeneffekt verwenden, nutzen danach wieder dessen Standarddefinition. Nach der Bestätigung erscheinen die Änderungen zur Prüfung im Einstellungsdialog; erst **Einstellungen speichern** übernimmt sie für die Welt. **Abbrechen** oder Schließen ohne Speichern verwirft sie.

Schadensart-Keys dürfen nur Buchstaben, Zahlen und Unterstriche enthalten. Leerzeichen oder andere Sonderzeichen sind ungültig. Bestehende Keys können wegen gespeicherter Verweise nicht geändert werden.

Verursacht ein einzelner Angriff mindestens zwei Wunden, würfelt die betroffene Person selbst eine Attributsprobe gegen 20. Jede weitere Wunde aus demselben Angriff erhöht die Schwierigkeit um 4. Ältere Wunden zählen nicht mit.

Bei Wirkungen ohne Schaden werden die gewünschten Nebeneffekte direkt im Pre-Effect ausgewählt. Die dort angegebene Gegenprobe (Fertigkeit mit optionalem Talent oder Attribut) gilt für alle ausgewählten Nebeneffekte gemeinsam. Ihre Schwierigkeit steigt um 4 je Stufe Mächtige Magie. Fehlt die Probenart, gilt das Prüfattribut der optional zugeordneten Schadensart oder der Standard des Nebeneffekts. Sind mehrere Nebeneffekte mit unterschiedlichen Standardattributen ausgewählt, muss die Probenart ausdrücklich angegeben werden.

Handlungsunfähigkeit und Festhalten bleiben derzeit sichtbare Marker; Zurückstoßen meldet die Verschiebung an Spielleitung und Zielbesitzende. Token werden dadurch nicht automatisch versetzt.

## Ilaris-Modifikatoren auf Active Effects

Die Welteinstellung **Übernatürliche Effekte stapeln** steuert die Auflösung: `Ilaris` (Voreinstellung) wählt für jeden passenden Wert getrennt den stärksten positiven und den stärksten negativen übernatürlichen Modifikator. `Foundry` addiert alle Ilaris-Modifikatoren; bestehende Effekte müssen dafür nicht neu angelegt werden.

Der Reiter **Ilaris-Modifikatoren** eines Active Effects ist für kontextabhängige Werte wie AT, VT, TP/Waffenschaden, Fertigkeiten, Talente und Situationen vorgesehen. Native Foundry-**Änderungen** bleiben für unbedingte `system.*`-Pfade erhalten.

- Übernatürliche Komponenten mit _Stärkster übernatürlicher Effekt_ konkurrieren nur im gleichen Probe-Kontext. Der stärkste positive und der stärkste negative Wert wirken gleichzeitig; `-5` verdrängt also `-3`.
- Eine Fertigkeits-, Talent- oder Situationsauswahl begrenzt den Geltungsbereich. Beispielsweise unterdrückt ein übernatürliches `+2 AT` für Klingenwaffen ein allgemeines übernatürliches `+1 AT` nur bei Klingenwaffen.
- Hauptattribute (MU, KL, IN, CH, FF, GE, KO, KK) sind immer Probenmodifikatoren. Sie verändern weder den vorbereiteten Attributswert noch abgeleitete Werte wie GS.
- Alle Vorteile bleiben gewöhnliche, additive Modifikatoren – auch magische und karmale Vorteile.
- Ilaris-Schadensmodifikatoren werden erst nach Manövern an die Schadensformel angehängt. Ein Hammerschlag verändert daher weder ihre Vergleichsstärke noch ihren Beitrag.

Angewendete Ilaris-Modifikatoren und ihre Quellen stehen immer in der Modifikatorübersicht. Unterdrückte Komponenten werden nicht dauerhaft ausgeblendet: Das Auge-durchgestrichen-Symbol öffnet bei Bedarf die Begründung und die betroffenen Komponenten.

### Automatisierung

- **Scene-Umgebungseinstellungen verwenden**: Wenn aktiviert, werden Licht und Wetter aus den Scene-Einstellungen automatisch in Fernkampf-Dialogen vorausgewählt. Die Umgebungsbedingungen können direkt im Szene-Config Menü gesetzt werden.
- **Zielauswahl-System verwenden**: Wenn aktiviert, werden in Kampfdialogen die Zielauswahl-Funktion und automatische Verteidigungsaufforderungen angezeigt. Dies ermöglicht es, Ziele für Angriffe auszuwählen und sendet automatisch Verteidigungsprompts an die angegriffenen Akteure. Bei Fernkampfangriffen können Ziele mit Schilden oder durch Ausweichen mit Akrobatik verteidigen.

### LLM / KI-Einstellungen

Diese Einstellungen ermöglichen KI-Vorschläge für Pre-Effects von Zaubern, Liturgien und Anrufungen.
Die Einstellungen sind **lokal** — sie werden nur im Browser der SL gespeichert und nie mit der Welt synchronisiert.
Nicht-SL-Spieler:innen sehen diese Felder nicht.

- **LLM API URL**: Die URL des OpenAI-kompatiblen Chat-Completions-Endpunkts. Unterstützte Anbieter:

    | Anbieter       | URL                                             | Modell-Beispiel |
    | -------------- | ----------------------------------------------- | --------------- |
    | OpenAI         | `https://api.openai.com/v1/chat/completions`    | `gpt-4o`        |
    | OpenRouter     | `https://openrouter.ai/api/v1/chat/completions` | `openai/gpt-4o` |
    | DeepSeek       | `https://api.deepseek.com/v1/chat/completions`  | `deepseek-chat` |
    | Ollama (lokal) | `http://localhost:11434/v1/chat/completions`    | `llama3`        |

- **LLM API Key**: Der API-Schlüssel für den Dienst. Wird als Passwort-Feld maskiert und nur im Browser gespeichert.
- **LLM Model**: Das zu verwendende Modell (z.B. `gpt-4o`, `deepseek-chat`).

Nach der Konfiguration erscheint für die SL ein "🤖 Generieren"-Button im Pre-Effects-Bereich.
Die KI bewertet Regelbestandteile und schlägt unterstützte Automatisierung vor. Der Item-Bogen zeigt
die Einstufung, weiterhin manuell zu spielende Regeln und den Vergleich mit vorhandenen Feldern.
Erst nach Prüfung und ausdrücklicher Übernahme der ausgewählten Felder wird das Item geändert.
Bestehende Werte müssen einzeln zur Ersetzung ausgewählt werden; Schließen und Fehler lassen das Item unverändert.
Rein erzählerische Wirkungen können einen Marker erhalten. Für nicht unterstützte Mechanik zeigt der
Vorschlag Hinweise, aber keine automatische Übernahme. Die SL muss jede Regelinterpretation prüfen,
insbesondere bei Hausregeln.
