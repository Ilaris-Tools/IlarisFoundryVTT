# Pre-Effects Schritt für Schritt anlegen

Diese Übungen zeigen den aktuellen Weg im Zauber- und Liturgieblatt: vom bearbeitbaren Beispiel über **Automatisierung** bis zum Wirken und Prüfen des Ergebnisses. Die Zauber und Regeltexte der ersten drei Übungen sind frei erfunden. Ab Übung 4 arbeitest du mit bearbeitbaren Kompendiumkopien.

Die Bedienung folgt dem sichtbaren Item-Blatt. Felder speichern ihre Änderungen automatisch; ein eigener Speichern-Knopf für den Pre-Effect ist nicht nötig. Schließe das Item-Blatt und öffne es erneut, um zu prüfen, dass die Werte erhalten blieben. Warte nach einer Eingabe kurz, bevor du das Blatt schließt.

Ein Beta-Stand beschreibt die geprüfte Kompendiumvorlage. Er bestätigt nicht die Konfiguration einer bearbeiteten Kopie oder Hausregel. Entscheidend ist, was beim konkreten Item unter **Automatisierung** eingetragen ist. Eine Marker-Anzeige informiert über einen Zustand, sie erzwingt für sich allein keine Regelwirkung. Prüfe die [Beta-Liste aller Zauber und Liturgien](pre-effect-beta.md), den [Beta-Leitfaden](pre-effect-beta-guide.md) und die bestehende In-Game-Kurzübersicht **Übersicht: Zauber, Liturgien & Pre-Effects** für itembezogene Grenzen und weitere Hintergründe.

> **In Foundry:** Alle sieben bebilderten Übungen stehen auch im Kompendium **Kurzübersichten** im Journal **Übersicht: Zauber, Liturgien & Pre-Effects**. Nummerierte Markierungen sind im Text erklärt und jedes Bild hat einen Alternativtext.

## Übung 1: Sofortiger Schaden

Das Beispiel heißt **Übung Direktschaden**. Sein frei erfundener Regeltext lautet: „Bei gelungener Probe erhält ein gewähltes Ziel 4W6 profanen Schaden.“ Die Übung verwendet den Zauber als bearbeitbare Kopie und konfiguriert eine sofortige Schadenswirkung. Ziel des Pre-Effects ist das beim Zaubern ausgewählte Ziel; die Zielart des Zaubers steht weiterhin im normalen Zauberprofil.

![Zauberblatt der Übung Direktschaden mit den normalen Profilfeldern. Sichtbar sind unter anderem Ziel Einzelperson, Reichweite Berührung und Wirkungsdauer augenblicklich.](assets/pre-effect-tutorials/raw/damage-01-item.png)

### Ziel und bearbeitbare Kopie

1. Lege in einer isolierten Testwelt eine bearbeitbare Kopie eines Zaubers an, zum Beispiel aus dem Kompendiumeintrag **Fulminictus Donnerkeil**. Benenne die Kopie **Übung Direktschaden**, damit du sie klar von der Vorlage unterscheiden kannst.
2. Trage in den normalen Zauberfeldern den ausschließlich für diese Übung gedachten Regeltext ein. Setze **Ziel** auf **Einzelperson** und die **Wirkungsdauer** auf **augenblicklich**. Verwende keine echten Charakter- oder Weltinhalte als Tutorial-Fixture.
3. Öffne das Item und suche den Abschnitt **Automatisierung**. Die Zielauswahl während des späteren Zauberns erfolgt im Zauberdialog; sie ist kein eigenes Zielfeld im Schadens-Pre-Effect.

### Effekt einrichten

![Menü „Automatisierung hinzufügen“. Die rote Markierung 1 und der Pfeil zeigen auf „Schaden / Wirkung“, die für diese Übung auszuwählende Funktion.](assets/pre-effect-tutorials/damage-add.png)

4. Klicke auf **+ Automatisierung hinzufügen** und wähle **Schaden / Wirkung**. Markierung 1 zeigt genau diese Auswahl. Dadurch wird ein Pre-Effect mit einem Wirkungsbaustein angelegt.

![Abschnitt „Auslöser und Dauer“ mit aktivierter Sofortwirkung. Markierung 1 umfasst das Kontrollkästchen für „Sofortwirkung (direkter Schaden ohne bleibenden Effekt)“.](assets/pre-effect-tutorials/damage-trigger.png)

5. Aktiviere **Sofortwirkung (direkter Schaden ohne bleibenden Effekt)**. Damit wird diese Übungswirkung als unmittelbarer Schaden konfiguriert. Markierung 1 zeigt das Kontrollkästchen.

![Wirkungsbaustein mit Wert 4W6 und Schadenstyp „Profan (Wunden)“. Markierung 1 zeigt beide einzustellenden Felder.](assets/pre-effect-tutorials/damage-effect.png)

6. Trage bei **Wert** `4W6` ein und wähle bei **Schadenstyp** **Profan (Wunden)**. Markierung 1 umfasst Wert und Schadenstyp. Die Würfelangabe ist ein Beispielwert der frei erfundenen Übung, keine allgemeine Regelvorgabe.

### Speichern und erneut öffnen

7. Warte, bis die Eingaben übernommen wurden, und schließe das Item-Blatt über sein Schließen-Symbol.
8. Öffne **Übung Direktschaden** erneut, gehe zu **Automatisierung** und öffne den Pre-Effect. Prüfe, dass **Sofortwirkung** aktiv ist, **4W6** im Wertfeld steht und der profane Schadenstyp ausgewählt ist.

Nach dem erneuten Öffnen sollten Sofortwirkung und Wirkungsbaustein weiterhin sichtbar sein. Die Ansichten oben zeigen die zu prüfenden Felder; vergleiche sie mit deiner geöffneten Karte.

### Zaubern und Ergebnis prüfen

9. Öffne den Zauberdialog der Übung und wähle im Dialog das dafür vorbereitete Übungsziel aus. Die Zielauswahl folgt dem normalen Zauberprofil.

![Zauberdialog der Übung Direktschaden mit dem ausgewählten Ziel „Tutorialfigur Schaden“ und den regulären Kosten- und Probenangaben.](assets/pre-effect-tutorials/raw/damage-05-cast.png)

10. Führe die Zauberprobe auf dem üblichen Weg aus. Bei gelungener Probe wird die konfigurierte unmittelbare Schadenswirkung ausgelöst.
11. Prüfe die Chat-Ausgabe auf die Schadensmeldung. Die angezeigte Schadenssumme ist das gewürfelte Ergebnis von `4W6`; sie ist nicht in jedem Durchlauf gleich.

![Chat-Ergebnis der Übung Direktschaden: Die Nachricht nennt zwei Einschränkungen bei 24 Punkten profanem Schaden. Markierung 1 zeigt die Chatnachricht.](assets/pre-effect-tutorials/damage-result.png)

**Grenze der Übung:** Der Pre-Effect bildet hier nur den eingetragenen Schaden ab. Weitere Folgen des erfundenen Regeltexts, etwa zusätzliche Zustände oder besondere Situationsregeln, werden dadurch nicht automatisch ergänzt. Prüfe außerdem die Konfiguration der tatsächlich verwendeten Item-Kopie; der Beta-Stand einer Kompendiumvorlage überträgt sich nicht als Prüfung auf diese Kopie.

## Übung 2: Zeitlich begrenzter Actor-Bonus

Das Beispiel **Übung: Mutbonus** ist ebenfalls frei erfunden: Es verleiht der zaubernden Person `+2` auf MU-Proben. Der Pre-Effect erhält eine Grunddauer von drei Initiativephasen; beim Zaubern auf sich selbst kommt eine Phase hinzu.

### Ziel und Effekt einrichten

1. Erstelle eine bearbeitbare Zauberkopie und nenne sie **Übung: Mutbonus**. Halte im Regeltext den MU-Bonus und die Grunddauer fest.
2. Setze im normalen Zauberprofil **Ziel** auf **Selbst**. Dieses Beispiel hat keinen fremden Empfänger; der Effekt soll auf den Actor der zaubernden Person gehen.
3. Öffne **Automatisierung** und klicke auf **+ Leerer Pre-Effekt**. Öffne die neue Pre-Effect-Karte, falls sie eingeklappt ist.
4. Trage bei **Dauer (Initiativephasen)** den Wert `3` ein. Bei dieser Selbstanwendung zeigt der Actor-Effekt durch den Selbstzauberbonus zunächst vier Initiativephasen an.
5. Klicke auf **+ Ilaris-Modifikator hinzufügen**. Belasse **Phase** auf **Probe**, wähle bei **Ziel** `MU` und trage bei **Wert** `2` ein. Weitere Filter wie Probenart, Talent oder Situation bleiben für diese allgemeine Übung leer.

![Auslöser und Dauer des Mutbonus: Markierung 1 zeigt die Grunddauer von drei Initiativephasen.](assets/pre-effect-tutorials/tutorial-buff-duration.png)

![Ilaris-Modifikator des Mutbonus: Markierung 1 zeigt Phase Probe, Ziel MU und Wert 2.](assets/pre-effect-tutorials/tutorial-buff-modifier.png)

Die Markierung 1 im ersten Bild zeigt die Grunddauer; im zweiten Bild umfasst sie die drei Einstellungen des Modifikators.

### Speichern und erneut öffnen

6. Warte, bis Dauer und Modifikator gespeichert sind, und schließe das Item-Blatt.
7. Öffne das Item erneut, gehe zu **Automatisierung** und prüfe `3`, Phase **Probe**, Ziel `MU` und Wert `2`.

### Zaubern und Actor-Effekt prüfen

8. Zaubere **Übung: Mutbonus** mit dem eigenen Actor als Ziel und schließe die Zauberprobe regulär ab.
9. Öffne im Actor-Blatt den Reiter **Effekte**. Suche den durch die Übung angelegten Effekt und prüfe, dass er zum Zauber gehört und zunächst mit vier verbleibenden Initiativephasen angezeigt wird: drei Grundphasen und eine zusätzliche Phase für den Selbstzauber.
10. Verwende eine MU-Probe, solange der Effekt aktiv ist, und prüfe, ob der konfigurierte `+2`-Modifikator in der Probe berücksichtigt wird.

![Eintrag im Effekte-Reiter: Der Mutbonus zeigt vier verbleibende Runden. Markierung 1 weist auf die Dauer.](assets/pre-effect-tutorials/tutorial-buff-result.png)

![MU-Probendialog mit dem Ilaris-Modifikator „Übung: Mutbonus“ und +2. Markierung 1 zeigt Quelle und Bonus.](assets/pre-effect-tutorials/tutorial-buff-mu-probe.png)

**Dauergrenze:** Die Laufzeit wird in Initiativephasen geführt. Wenn kein Encounter Initiativephasen fortschreibt, läuft diese Dauer nicht durch bloßen Zeitablauf weiter. Die Spielleitung muss den Ablauf dann am Tisch verfolgen und den Effekt zum passenden Zeitpunkt beenden. Der sichtbare Actor-Effekt und seine Dauer ersetzen diese Entscheidung nicht.

Eine Dauer ist kein automatischer Verbrauch nach der nächsten Probe. Bei Mirakeln und ähnlichen allgemeinen Wirkungen muss die Spielleitung den Effekt nach der passenden Probe selbst beenden. Für bestimmte bewaffnete Kampfeffekte wie Falkenauge gibt es dagegen eine eigene Ladungslogik für den nächsten passenden Angriff.

## Übung 3: Widerstandsprobe mit zwei unterschiedlichen Ausgängen

Das Beispiel **Übung Widerstand** ist frei erfunden: Das Ziel würfelt eine KO-Probe gegen den festen Wert 12. Je nach Ergebnis erhält es eine andere Hinweis-Anzeige. Diese Übung verwendet bewusst Marker als sichtbare Hinweise, nicht als erfundene automatische Regelwirkung. Sie konfiguriert keine unabhängige Schadenswirkung.

### Ziel und Widerstandsprobe

1. Erstelle eine bearbeitbare Zauberkopie mit dem Namen **Übung Widerstand**. Ergänze im Regeltext den Hinweis: „Frei erfundene Übung: KO-Probe gegen 12; bei Erfolg erscheint ein anderer Hinweis als bei Misserfolg.“
2. Lege das Ziel im normalen Zauberprofil fest. Beim späteren Zaubern wird das Übungsziel im Zauberdialog gewählt; die Widerstandsprobe wird für dieses Ziel angeboten.
3. Öffne den Abschnitt **Automatisierung**, klicke **+ Automatisierung hinzufügen** und wähle **Widerstandsprobe**. Das Menü in der Abbildung zeigt die auswählbare Funktion; dort ist keine nummerierte Markierung angebracht.

![Menü „Automatisierung hinzufügen“ mit der auswählbaren Funktion „Widerstandsprobe“. Diese Rohaufnahme hat keine nummerierte Markierung.](assets/pre-effect-tutorials/raw/resistance-01-add.png)

4. In **Widerstands-Probe** wählst du `KO` bei **Attribut**, lässt **Fertigkeit** und **Talent (optional)** leer und belässt **Schwierigkeit** auf **Fester Wert**. Trage beim festen Widerstandswert `12` ein.

![Abschnitt „Widerstands-Probe“ mit leeren Feldern für Fertigkeit und Talent. Markierung 1 umfasst das Attribut KO, die Auswahl „Fester Wert“ und die Erschwernis 12.](assets/pre-effect-tutorials/resistance-02-check.png)

### Erfolg und Misserfolg getrennt konfigurieren

5. Öffne **Bei misslungener Widerstandsprobe** und aktiviere **Eigene Wirkung verwenden** sowie **Hinweis-Effekt**. Öffne **Erweitert** und trage bei **Marker-ID** exakt `uebung_misslungen` ein. Trage bei **Marker-Anzeige** `Übung: Widerstand misslungen` ein. Markierung 1 umfasst die Einstellungen für diesen Ausgang einschließlich der getesteten ID.
6. Öffne **Bei gelungener Widerstandsprobe** und aktiviere ebenfalls **Eigene Wirkung verwenden** sowie **Hinweis-Effekt**. Trage unter **Erweitert → Marker-ID** exakt `uebung_gelungen` ein und bei **Marker-Anzeige** `Übung: Widerstand gelungen`. Markierung 1 umfasst die Einstellungen für den Erfolgsausgang einschließlich seiner getesteten ID.
7. Lass Schaden, Zustände und Modifikatoren in beiden Ausgängen unangetastet. So unterscheiden sich die Ergebnisse nur durch die beiden sichtbaren Hinweise; die Übung behauptet keine weitere Regelwirkung.

![Ausgang bei misslungener Widerstandsprobe. Markierung 1 umfasst die aktivierte eigene Wirkung, den Hinweis-Effekt, die Marker-ID `uebung_misslungen` und die Anzeige „Übung: Widerstand misslungen“.](assets/pre-effect-tutorials/resistance-03-failure.png)

![Ausgang bei gelungener Widerstandsprobe. Markierung 1 umfasst die aktivierte eigene Wirkung, den Hinweis-Effekt, die Marker-ID `uebung_gelungen` und die Anzeige „Übung: Widerstand gelungen“.](assets/pre-effect-tutorials/resistance-03-success.png)

### Speichern und erneut öffnen

8. Warte, bis die Eingaben übernommen wurden, und schließe das Item-Blatt.
9. Öffne **Übung Widerstand** erneut. Prüfe `KO`, den festen Wert `12`, sowie die aktivierten eigenen Wirkungen mit den jeweiligen Anzeigen für Erfolg und Misserfolg.

Prüfe nach dem erneuten Öffnen die gespeicherten Werte in den Ansichten oben: Attribut `KO`, fester Wert `12`, sowie die zwei Marker-IDs `uebung_misslungen` und `uebung_gelungen` mit den zugehörigen Anzeigen.

### Zaubern und beide Ergebnisse prüfen

10. Zaubere die Übung, wähle das Übungsziel im Zauberdialog und führe die Zauberprobe regulär aus. Das System zeigt die Widerstandsprobe mit den beiden angekündigten Ausgängen.
11. Lass das Ziel die KO-Probe gegen den festen Wert 12 ablegen. Bei Erfolg erscheint **Übung: Widerstand gelungen**; bei Misserfolg erscheint **Übung: Widerstand misslungen**.
12. Wiederhole den Ablauf in einer kontrollierten Übungssituation mit dem jeweils anderen Probeausgang. Prüfe am Actor die zugehörige Hinweis-Anzeige und vergewissere dich, dass nur der zum Ergebnis passende Ausgang angewendet wurde.

![Widerstandsprobe im Chat mit den angekündigten Hinweisen bei Erfolg und Misserfolg.](assets/pre-effect-tutorials/raw/resistance-04-prompt-0.png)

![Chatnachricht nach misslungener Widerstandsprobe: Übung Widerstand misslungen.](assets/pre-effect-tutorials/raw/resistance-05-result-0.png)

![Chatnachricht nach gelungener Widerstandsprobe: Übung Widerstand gelungen.](assets/pre-effect-tutorials/raw/resistance-05-result-1.png)

**Grenze der Übung:** Die beiden Marker sind Hinweis-Effekte. Sie dokumentieren das Ergebnis, verändern aber für sich allein weder Werte noch Verhalten des Ziels. Soll eine Hausregel bei Erfolg oder Misserfolg mechanische Folgen haben, muss dafür eine passende unterstützte Wirkung konfiguriert und separat überprüft werden. Die Widerstandsprobe ist an diese Widerstandswirkung gebunden; füge keinen unabhängigen Schaden hinzu, der nicht Teil der Übungsregel ist.

## Übung 4: Bleibende Zone mit Pandämonium

Importiere **Pandämonium** aus dem Zauberkompendium als bearbeitbare Kopie in die Welt. Öffne das Zauberblatt und klappe unter **Automatisierung** die Karte **Zone** auf. Bei einem eigenen Zauber ohne Zonenprofil legst du diese Karte mit **+ Zone hinzufügen** an. Die Kopie bringt Pandämoniums Schadenswirkung und den Filter für **Unheilig** bereits mit.

### Form, Platzierung und Auslöser

1. Stelle unter **Form und Größe** einen **Kreis** mit **Länge/Radius 2** ein. Das ist der Grundradius in Szeneneinheiten. Für den Test lässt du **Mächtige Magie** aus.
2. Wähle unter **Platzierung** **Frei platzierbar** und **Reichweite 16**. Der Radius bestimmt die Größe der Zone, die Reichweite begrenzt den Abstand ihres Mittelpunkts zur zaubernden Figur.
3. Lass den **Lebenszyklus** auf **Bleibend** und übernimm die Dauer aus der Vorlage. Unter **Auslöser** sind **Beim Erzeugen auslösen** und **Beim Betreten auslösen** aktiv. Sie nehmen Figuren auf, die beim Erzeugen bereits in der Zone stehen oder später hineingehen. Der übernommene Schadenseffekt verursacht seinen Schaden pro Initiativephase. Die Aktivierung beim Betreten bedeutet hier keinen zusätzlichen Schadenswurf bei jedem Bewegungsschritt.

![Zonenprofil von Pandämonium mit Kreis und Grundradius 2.](assets/pre-effect-tutorials/zone-shape.png)

![Platzierung mit freier Verankerung und Reichweite 16.](assets/pre-effect-tutorials/zone-placement.png)

![Auslöser mit Häkchen bei Erzeugen und Betreten.](assets/pre-effect-tutorials/zone-triggers.png)

### Bewegungswiderstand konfigurieren

4. Aktiviere unter **Bewegungswiderstand** das Feld **Betreten erfordert eine Probe**. Wähle **GE** und **Schwierigkeit 16**. Pandämonium fordert diese Probe bei Bewegung in die Zone, darin oder aus ihr heraus an. Die Probe betrifft die **Bewegung**. Der periodische Schaden wird getrennt davon abgewickelt.

![Bewegungswiderstand ist aktiviert. GE und Schwierigkeit 16 sind ausgewählt.](assets/pre-effect-tutorials/zone-movement.png)

Schließe das Zauberblatt und öffne es erneut. Kontrolliere Radius, Auslöser und GE 16. Verwende dann die bearbeitete Kopie auf deiner Testfigur.

### Zaubern und auf der Karte prüfen

5. Wähle den Token der zaubernden Figur und öffne den Zauberdialog. Klicke **Zone platzieren** und setze den Kreis in Reichweite. Wirke den Zauber anschließend erfolgreich. Auf einem Raster zeigen die farbigen Felder, welche Felder Foundry zur Zone zählt. Der Kreisrand zeigt den Radius.
6. Bewege einen zweiten Token **ohne Unheilig** in die Zone oder darin. Im Chat erscheint **Widerstand leisten (GE)**. Für den periodischen Schaden kannst du zusätzlich im Encounter die nächste passende Initiativephase abwarten.
7. Bei misslungener GE-Probe entscheidet die Spielleitung über die Bewegung und setzt den Token gegebenenfalls zurück. Der Hinweis im Editor kann den Eindruck erwecken, dass die Bewegung automatisch gestoppt wird. In der Beta bleibt die tatsächliche Korrektur der Tokenposition manuell.

![Pandämonium auf der Szene. Der Zwei-Schritt-Kreis und die violett markierten Felder sind gleichzeitig sichtbar. Rechts steht die Aufforderung zur GE-Probe.](assets/pre-effect-tutorials/zone-result.png)

**Tipp:** Die Spielleitung kann die bereits platzierte Zone mit den Regionswerkzeugen auswählen und verschieben. Danach gilt die neue Position. Das Verschieben der Zone und das Bewegen einer Figur sind zwei eigene Schritte.

## Übung 5: Eine Kreatur beschwören

Für **Herbeirufung des Feuers** wählst du beim Wirken ein passendes Feuerwesen. Das Ergebnis ist ein eigener Token auf der Szene.

1. Importiere **Herbeirufung des Feuers** als bearbeitbare Zauberkopie. Prüfe unter **Ilaris-Einstellungen → Benutzte Kompendien**, ob ein Kreaturen-Kompendium wie **Ilaris.kreaturen** gewählt ist.
2. Öffne im Zauberblatt **Automatisierung → Kreatur beschwören**. Wenn du das Beispiel auf einem eigenen Zauber nachbaust, lege den Baustein über **+ Automatisierung hinzufügen** an. Trage bei **Erlaubte Kreaturentypen** `elementar` ein. Lass die **Feste Kreaturenquelle** leer, damit die Auswahl im Zauberdialog erscheint. Die Vorlage lässt die Lebensdauer auf **Permanent**. Damit hat der Token hier keinen automatischen Ablauf nach Zauberdauer.

![Pre-Effect Kreatur beschwören. Erlaubter Typ elementar, leere feste Quelle und permanente Lebensdauer.](assets/pre-effect-tutorials/creature-pre-effect.png)

3. Schließe und öffne das Blatt erneut. Prüfe den Typ und die leere feste Quelle. Gib deiner Testfigur den Zauber und wähle ihren Token auf der Szene. Im Zauberdialog wählst du **elementar** und zum Beispiel **Feuerdschinn**. Wirke den Zauber erfolgreich und prüfe, ob der Kreatur-Token nahe der zaubernden Figur erscheint.

![Zauberdialog mit dem Kreaturentyp elementar und dem Feuerdschinn aus dem Kreaturen-Kompendium.](assets/pre-effect-tutorials/creature-picker-fire.png)

![Geöffnetes Kreaturblatt des beschworenen Feuerdschinns nach der erfolgreichen Herbeirufung.](assets/pre-effect-tutorials/creature-summon-result.png)

**Am Spieltisch:** Die Spielleitung prüft für dieses Beispiel das passende Element, die Voraussetzungen und die Beherrschung. Die wirkende Person braucht die Berechtigung zum Erstellen von Tokens und beim ersten Import der Kreatur auch zum Erstellen von Akteuren. Die Journal-Seite **Kreaturen beschwören** erklärt die Rechte genauer.

## Übung 6: Einen Gegenstand beschwören

Mit **Segen der Heiligen Ardare** erhält der Empfänger das Schwert **Armalion** als neues Item. Es erscheint im Inventar.

1. Importiere **Segen der Heiligen Ardare** als bearbeitbare Liturgiekopie. Öffne **Automatisierung → Gegenstand beschwören**. Bei einer eigenen Liturgie kannst du diesen Baustein über **+ Automatisierung hinzufügen** anlegen.
2. Wähle **Art: Waffe**, tippe **Armalion** in das Feld **Quelle** und wähle den Treffer aus dem Waffen-Kompendium. Wenn mehrere Treffer gleich heißen, helfen dir Kompendium und Typ bei der Auswahl. Stelle unter **Auslöser und Dauer** **16 Initiativephasen** ein und lass **Sofortwirkung** ausgeschaltet. Öffne die Liturgie erneut und kontrolliere, dass **Armalion** als Quelle angezeigt wird und die Dauer erhalten ist.

![Pre-Effect Gegenstand beschwören mit Quelltyp Waffe und der Kompendiumquelle für Armalion.](assets/pre-effect-tutorials/item-summon-pre-effect.png)

3. Wirke die Liturgie erfolgreich auf den gewünschten Empfänger. Öffne dessen Charakterblatt und suche **Armalion** unter **Kampf → Nahkampfwaffen**. Der Eintrag ist eine eigene Kopie. Prüfe zusätzlich den zugehörigen Eintrag im **Effekte**-Reiter, der die Dauer verwaltet.

![Charakterblatt nach der Beschwörung. Armalion ist als Nahkampfwaffe eingetragen.](assets/pre-effect-tutorials/item-summon-result.png)

**Am Spieltisch:** Wenn du den zugehörigen Beschwörungseffekt beendest, verschwindet auch die beschworene Kopie. Für die automatische Dauerverwaltung braucht der Empfänger einen Encounter, der die Initiativephasen fortschreibt.

## Übung 7: Einen Gegenstand verzaubern

**Bannschwert** verändert eine vorhandene eigene Waffe. Für die Übung brauchst du eine profane Waffe mit **Reichweite 0** im Inventar der zaubernden Figur und ausreichend AsP für das Ritual.

1. Importiere **Bannschwert** als bearbeitbare Zauberkopie. Öffne unter **Automatisierung** den Baustein **Gegenstand verändern**. Prüfe die erlaubten Waffentypen sowie **Bis Bindung gelöst wird**. Die Vorlage bindet **4 gAsP**.
2. Prüfe die **Gegenstandsänderung** für den **Schadenstyp**. Bei **Neuer Schadenstyp** steht **Magisch**. Für einen eigenen Zauber kannst du diese Änderung mit **+ Gegenstandsänderung hinzufügen** einrichten. Schließe und öffne den Zauber erneut und prüfe die gespeicherten Werte.

![Gegenstand verändern im Bannschwert-Pre-Effect mit Energiebindung und magischem Schadenstyp.](assets/pre-effect-tutorials/item-enchantment-pre-effect.png)

3. Wähle die vorhandene Waffe im Zauberdialog unter **Waffe verzaubern** und wirke den Zauber erfolgreich. Öffne danach das Waffenblatt. Es zeigt als wirksamen Schadenstyp **Magisch**, den ursprünglichen Wert als **Grundwert** und die Verzauberung in der Verzauberungsliste.

![Waffenblatt nach Bannschwert. Die Waffe zeigt Magisch als wirksamen Schadenstyp und behält den profanen Grundwert.](assets/pre-effect-tutorials/item-enchantment-result.png)

4. Löse die Bindung über den Verzauberungseintrag. Prüfe, dass die Waffe im Inventar bleibt, wieder ihren Grundschadenstyp verwendet und die gebundene Energie freigegeben ist.

**Am Spieltisch:** Die Spielleitung prüft die Voraussetzungen des Objektrituals. Der zusätzliche Bannungsbonus gilt nur im passenden Angriffskontext. Für diese Übung genügt die Kontrolle des Schadenstyps.

## Bilder und Aktualisierung

Nach Änderungen an den Übungsschritten erzeugt `node utils/generate-pre-effect-tutorial-journal.mjs` die passenden Journalseiten neu. Anschließend aktualisiert `npm run pack-all` das Kompendium.

Die Bilddateien liegen unter `docs/assets/pre-effect-tutorials/`; die Rohaufnahmen sind im Unterordner `raw/` abgelegt. Nummerierte Umrandungen und Pfeile sollen auch ohne Farberkennung verständlich sein. Schreibe den Alternativtext anhand der tatsächlichen Aufnahme um, wenn deren Inhalt abweicht.

Für nachvollziehbare spätere Aktualisierungen müssen die Rohaufnahmen und die Schritte zur Annotation zusammen mit Versions- und Fixture-Angaben erhalten bleiben. Verwende dafür eine isolierte Testwelt ohne private Nutzerdaten. Prüfe nach einer Änderung an Item-Blatt oder Verhalten alle Schritte und Bilder erneut. Führe keine Aussage über ein nicht sichtbares Feld oder eine nicht getestete Wirkung allein aus einem Screenshot ab.

Die Aufnahmen entstanden in isolierten Foundry-v14-Welten. Die Tests unter `e2e/cases/e2e-tutorial-authoring/` und `e2e/cases/e2e-080-pre-effect-tutorials/` legen ihre Übungsdokumente selbst an und räumen sie danach auf. `zone-authoring.spec.ts` erfasst das Pandämonium-Profil, die Kartenansicht stammt aus dem Pandämonium-Durchlauf der Vorführwelt. `annotations.json` und `annotations-zones.json` enthalten die Markierungen. Die Anleitung in `utils/tutorial-annotations/README.md` beschreibt, wie sie aus den Rohbildern neu erzeugt werden.

Weitere Hinweise zu unterstützten und manuellen Folgen stehen im [Beta-Leitfaden](pre-effect-beta-guide.md), in der [Beta-Liste](pre-effect-beta.md) und in der In-Game-Kurzübersicht **Zauber, Liturgien & Pre-Effects**.
