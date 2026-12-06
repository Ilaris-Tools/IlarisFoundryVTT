# Hausregeln

Das System unterstützt eigene Inhalte in Spielwelt-Kompendien. XML-Regeldaten
können in eigene Kompendien importiert oder dort aktualisiert werden. Die
Automatisierung einzelner Hausregel-Einträge muss trotzdem geprüft und bei
Bedarf im jeweiligen Item eingerichtet werden. Was möglich ist und wie es
funktioniert, ist im Folgenden beschrieben.

## Hausregeln aus Sephrasto importieren

Die SL findet im Kompendium-Verzeichnis die Schaltflächen **Import Regeln XML** und
**Update Regeln XML**. Der Import legt für eine Sephrasto-Regeldatenbank (XML) einen
Kompendium-Ordner mit je einem Kompendium für Fertigkeiten, Talente, Vorteile, Waffen,
Manöver und weitere Regeltypen an. Ein Update gleicht dieselben Kompendien mit einer
neuen Fassung der Datei ab:

- Vorhandene Einträge werden an Ort und Stelle aktualisiert. Bild, Ordner und
  in Foundry gepflegte Felder wie Pre-Effekte bleiben erhalten. Ausnahme: Bei einem Vorteil
  mit Sephrasto-Skript (außer Kampfstilen) werden Foundry-Skript und Effekte aus dem Skript
  neu erzeugt; verliert er sein Skript, wird der daraus erzeugte Effekt entfernt.
- Einträge, die in der neuen Fassung fehlen, werden nur gelöscht, wenn sie aus einem
  Regelimport stammen. Selbst angelegte Einträge bleiben und werden gemeldet.
  Kompendien aus älteren Importen kennen diese Herkunft noch nicht: ihre übrig
  gebliebenen Einträge werden bei jedem Update gemeldet statt gelöscht.
- Bekommt das Regelwerk einen Eintragstyp, den es bisher nicht hatte (etwa zum ersten Mal
  eine Waffe), wird das fehlende Kompendium angelegt.
- Ein in Sephrasto umbenannter Eintrag ist für das Update ein neuer Eintrag; der alte
  wird entfernt.

Wer eine Gruppe über einen [Sync-Link von sephrasto.de](faq.md#wie-halte-ich-eine-ganze-gruppe-von-sephrastode-aktuell)
importiert, muss das nicht von Hand tun: die Hausregeln der Gruppe werden dabei
automatisch importiert und bei einer neuen Version aktualisiert. Die Synchronisation
importiert nur die Einträge, die das Hausregelwerk hinzufügt oder ändert. Alles andere
kommt weiter aus den System-Kompendien, mit deren Effekten und Manöver-Modifikatoren.
Ein Charakter des Hausregelwerks findet seine Einträge zuerst in dessen Kompendien und
danach in denen des Systems; das gilt auch für Manöver und Waffeneigenschaften. Alle anderen
Akteure der Welt bleiben von den Hausregeln unberührt (siehe [Einstellungen](einstellungen.md#kompendien-und-sephrastode)).
Was das Hausregelwerk streicht, bleibt im System-Kompendium stehen; der Charakter aus
sephrasto.de hat es dann einfach nicht. Die Zusammenfassung nennt gestrichene Einträge und alles,
was Foundry aus der Hausregeldatei nicht übernimmt (etwa Einstellungen oder freie Fertigkeiten).

Zauber, Liturgien und Anrufungen aus einer Hausregeldatenbank enthalten keine
Automatisierung. Beim Import eines Charakters übernimmt der Zauber deshalb vom gleichnamigen
Eintrag der System-Kompendien, was ihm fehlt: Pre-Effekte, Magieresistenz, ballistischen Angriff,
Zone, Konzentration und Zaubermodifikationen. Wer für einen Hausregel-Zauber eigene Werte im
Kompendium pflegt, behält diese: sie haben Vorrang und überstehen Updates.

Manöver einer Hausregeldatenbank bekommen nach jedem Import die Automatisierung des
gleichnamigen System-Manövers, solange die Hausregeln dessen Probe nicht ändern. Mit eigener
Probe gilt, was die Probe hergibt; ändert eine neue Version die Probe, folgen die Modifikatoren.
Hat die SL die Modifikatoren eines solchen Manövers in Foundry bearbeitet, bleiben sie, wie sie sind.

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
