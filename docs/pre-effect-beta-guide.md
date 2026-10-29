# Pre-Effect-Beta: Was bei Zaubern und Liturgien funktioniert

Dieser Leitfaden zeigt die wichtigsten Fälle mit Bild und Text. Der **Beta-Stand im Item-Blatt** beschreibt den geprüften mitgelieferten Kompendiumseintrag. Bei einer Kopie auf dem Charakter ist er als _Stand der Kompendiumvorlage_ gekennzeichnet: Eigene Änderungen an Regeln oder Effekten musst du zusätzlich prüfen. Die [vollständige Liste aller 814 Zauber und Liturgien](pre-effect-beta.md) nennt jeden geprüften Eintrag.

## Vollständig oder bereits umgesetzt und geprüft

Foundry wendet die geprüfte mechanische Wirkung nach der Probe an. Öffne das Item und sieh dir unter **Automatisierung** die Pre-Effects, Ziele und gegebenenfalls die Dauer an. Die normale Zauber- oder Liturgieprobe und die Kosten laufen weiter über den gewohnten Probendialog.

![Pre-Effects im Zauberblatt mit auswählbaren Wirkungen](develop/ui-review/implemented/pre-effect-authoring.png)

_Im Item-Blatt werden die automatischen Wirkungen festgelegt. Der Beta-Stand darüber sagt, wie vollständig der mitgelieferte Eintrag geprüft wurde._

### Übernatürliche Modifikatoren stapeln

Die Welteinstellung **Übernatürliche Effekte stapeln** bestimmt die Regel für alle passenden übernatürlichen Ilaris-Modifikatoren. Im Modus **Ilaris** wirkt pro Probenkontext der stärkste positive und getrennt davon der stärkste negative Modifikator. Im Modus **Foundry** addieren sich unterschiedliche Modifikatoren. Profane Effekte und Vorteile addieren sich in beiden Modi. Ein einzelner Modifikator hat dafür keinen eigenen Schalter mehr.

Vor der Beta-Veröffentlichung wurden die vorhandenen Zauber, Liturgien und Effekte auf diese Regel umgestellt. In einer bereits angelegten Testwelt müssen eigene Kopien und Active Effects ebenfalls migriert werden; anschließend darf dort kein altes lokales Stapelungsfeld verbleiben.

## Teilweise

Ein Teil der Wirkung läuft automatisch, der Rest bleibt bei der Spielrunde. Der Abschnitt **Automatisierung:** im Regeltext und die Beschreibung beim Beta-Stand nennen die genaue Grenze für **dieses** Item. Lies sie vor der Anwendung; „Teilweise“ bedeutet nicht, dass sämtliche Regeln des Zaubers erledigt sind.

![Kampfzauber-Dialog mit manueller Magieresistenzentscheidung](develop/ui-review/implemented/combat-spell-manual-mr.png)

_Ein sichtbarer Probendialog kann eine manuelle Entscheidung offenlassen. Was genau manuell bleibt, steht beim jeweiligen Item._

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
