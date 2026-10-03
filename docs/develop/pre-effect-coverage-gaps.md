# Pre-Effect-Lücken für die vollständige Zauberabdeckung

**Stand: 3. Oktober 2026.** Diese Liste nennt nur noch tatsächlich offene oder bewusst manuelle Punkte. Den Abgleich aller gleichartigen Zauber enthält die [Familienprüfung](pre-effect-family-audit.md). Fertige Bausteine sind nicht erneut als Lücken aufgeführt.

## Nächste Änderungen

| Thema            | Ist-Zustand                                                                                                                                                 | Nächster Schritt                                                                                                                                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| _Pandämonium_    | Persistente Zone mit DOT, _Unheilig_-Filter und GE-16-Bewegungshinweis vorhanden.                                                                           | Im Proposal `scale-pandemonium-radius`: `+4 Schritt` Radius pro Mächtige-Magie QS authoren. Tokenbewegung bleibt GM-Entscheidung.                                                                                        |
| Sphaero-Zauber   | _Ignisphaero_ besitzt eine kontrolliert detonierbare Kugel; die fünf anderen Elementvarianten haben noch keine Pre-Effect-Daten.                            | Varianten mit passendem Schadenstyp authoren; `detonate-spell-spheres-at-duration-end` korrigiert gesondert die Explosion beim regulären Ablauf. Bewegung, Blickkontakt und _Vorgegebene Bewegung_ bleiben manuell.      |
| Antimagie        | Alle zehn Antimagiezauber haben die vier expliziten, exklusiven Formen. Nur _Dämonenbann: Magie unterdrücken_ besitzt bisher Zonen-/Fertigkeitswirkung.     | Die neun analogen Unterdrückungsformen datengetrieben ergänzen. Die drei anderen Formen bleiben regeltechnisch manuell.                                                                                                  |
| Beschwörungen    | _Krähenruf_ und _Skelettarius_ verwenden den `summonCreature`-Baustein.                                                                                     | Enge Klone (_Krähenruf (Tiergeist)_, _Tairachs Krieger_) authoren. Für Elementar-/Dämonenbeschwörung erst Element-/Typfilter und Kosten/Zielwahl pro Quelle prüfen; nicht blind das generische Kreaturenprofil kopieren. |
| Weitere Wände    | _Wand aus Flammen_ und _Wand aus Dornen_ haben persistente Rechteck-Zonen.                                                                                  | _Gletscherwand_, _Orkanwand_, _Wasserwand_, _Wand aus Erz_ je nach eigener Regelwirkung planen. Härte, Klettern und wiederholte Befreiungsproben sind nicht automatisch durch die gemeinsame Geometrie abgedeckt.        |
| DH\*-Anstrengung | _Corpofesso_ zählt nun jede eigene Phase im gestarteten Encounter statt Würfe. Außerhalb eines Encounters ist für automatische Zählung ein Encounter nötig. | _Movimento Dauerlauf_ (beide Varianten), _Weg des Windes_ und _Lied des Wanderers_ als Intervall-/DH\*-Buffs gesondert prüfen.                                                                                           |

## Manuelle Beta-Grenzen

- Alle vier _Schutzkreis_-Quellen besitzen bereits Zonen und Kreaturentyp-Filter (`system.kreaturentyp`; Helden werden als humanoid behandelt). Die Grenze der Beschwörungsschwierigkeit, verbindliches Eintrittsverbot und _Bannkreis_ mit Heranziehen, zweistündiger MR-Befreiung und Immunität bleiben manuell. Der Marker ist keine automatische Tokensperre.
- _Skelettarius Totenherr_: Auswahl/Beschwörung funktioniert. Leichenvoraussetzung und -platzierung, zwei INI-Phasen bis zur Einsatzbereitschaft sowie _Schnelle Erhebung_ verbleiben bei Spielleitung und Spielern.
- _Wand aus Flammen_: Das regelsprachliche „Annähern“ wird im vorhandenen Zonenablauf als **Betreten** behandelt. Das Eintrittsereignis löst die KO-12-/Nachbrennen-Prüfung aus; Durchqueren löst den separaten Schaden aus. Es gibt keine automatische Bewegungssperre. Falls das am Spieltisch missverständlich ist, einen Anwendungshinweis im Zauber ergänzen.
- _Ignisphaero_: Nach dem geplanten regulären Wirkungsende bleiben kontrollierte Bewegung, Blickkontakt und _Vorgegebene Bewegung_ manuell. Ein Konzentrationsabbruch ist nicht derselbe Timer-Endpunkt.
- _Handlungsunfähig_ ist ein sichtbarer Marker; mangels Kampfaktionsverwaltung keine technische Aktionssperre. Das ist keine weitere Pre-Effect-Lücke für die Beta.
- _Destructibo Arcanitas_, _Memorans Gedächtniskraft_, _Respondami Wahrheitszwang_, _Krötensprung_, _Spinnenlauf_ und _Granit und Marmor_ sind vereinbarte Fluff-/Hinweiszauber ohne automatisierte Regelwirkung.

## Bereits vorhandene gemeinsame Bausteine

Ziel-eigener MR-Wurf, ballistische Abwehr, zeitliche Active Effects, Schaden/DOT, elementare Nebeneffekte, Konzentrations-Bereinigung, Kreaturenbeschwörung, gefilterte persistente Zonen, Rechteckrotation und skalierbare Zonengeometrie sowie GM-Hinweise für Bewegungswiderstand sind vorhanden. Die Regeln für elementare Nebeneffekte sind an die konfigurierten Schadenstypen gebunden; bei Schaden gilt ihre Wundenschwelle, bei reinem Nebeneffekt die gesondert konfigurierte Konterprobe. Eine neue Quelle muss diese Profile korrekt authoren, aber nicht erneut als fehlende Systemfähigkeit beschreiben.

### Konzentration und Ballistik

Die Konzentrations-Anwendungs-ID verbindet Wirkung und zaubernde Person. Beginnt diese einen weiteren Zauber oder legt sie eine andere Fertigkeitsprobe ab, endet die Konzentration samt zugehörigen Effects, Gegenständen, Actors/Tokens und Zonen. Nach erlittenem Schaden ist stattdessen eine Willenskraft-Probe 16 nötig, erschwert um `+4` je gerade erlittener Wunde; diese Probe selbst unterbricht nicht. Die Aktion _Konzentration (voll)_ pro Initiativephase und die Sperre Freier Aktionen/Reaktionen werden mangels Aktionsverwaltung nicht technisch durchgesetzt. Bei einer Kugel ist Konzentrationsabbruch derzeit Bereinigung, **nicht** die künftig geplante Explosion beim regulären Timerende.

Ballistisch markierte Zauber verlangen nach erfolgreicher Zauberprobe direkte Sichtlinie und Fernkampf-Abwehr vor der Schadensanwendung. Danach wirken Schaden und eventuelle elementare Nebeneffekte nur auf ein nicht erfolgreich abwehrendes Ziel. Ein magieresistentes Ziel würfelt seine `1W20` selbst; dessen MR plus Wurf ist die Schwierigkeit der Zauberprobe.

### Elementare Nebeneffekte

| Schadenstyp (Standard) | Nebeneffekt        | Regelwirkung / Beta-Grenze                                                                      |
| ---------------------- | ------------------ | ----------------------------------------------------------------------------------------------- |
| Eis                    | _Erfrieren_        | KO 20; bei drei Wunden aus einem Angriff KO 24 statt 20; bei Misslingen ein Punkt Erschöpfung.  |
| Wasser                 | _Ertränken_        | GE 20; _Handlungsunfähig_ bis zur übernächsten Initiativephase als Marker.                      |
| Humus                  | _Fesseln_          | GE 20; vier Initiativephasen nicht von Ort und Stelle bewegen, ohne automatische Tokenblockade. |
| Feuer                  | _Nachbrennen_      | KO 20; nach vier Initiativephasen einmalig eine Wunde, falls nicht gelöscht.                    |
| Erz                    | _Niederschmettern_ | KK 20; Sturz als zu bearbeitender Zustand/Hinweis.                                              |
| Luft                   | _Zurückstoßen_     | KK 20; vier Schritt Zurückwurf als GM-Hinweis, nicht als automatische Tokenbewegung.            |

Bei einem Schadensangriff werden die Nebeneffekte erst ab der vorgesehenen Wundenschwelle relevant; zusätzliche Wunden skalieren die Probe. Ein rein durch einen Zauber ausgelöster Nebeneffekt verwendet dagegen die im Pre-Effect angegebene Konterprobe (mit der Mächtige-Magie-Skalierung), nicht zwangsläufig das Attribut des konfigurierten Schadenstyps. Der Schadenstyp der Kugel- und Strahlzauber bestimmt ihren Nebeneffekt; die fünf noch nicht authorierten Sphaeros benötigen nur die korrekte Typzuordnung.

Siehe auch das [Wirkungsinventar](spell-liturgy-effect-inventory.md) und die [bewusst zurückgestellten Mechaniken](pre-effect-deferred-mechanics.md).
