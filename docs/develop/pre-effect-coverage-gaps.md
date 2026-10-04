# Pre-Effect-Lücken für die vollständige Zauberabdeckung

**Stand: 4. Oktober 2026.** Diese Liste nennt nur noch tatsächlich offene oder bewusst manuelle Punkte. Den Abgleich aller gleichartigen Zauber enthält die [Familienprüfung](pre-effect-family-audit.md). Fertige Bausteine sind nicht erneut als Lücken aufgeführt.

## Nächste Änderungen

| Thema                 | Ist-Zustand                                                                                                                                         | Nächster Schritt                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Weitere Wände         | _Wand aus Flammen_ und _Wand aus Dornen_ haben persistente Rechteck-Zonen.                                                                          | _Gletscherwand_, _Orkanwand_, _Wasserwand_ und _Wand aus Erz_ einzeln prüfen. Härte, Klettern und wiederholte Befreiungsproben werden durch gemeinsame Geometrie nicht abgedeckt.                                                                                                                                                                                                                                       |
| Weitere Beschwörungen | _Krähenruf_, _Krähenruf (Tiergeist)_, _Skelettarius Totenherr_ und _Tairachs Krieger_ nutzen `summonCreature`.                                      | Nur die fehlenden `summonCreature`-Pre-Effects in den Zauberquellen eintragen: jeweils eine Kreaturenart oder einen festen Actor. Elementgebundene Zauber verwenden vorerst den vorhandenen Typ `elementar`; Spielende wählen selbst einen Actor des passenden Elements. Dafür ist kein zusätzlicher Elementfilter nötig. Kosten, Bindung, Material und Einsatzbereitschaft bleiben getrennte, vorerst manuelle Regeln. |
| Pandämonium-Radius    | `+4 Schritt` je Mächtige-Magie QS ist in den Quelldaten und in Unit-Tests für QS 0/1/2 belegt. Der bestehende E2E-Lauf prüft die Zone nur mit QS 0. | Bei einer passenden E2E-Erweiterung die tatsächlich platzierte Region mit QS 1/2 messen; die Skalierung nicht erneut implementieren.                                                                                                                                                                                                                                                                                    |

## Manuelle Beta-Grenzen

- Alle vier _Schutzkreis_-Quellen besitzen bereits Zonen und Kreaturentyp-Filter (`system.kreaturentyp`; Helden werden als humanoid behandelt). Die Grenze der Beschwörungsschwierigkeit, verbindliches Eintrittsverbot und _Bannkreis_ mit Heranziehen, zweistündiger MR-Befreiung und Immunität bleiben manuell. Der Marker ist keine automatische Tokensperre.
- _Skelettarius Totenherr_: Auswahl/Beschwörung funktioniert. Leichenvoraussetzung und -platzierung, zwei INI-Phasen bis zur Einsatzbereitschaft sowie _Schnelle Erhebung_ verbleiben bei Spielleitung und Spielern.
- _Wand aus Flammen_: Das regelsprachliche „Annähern“ wird im vorhandenen Zonenablauf als **Betreten** behandelt. Das Eintrittsereignis löst die KO-12-/Nachbrennen-Prüfung aus; Durchqueren löst den separaten Schaden aus. Es gibt keine automatische Bewegungssperre. Falls das am Spieltisch missverständlich ist, einen Anwendungshinweis im Zauber ergänzen.
- Alle sechs Sphaero-Zauber besitzen nun `spellSphere`-Quelldaten und detonieren bei bewusstem Zünden, regulärem Wirkungsende oder Konzentrationsverlust. Kontrollierte Bewegung, Blickkontaktverlust und _Vorgegebene Bewegung_ bleiben manuell.
- Alle zehn Antimagiezauber besitzen die vier expliziten Formen; _Magie unterdrücken_ ist als Fertigkeitszone authoriert. _Gegenzauber_, _Zauber aufheben_ und _Wesenheit bannen_ bleiben vorerst manuell und brauchen bei einer Automatisierung je eigene Ziel- und Regelprüfung.
- _Handlungsunfähig_ ist ein sichtbarer Marker; mangels Kampfaktionsverwaltung keine technische Aktionssperre. Das ist keine weitere Pre-Effect-Lücke für die Beta.
- _Destructibo Arcanitas_, _Memorans Gedächtniskraft_, _Respondami Wahrheitszwang_, _Krötensprung_, _Spinnenlauf_ und _Granit und Marmor_ sind vereinbarte Fluff-/Hinweiszauber ohne automatisierte Regelwirkung.

## Bereits vorhandene gemeinsame Bausteine

Ziel-eigener MR-Wurf, ballistische Abwehr, zeitliche Active Effects, Schaden/DOT, elementare Nebeneffekte, Konzentrations-Bereinigung, Kreaturenbeschwörung, gefilterte persistente Zonen, Rechteckrotation und skalierbare Zonengeometrie sowie GM-Hinweise für Bewegungswiderstand sind vorhanden. Die DH\*-Boni von _Movimento Dauerlauf_ (beide Varianten), _Weg des Windes_ und _Lied des Wanderers_ sind authoriert; Corpofesso liest sein Intervall in jeder berechtigten Encounter-Phase vom aktuellen DH\* ab. Das allgemeine Anstrengungsintervall bleibt außerhalb dieser Automatisierung. Die Regeln für elementare Nebeneffekte sind an die konfigurierten Schadenstypen gebunden; bei Schaden gilt ihre Wundenschwelle, bei reinem Nebeneffekt die gesondert konfigurierte Konterprobe. Eine neue Quelle muss diese Profile korrekt authoren, aber nicht erneut als fehlende Systemfähigkeit beschreiben.

### Konzentration und Ballistik

Die Konzentrations-Anwendungs-ID verbindet Wirkung und zaubernde Person. Beginnt diese einen weiteren Zauber oder legt sie eine andere Fertigkeitsprobe ab, endet die Konzentration samt zugehörigen Effects, Gegenständen, Actors/Tokens und Zonen. Nach erlittenem Schaden ist stattdessen eine Willenskraft-Probe 16 nötig, erschwert um `+4` je gerade erlittener Wunde; diese Probe selbst unterbricht nicht. Die Aktion _Konzentration (voll)_ pro Initiativephase und die Sperre Freier Aktionen/Reaktionen werden mangels Aktionsverwaltung nicht technisch durchgesetzt. Bei einer Kugel detoniert die zugehörige Sphäre beim Konzentrationsabbruch vor der Bereinigung; beim regulären Ende ihres Timers detoniert sie ebenfalls.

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

Bei einem Schadensangriff werden die Nebeneffekte erst ab der vorgesehenen Wundenschwelle relevant; zusätzliche Wunden skalieren die Probe. Ein rein durch einen Zauber ausgelöster Nebeneffekt verwendet dagegen die im Pre-Effect angegebene Konterprobe (mit der Mächtige-Magie-Skalierung), nicht zwangsläufig das Attribut des konfigurierten Schadenstyps. Der Schadenstyp der authorierten Kugel- und Strahlzauber bestimmt ihren jeweiligen Nebeneffekt.

Siehe auch das [Wirkungsinventar](spell-liturgy-effect-inventory.md) und die [bewusst zurückgestellten Mechaniken](pre-effect-deferred-mechanics.md).
