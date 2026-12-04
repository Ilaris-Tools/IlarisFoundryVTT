# Pre-Effect-Beta: Was bei Zaubern und Liturgien funktioniert

Dieser Leitfaden zeigt die wichtigsten Fälle mit Bild und Text. Der **Beta-Stand im Item-Blatt** beschreibt den geprüften mitgelieferten Kompendiumseintrag. Bei einer Kopie auf dem Charakter ist er als _Stand der Kompendiumvorlage_ gekennzeichnet: Eigene Änderungen an Regeln oder Effekten musst du zusätzlich prüfen. Die [vollständige Liste aller 814 Zauber und Liturgien](pre-effect-beta.md) nennt jeden geprüften Eintrag.

In Foundry findest du die bebilderten Übungen unter **Hilfe & Dokumentation → Guides & Tutorials → Übersicht: Zauber, Liturgien & Pre-Effects**. Prüfe vor dem Synchronisieren, welche eigenen Anpassungen du behalten möchtest.

Du möchtest einen eigenen Effekt Schritt für Schritt anlegen? Die [bebilderten Pre-Effect-Tutorials](pre-effect-authoring-tutorials.md) führen vom bearbeitbaren Zauber bis zum Test im Spiel.

## Vollständig oder bereits umgesetzt und geprüft

Foundry wendet die geprüfte mechanische Wirkung nach der Probe an. Öffne das Item und sieh dir unter **Automatisierung** die Pre-Effects, Ziele und gegebenenfalls die Dauer an. Die normale Zauber- oder Liturgieprobe und die Kosten laufen weiter über den gewohnten Probendialog.

![Schadenswirkung im aktuellen Zauberblatt: Wert 4W6 und Schadenstyp Profan](assets/pre-effect-tutorials/damage-effect.png)

_Im Item-Blatt werden die automatischen Wirkungen festgelegt; Markierung 1 zeigt Wert und Schadenstyp. Der Beta-Stand sagt, wie vollständig der mitgelieferte Eintrag geprüft wurde._

### Übernatürliche Modifikatoren stapeln

Die Welteinstellung **Übernatürliche Effekte stapeln** bestimmt die Regel für alle passenden übernatürlichen Ilaris-Modifikatoren. Im Modus **Ilaris** wirkt pro Probenkontext der stärkste positive und getrennt davon der stärkste negative Modifikator. Im Modus **Foundry** addieren sich unterschiedliche Modifikatoren. Profane Effekte und Vorteile addieren sich in beiden Modi. Ein einzelner Modifikator hat dafür keinen eigenen Schalter mehr.

Vor der Beta-Veröffentlichung wurden die vorhandenen Zauber, Liturgien und Effekte auf diese Regel umgestellt. In einer bereits angelegten Testwelt müssen eigene Kopien und Active Effects ebenfalls migriert werden; anschließend darf dort kein altes lokales Stapelungsfeld verbleiben.

## Teilweise

Ein Teil der Wirkung läuft automatisch, der Rest bleibt bei der Spielrunde. Der Abschnitt **Automatisierung:** im Regeltext und die Beschreibung beim Beta-Stand nennen die genaue Grenze für **dieses** Item. Lies sie vor der Anwendung; „Teilweise“ bedeutet nicht, dass sämtliche Regeln des Zaubers erledigt sind.

![Kampfzauber-Dialog mit manueller Magieresistenzentscheidung](develop/ui-review/implemented/combat-spell-manual-mr.png)

_Ein sichtbarer Probendialog kann eine manuelle Entscheidung offenlassen. Was genau manuell bleibt, steht beim jeweiligen Item._

### Kreaturen beschwören

Für die automatische Beschwörung braucht deine Foundry-Rolle das Recht **Figuren erstellen** (`TOKEN_CREATE`). Beim ersten Import der Kreatur kommt das Recht **Akteure erstellen** (`ACTOR_CREATE`) hinzu. Ist der zur Kreaturenquelle passende Basisakteur bereits in der Welt vorhanden und für dich nutzbar, verwendet Ilaris ihn für den neuen Token wieder.

Die Spielleitung kann die Rechte in Foundry unter **Spieleinstellungen → Nutzer-Rechte** für die jeweilige Rolle freigeben. Die Beschwörung läuft über deinen eigenen Foundry-Client, auch wenn die Spielleitung online ist. Du brauchst außerdem Zugriff auf die gewählte Kreatur im konfigurierten Kompendium, eine aktive Szene mit einem zugeordneten Token für deine Figur und einen freien Platz für die Kreatur. Ob du den beschworenen Token steuern oder das Kreaturenblatt bearbeiten kannst, hängt von der Eigentümerschaft am Akteur ab.

Beschworene Waffen und Gegenstände landen als eingebettete Items auf dem empfangenden Akteur. Dafür brauchst du die Berechtigung, diesen Akteur zu bearbeiten. Die Hinweise findest du auch in Foundry im Probendialog oder unter **Hilfe & Dokumentation → Guides & Tutorials → Übersicht: Zauber, Liturgien & Pre-Effects → Kreaturen beschwören**.

### Energie für Gegenstandsverzauberungen binden

Bei dauerhaft verzauberten Gegenständen lässt sich im Pre-Effekt festlegen, wie viele gAsP oder gKaP gebunden werden. Diese sind Teil der angegebenen Kosten: Bei Bannschwert werden etwa 16 AsP ausgegeben und davon 4 gAsP gebunden. Der Probendialog zeigt die Bindung; am verzauberten Gegenstand stehen Betrag, Quelle und **Bindung lösen**. Beim Lösen wird die gebundene Kapazität frei, bereits ausgegebene Energie wird dadurch nicht aufgefüllt.

Die automatische Bindung unterstützt Helden. Für Kombinationen mit Blutmagie oder Verbotenen Pforten ist eine manuelle Abwicklung nötig. Bereits bestehende Verzauberungen ohne automatisch gespeicherte Bindung werden nicht nachträglich belastet oder automatisch freigegeben: Prüfe deren gebundene Energie selbst. Charakterkopien der Zauber müssen gegebenenfalls mit dem Kompendium synchronisiert werden, damit sie die neue Konfiguration erhalten.

## Nur Marker

Foundry zeigt ein Ziel oder eine Fläche und gegebenenfalls deren Dauer. Die Spielleitung entscheidet über Bewegung, Verhalten und erzählerische Folgen, soweit beim Item keine zusätzliche Automatisierung beschrieben ist.

![Zone auf der Szene mit Verwaltungsansicht](develop/ui-review/implemented/zone-administration-dark.png)

_Eine markierte Zone macht Lage und Dauer sichtbar; sie ersetzt keine Entscheidung über die Regelwirkung._

## Manuell, zurückgestellt oder neue Logik nötig

Die Probe und ihre Kosten können im System stattfinden. Die anschließende Wirkung wird bei **Manuell** am Spieltisch abgewickelt. **Zurückgestellt** bedeutet, dass die geprüfte Regel in dieser Beta nicht verlässlich automatisiert wurde. **Neue Logik nötig** kennzeichnet eine noch fehlende Laufzeitfunktion. Diese Status zeigen keine automatische Nachwirkung an.

![Zauberblatt mit strukturierten Formen und Regeltext](develop/ui-review/implemented/structured-spell-forms.png)

_Der Regeltext bleibt die Grundlage für die Entscheidung am Tisch. Strukturierte Formen und Pre-Effects sind nur relevant, wenn sie beim konkreten Item eingetragen sind._

## Hausregeln und bestehende Charaktere

Gleichnamige Hausregel-Items erhalten keinen Beta-Stand der mitgelieferten Quelle allein durch ihren Namen. Bei importierten Charakter-Items zeigt der Stand ausdrücklich die **Kompendiumvorlage**. Prüfe die Effekte der tatsächlich verwendeten Kopie. Die Aktion **Charakter mit Kompendium synchronisieren** kann die mitgelieferten Automatisierungsfelder gezielt übernehmen; ihre Details stehen in der [vollständigen Beta-Liste](pre-effect-beta.md#hausregeln-und-bestehende-charaktere).

Die korrigierten Widerstandsproben von _Fluch des Gewürms_, _Krabbelnder Schrecken_, _Hexengalle_ und _Tlalucs Odem Pestgestank_ stehen nach dem Pack-Update in den mitgelieferten Kompendien. Bereits kopierte Charakter-Items behalten ihre bisherigen Felder, bis sie gezielt mit der Kompendiumvorlage synchronisiert oder neu importiert werden. Prüfe dabei selbst veränderte Hausregel-Felder, bevor du sie ersetzt.
