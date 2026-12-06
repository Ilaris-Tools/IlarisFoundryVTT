# Zu beachten

- Im Kompendium "Beispielhelden" gibt es "Alrik die leere Vorlage", die schon alle typischen Fertigkeiten ausgerüstet
  hat. "Alrik der Bauer" ist zur Präsentation mit Werten und Ausrüstung ausgestattet.
- Rüstungen werden erst berechnet, wenn sie angelegt werden. Symbol links neben dem Namen anklicken
- Kampfstile werden nur für die ausgerüsteten Haupt- und Nebenwaffen berechnet
- Es kann maximal jeweils eine Haupt- und Nebenwaffe angelegt sein. Zweihändige Waffen müssen gleichzeitig Haupt- und
  Nebenwaffe sein, sonst werden die Abzüge für einhändige Führung angerechnet
- Falls (Kampf-)manöver nicht ausgewählt werden können, kontrolliert ob die Voraussetzungen erfüllt sind
  (Waffeneigenschaften, Waffe ausgerüstet, Kampfstil ausgewählt, Sonderfertigkeit vorhanden)
- Die Manöver im Kompedium schalten die Manöver nicht frei: Das passiert über die entsprechenden Vorteile #40
- Manöver für Magie und Karma sind noch nicht integriert
- Der Einsatz von Schicksalspunkten funktioniert nur, wenn Schicksalspunkte vorhanden sind. Ansonsten wird ohne
  Meldung eine normale 3W20 Probe geworfen
- Astral- und Karmapunkte werden nur angezeigt, wenn die Vorteile Zauberer oder Geweiht aktiviert sind
- Der Zukauf von AsP und KaP kann durch einen Mausklick auf das Label AsP/KaP eingestellt werden
- Einzelne Boni und Mali können noch nicht verteilt werden!

# Häufige Fragen

## Wie zählt Corpofesso Gliederschmerz die Erschöpfung?

Ist das Ziel Teilnehmer eines gestarteten Encounters, zählt jede beginnende eigene Initiativephase für _Corpofesso_ – auch wenn es abwartet oder keine Probe würfelt. Nach jeweils DH\* solchen Phasen erhält es automatisch einen Punkt Erschöpfung. Weitere Würfe innerhalb derselben Phase zählen nicht zusätzlich.

Außerhalb eines Encounters werden keine Phasen automatisch gezählt. Soll _Corpofesso_ dort automatisch abgewickelt werden, startet einen Encounter und nehmt das Ziel als Teilnehmer auf. Bereits vor dieser Systemaktualisierung aktive _Corpofesso_-Effekte sollten entfernt und neu angewendet werden, da ihr gespeicherter Fortschritt noch Würfe gezählt hat.

## Wie kann ich meinen mit Sephrasto generierten Charakter in Foundry nutzen?

Aktiviere in den Einstellungen von Sephrasto das FoundryVTT Plugin.
Im Heldeneditor besteht nun neben dem Speichern und Exportieren als PDF auch
die Möglichkeit eines Exports für Foundry. Die dabei gespeicherte .json-Datei
kannst du einfach in eine Szene oder ein Kompendium in Foundry ziehen.

> Nach jedem Steigern werden aktuell alle Felder überschrieben, das schließt
> leider auch das Inventar oder aktuelle Ressourcen mit ein. Wir arbeiten an
> einem "intelligenteren" Update.

## Wie halte ich eine ganze Gruppe von sephrasto.de aktuell?

Auf [sephrasto.de](https://sephrasto.de) kann eine Sammlung von Charakteren über einen
**Sync-Link** freigegeben werden. Mit diesem Link holt die SL die ganze Gruppe in die Welt
und hält sie aktuell.

Eine bebilderte Schritt-für-Schritt-Anleitung liegt in Foundry im Kompendium **Guides & Tutorials**
unter **Übersicht: Sephrasto-Web-Sync**.

1. Die SL klickt im Akteure-Verzeichnis auf **Gruppe von sephrasto.de** und fügt den Sync-Link ein:
   den **Manifest-Link** aus dem Sync-Link-Dialog der Sammlung.
2. Eine Vorschau zeigt Gruppe, Charaktere, Kreaturen und Hausregelwerke. Erst nach **Importieren** wird
   etwas angelegt. Mit **Alle auswählen** lassen sich alle Einträge auf einmal an- oder abwählen.
3. Das System legt einen Ordner für die Gruppe mit ihren Unterordnern an, importiert jeden Charakter
   und jede Kreatur mit Portrait und Token-Bild und importiert als Welt-Kompendien, was die
   Hausregeln der Gruppe hinzufügen oder ändern. Alles andere kommt weiter aus den
   System-Kompendien. Die Hausregeln gelten nur für die Charaktere dieser Gruppe: Alle anderen
   Akteure der Welt (selbst angelegte, per XML importierte, Kreaturen, Charaktere anderer
   Gruppen) behalten ihre Manöver, Waffeneigenschaften und Einträge.
4. Später genügt ein Klick auf das Wolken-Symbol am Ordner (oder Rechtsklick,
   **Von sephrasto.de aktualisieren**). Ein Dialog zeigt, welche Charaktere neu, geändert oder
   unverändert sind. Übernommen werden nur die ausgewählten Charaktere und Bereiche:
   Werte und Fähigkeiten, Ausrüstung, Notizen, Portrait und Token.

Gut zu wissen:

- **Es wird nur geladen, was nötig ist.** Foundry holt das Inhaltsverzeichnis der Sammlung (das
  Manifest) und danach nur die Charaktere, Kreaturen und Bilder, die neu sind oder sich geändert
  haben. Die ZIP-Datei mit allen Inhalten wird nie heruntergeladen, auch wenn der ZIP-Link eingefügt
  wurde. Die Ilaris-Grundregeln werden nicht importiert: sie stecken in den Kompendien des Systems.
- **Spielstand bleibt erhalten.** Wunden, Erschöpfung, Schicksalspunkte und aktuelle AsP, KaP und GuP
  werden von keiner Aktualisierung zurückgesetzt. Nur wenn ein Maximum unter den aktuellen Wert sinkt,
  wird der aktuelle Wert auf das neue Maximum gesenkt.
- **Der Link ist für alle in der Welt sichtbar.** Er wird in der Welt gespeichert, gewährt nur lesenden
  Zugriff auf die Gruppe und kann auf sephrasto.de jederzeit widerrufen werden. Er steckt auch in
  einem exportierten Akteur und in einer Kopie der Welt: wer sie weitergibt, gibt den Link mit.
- **Neuer Link, gleiche Gruppe.** Nach dem Widerrufen erzeugst du auf sephrasto.de einen neuen Link
  und fügst ihn über **Gruppe von sephrasto.de** ein. Das System erkennt die Gruppe wieder und stellt
  Ordner und Akteure auf den neuen Link um; es wird nichts doppelt angelegt.
- **"Alles aktuell" heißt: nichts offen.** Solange ein Charakter nicht übernommen wurde oder eine
  Änderung seiner Werte, seines Portraits oder Tokens noch nicht angekommen ist, zeigt die
  Aktualisierung die Liste wieder an. Ausrüstung und Notizen halten die Liste nicht offen. Hat ein
  Charakter eine eigene Auswahl, zählt nur, was diese Auswahl übernimmt: ohne "Werte und Fähigkeiten"
  gilt er nach der Aktualisierung als aktuell, ohne "Portrait und Token" wird ein neues Bild nicht
  als Änderung gezeigt.
- **Bilder werden kopiert, nicht verlinkt.** Portrait und Token werden beim Synchronisieren in die Welt
  hochgeladen (`worlds/<Welt>/sephrasto/`). Im laufenden Spiel wird nichts von sephrasto.de geladen.
  Ein Bild, das in Foundry von Hand gesetzt wurde, wird nicht überschrieben, außer unter
  "Portrait und Token" ist zusätzlich "auch wenn das Bild in Foundry geändert wurde" angehakt.
- **Jeder Charakter kann seine eigene Auswahl haben.** Was unter "Was wird übernommen?" im Dialog der
  Gruppe angehakt ist, ist der Standard der Gruppe. Wer einen Charakter besitzt, kann beim
  Aktualisieren "Für diesen Charakter merken" anhaken; dann gilt die eigene Auswahl für diesen
  Charakter, auch wenn die SL die Gruppe aktualisiert. Die SL sieht das am hervorgehobenen Symbol in
  der Zeile des Charakters und kann die Auswahl mit einem Klick darauf ändern. So pflegt eine
  Spielerin ihre Ausrüstung auf sephrasto.de und ein anderer Spieler seine in Foundry.
- **Nichts wird gelöscht.** Charaktere, die nicht mehr in der Gruppe sind, werden nur gemeldet, und
  leer gewordene Ordner bleiben stehen. Ein von Hand verschobener Charakter bleibt, wo er ist.
- **Kreaturen** der Sammlung werden als Kreatur-Akteure importiert: Werte, Angriffe, Eigenschaften,
  Vorteile, Fertigkeiten und Zauber. Die Regeltexte kommen aus den Kompendien der Welt. Was dort fehlt,
  wird mit seinem Namen angelegt und in der Zusammenfassung genannt. Eine Aktualisierung ersetzt nur,
  was der Import angelegt hat: Einträge, die in Foundry ergänzt wurden, bleiben erhalten. Vorteile
  werden ohne ihre Skripte übernommen, weil die Werte einer Kreatur schon fertig berechnet sind. Ohne
  eigenes Bild bekommt eine Kreatur das Symbol ihres Typs. Für Kreaturen gelten nur die Bereiche
  "Werte und Fähigkeiten" sowie "Portrait und Token".
- **Besitz vergibt die SL.** Die Synchronisation ändert nie, wem ein Charakter gehört.

### Wer darf was?

| Aktion                                                      | Wer                                         |
| ----------------------------------------------------------- | ------------------------------------------- |
| Gruppe importieren, Gruppe über den Ordner aktualisieren    | Spielleitung                                |
| Eigenen verknüpften Charakter aktualisieren (Wolken-Symbol) | wer den Charakter besitzt                   |
| Dabei auch Portrait und Token übernehmen                    | zusätzlich Berechtigung "Dateien hochladen" |
| Festlegen, was für einen Charakter übernommen wird          | wer den Charakter besitzt, und die SL       |
| Eigenen Charakter mit einem XML-Download-Link verknüpfen    | wer den Charakter besitzt                   |
| Charakter von Hand mit einer XML-Datei synchronisieren      | wer den Charakter besitzt                   |
| Neuen Charakter aus einer XML-Datei importieren             | Berechtigung "Akteure erstellen"            |

Jede Aktion läuft im Browser der Person, die sie auslöst, und Foundry prüft sie gegen deren eigene
Berechtigungen. Es gibt keinen Umweg über die SL: Wer keine Dateien hochladen darf, bekommt beim
Aktualisieren den Hinweis "Dir fehlt die Berechtigung, Bilder hochzuladen. Bitte deine SL, sie zu
erteilen oder die Gruppe zu aktualisieren." Die Werte werden trotzdem übernommen, und die SL holt
das Bild mit einem Klick auf den Gruppenordner nach.

Gehört ein Charakter zu einem Hausregelwerk, dessen aktuelle Version noch nicht in der Welt liegt,
kann nur die SL ihn aktualisieren, weil nur sie Kompendien importieren kann. Die Meldung sagt das.

Den Ordner für die Bilder legt der Import der SL an. Wer nicht mindestens Assistenz-SL ist, kann in
Foundry keine Ordner anlegen, auch nicht mit der Berechtigung "Dateien hochladen".

## Wie verknüpfe ich meinen eigenen Charakter mit sephrasto.de?

Auch ohne Gruppe der SL kannst du einen Charakter, der dir in Foundry gehört, mit sephrasto.de verbinden:

1. Erzeuge auf sephrasto.de bei deinem Charakter einen **Download-Link im Format XML**.
2. Klicke im Akteure-Verzeichnis auf das Ketten-Symbol an deinem Charakter (oder Rechtsklick,
   **Mit sephrasto.de verknüpfen**) und füge den Link ein.
3. Ab jetzt aktualisierst du den Charakter mit dem Wolken-Symbol.

Das ist dasselbe wie die manuelle XML-Synchronisation, nur ohne Datei-Download: Es werden keine Bilder
und keine Hausregeln übertragen, und Fertigkeiten, Talente und Vorteile werden in den Kompendien gesucht,
die in der Welt eingestellt sind. Was dort nicht gefunden wird, steht in der Zusammenfassung.
Die Adresse wird am Charakter gespeichert und ist für alle in der Welt sichtbar.

Einen neuen Charakter anlegen kann die Verknüpfung nicht; bitte deine SL um einen leeren Charakter, der dir gehört.
Ein Charakter hat höchstens eine Verknüpfung: Bei Charakteren einer Gruppe wird die eigene Verknüpfung nicht
angeboten, und wenn die SL später eine Gruppe mit einem gleichnamigen Charakter importiert, kann sie deinen
Charakter in die Gruppe übernehmen. Mit Rechtsklick, **Verknüpfung lösen** entfernst du die Verknüpfung wieder.

**Warum bekomme ich Abzüge wenn ich eine Zweihandwaffe ausrüste?**
Es kann maximal jeweils eine Haupt- und Nebenwaffe angelegt sein.
Zweihändige Waffen müssen gleichzeitig Haupt- und Nebenwaffe sein, sonst werden die Abzüge für
einhändige Führung angerechnet

**Was hat es mit dem Gewicht im Inventar auf sich?**

- Zur Traglast werden die Regeln aus [Ilaris Advanced](https://dsaforum.de/viewtopic.php?f=180&t=49412) verwendet.
- Tragend: Gegenstände an der Person, deren Gewicht nicht berücksichtigt wird (zB getragene Kleidung)
- Mitführend: Gegenstände an der Person, deren Gewicht berücksichtigt wird
- Lagerplatz/Transportmittel: Wenn man bei einem Gegenstand ein negatives Gewicht einträgt, wird er als externer Speicherort gelistet (zB Eselskarren oder eigenes Haus)
- Wenn das Durchhaltevermögen (dh\*) auf 0 oder niedriger fällt, ist man überladen. (Die Behinderung durch die Rüstung wird vor der Behinderung durch die Traglast berechnet; durch Rüstung kann dh nicht unter 1 fallen)
- Das Gewicht der Waffen im Kompendium ist einfachst automatisch aus der Sephrasto-Datenbank berechnet => Anpassungen werden nötig sein

**Wie kann ich Fertigkeiten in Würfelformeln verwenden?**

Fertigkeiten können jetzt in Würfelformeln über das `@`-Symbol referenziert werden, ähnlich wie Attribute. Dies ist besonders nützlich für Spielleiter, die bestimmte Würfe über Chat oder Journal von Spielern verlangen möchten.

Syntax:

- `@fertigkeiten.Name.pw` - Probewert der Fertigkeit
- `@fertigkeiten.Name.pwt` - Probewert mit Talenten
- `@fertigkeiten.Name.fw` - Fertigkeitswert

Beispiele:

- `@fertigkeiten.Athletik.pw` - Gibt den Probewert von Athletik zurück
- `@fertigkeiten.Klettern.pwt` - Gibt den Probewert mit Talenten von Klettern zurück
- `1d20 + @fertigkeiten.Athletik.pw` - Würfelt 1d20 und addiert den Athletik-Probewert

Dies funktioniert sowohl für profane Fertigkeiten als auch für übernatürliche Fertigkeiten.
