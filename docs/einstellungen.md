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

### Kompendien und sephrasto.de

Im Tab Kompendien legt die SL fest, in welchen Kompendien das System Fertigkeiten, Talente, Vorteile,
Waffen, Manöver und Waffeneigenschaften sucht. Der Import einer Gruppe von sephrasto.de
([FAQ](faq.md#wie-halte-ich-eine-ganze-gruppe-von-sephrastode-aktuell)) trägt die Kompendien der
importierten Hausregeln dort automatisch ein, jedes genau einmal. Sie lassen sich wie alle anderen
wieder abwählen; ein abgewähltes Kompendium trägt eine spätere Aktualisierung nicht wieder ein.

Die Kompendien eines Hausregelwerks von sephrasto.de gelten nur für die Charaktere, die mit
diesem Regelwerk importiert wurden. Für sie ersetzt ein Hausregel-Manöver, eine Waffeneigenschaft
oder ein anderer Eintrag den gleichnamigen des Systems. Alle anderen Akteure (nicht verknüpfte,
über den eigenen XML-Link verknüpfte, Kreaturen, Charaktere auf den Grundregeln oder eines anderen
Hausregelwerks) sehen weiter die Einträge, die sie ohne die Hausregeln hätten. Nur einen Namen, den
kein anderes Kompendium kennt, finden auch sie im Hausregel-Kompendium, etwa beim XML-Import eines
Charakters, der mit diesen Hausregeln gebaut wurde. Die Reihenfolge der Kompendien in den Listen
spielt dafür keine Rolle.

Von Hand eingetragene Kompendien (auch ein [manueller Regelimport](hausregeln.md)) gelten für alle.
Enthalten zwei davon ein Manöver gleichen Namens, stehen beide im Angriffsdialog.

Die Kompendien für **abgeleitete Werte** werden von der Synchronisation nie eingetragen, weil das die
Berechnung für alle Charaktere der Welt ändern würde. Wer die abgeleiteten Werte eines Hausregelwerks
nutzen will, wählt dessen Kompendium dort selbst aus.

Nach einem Import mit neuen Kompendien empfiehlt die Zusammenfassung, die Welt neu zu laden (F5),
damit alle offenen Fenster und Auswahllisten die neuen Kompendien kennen.

## Nebeneffekte

Im Tab **Allgemein** kann die Spielleitung Nebeneffekte einzeln verwalten: Anzeigename, Standard-Prüfattribut und Regelwirkung. Die Auswahl **Regelwirkung** beschreibt die Folge einer misslungenen Probe; zur Wahl stehen die sechs bereits umgesetzten Folgen. Das Prüfattribut wird separat konfiguriert, während die auslösende Schadens- oder Zauberregel die Probe und ihre Schwierigkeit bestimmt. Der technische Key eines Nebeneffekts bleibt nach dem Anlegen fest, damit bestehende Zauber und Schadensarten weiter darauf verweisen können. In der Schadensart wird der Nebeneffekt per Suche nach seinem Anzeigenamen ausgewählt; gespeichert wird sein Key. Frei eingegebene, unbekannte Namen werden nicht übernommen.

Die Voreinstellungen sind Nachbrennen (Feuer, KO), Erfrieren (Eis, KO), Ertränken (Wasser, GE), Fesseln (Humus, GE), Niederschmettern (Erz, KK) und Zurückstoßen (Luft, KK). Eine eigene Zuordnung der Spielleitung hat Vorrang.

Die Spielleitung hat für **Nebeneffekte** und **Schadensarten** jeweils zwei getrennte Aktionen. **Standard-Nebeneffekte zurücksetzen** und **Standard-Schadensarten zurücksetzen** setzen sämtliche Felder der noch vorhandenen Standardeinträge zurück; selbst angelegte Einträge bleiben erhalten und gelöschte Standards bleiben gelöscht. **Fehlende Standard-Nebeneffekte wiederherstellen** und **Fehlende Standard-Schadensarten wiederherstellen** ergänzen nur gelöschte Standardeinträge; vorhandene Einträge bleiben unverändert. Ein Standard wird an seinem technischen Key erkannt, nicht an seinem Anzeigenamen. So erhält beispielsweise eine umkonfigurierte Schadensart `FEUER` beim Zurücksetzen wieder Nachbrennen und ihr Standard-Prüfattribut.

Wenn eine zurückgesetzte oder wiederhergestellte Schadensart auf einen fehlenden Nebeneffekt verweist, nennt der Bestätigungsdialog beide Einträge und ihre Keys. Die Aktion ist dennoch möglich; die betreffende Regelwirkung bleibt aus, bis der Nebeneffekt gesondert wiederhergestellt wird. Die fehlende Zuordnung bleibt in der Liste sichtbar.

**Alle Ilaris-Einstellungen zurücksetzen** setzt bei der Spielleitung alle in diesem Dialog bearbeitbaren Welt- und eigenen lokalen Einstellungen auf die registrierten Standards. Das ersetzt auch die beiden Listen vollständig und entfernt selbst angelegte Nebeneffekte und Schadensarten. Der Bestätigungsdialog weist darauf hin; nach dem Speichern können eigene Einträge nur aus einer Weltsicherung wiederhergestellt werden. Spielerinnen und Spieler sehen stattdessen **Meine Ilaris-Einstellungen zurücksetzen**; diese Aktion betrifft nur die drei eigenen, hier sichtbaren lokalen Einstellungen. Interne Einstellungen, fremde lokale Einstellungen und andere Module sind ausgeschlossen.

Alle fünf Aktionen zeigen zunächst nur einen Entwurf im Einstellungsdialog. **Abbrechen** im Bestätigungsdialog oder Schließen der Einstellungen ohne **Einstellungen speichern** schreibt nichts. Änderungen, die nach einem Reset von Hand vorgenommen werden, gelten beim Speichern. Schlägt ein Schreibvorgang fehl, bleibt der Dialog zur Korrektur geöffnet.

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
