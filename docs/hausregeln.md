# Hausregeln

Das System unterstützt eigene Inhalte in Spielwelt-Kompendien. XML-Regeldaten
können in eigene Kompendien importiert oder dort aktualisiert werden. Die
Automatisierung einzelner Hausregel-Einträge muss trotzdem geprüft und bei
Bedarf im jeweiligen Item eingerichtet werden. Was möglich ist und wie es
funktioniert, ist im Folgenden beschrieben.

> Als SL können die mitinstallierten System-Kompendien zwar entsperrt und
> bearbeitet werden, aber diese werden bei Updates möglicherweise wieder
> überschrieben. Es empfiehlt sich eigene Kompendien anzulegen.

## Zauber und Liturgien in der Pre-Effect-Beta

Die [Beta-Liste](pre-effect-beta.md) zeigt für jeden mitgelieferten Zauber und
jede Liturgie, welche Wirkung Foundry übernimmt und was am Spieltisch bleibt.
Ein gleichnamiges Item in einem eigenen Hausregel-Kompendium erhält diese
Effekte nicht automatisch. Maßgeblich sind die Pre-Effects, Zauberformen und
Zonen des tatsächlich verwendeten Items.

Der XML-Regelimport erstellt für eigene Zauber, Liturgien und Anrufungen keine
Pre-Effects. Beim Aktualisieren eines vorhandenen Eintrags ändert er nur die
Regelfelder aus der XML-Datei. In Foundry eingerichtete Pre-Effects, Zonen,
Zauberformen, weitere Automatisierungseinstellungen und aktive Item-Effekte
bleiben erhalten. Auch ein eigener Abschnitt **Automatisierung:** im Itemtext
bleibt hinter dem aktualisierten Regeltext stehen. Neue XML-Einträge brauchen
ihre Automatisierung weiterhin von Hand. Vor einem Neuimport auf Charaktere
eigene Anpassungen sichern und vergleichen.

## Vorteile

Ilaris-Vorteile stehen als [Kompendium](foundry-basics.md) zur Verfügung
und können einem Charakter-[Akteur](foundry-basics.md) (neben dem
[Sephrasto-Import](faq.md#Wie-kann-ich-meinen-mit-Sephrasto-generierten-Charakter in-Foundry-nutzen))
per drag'n'drop zugewiesen werden. Dies funktioniert ebenso aus selbst erstellten
Kompendien (typ "item"), die mit eigenen Inhalten (item-typ: "Vorteil") befüllt
sind. Die Vorteile selbst erscheinen auf dem Charakterblatt aber haben (noch)
keinen direkten Einfluss auf Regelmechaniken. Sie eignen sich aber als
Vorraussetzung für eigene Manöver, die dann im Würfeldialog zur Auswahl stehen
und Proben beeinflussen können.

## Manöver

In einem eigenen Spielwelt-Kompendium können auch eigene Manöver erstellt
werden. Die Eingabemaske für Manöver ist etwas komkplizierter erlaubt dafür
aber diese mit anpassbaren Eingabefeldern in den Würfeldialog zu integrieren.
Für ein Manöver, dass im Nahkampf nur einzelne Werte anpasst reicht in der
Regel eine Checkbox und ein oder mehrere Modifikatoren.
Falls die Möglichkeiten nicht ausreichen oder unklar sind, nimm gerne direkt
[Kontakt](index.md#kontakt). Wir hoffen die Manöver in Zukunft noch
vielseitiger machen zu können. Vorteile (auch eigene) können als Vorraussetzung
gewählt werden um ein Manöver nur bestimmten Akteuren zugängig zu machen.
Um selbsterstellte Manöver im Würfeldialog zu verwenden muss das entsprechende
Kompendium vom Spielleiter in den [Welteinstellungen](einstellungen.md) aktiviert werden.
