# Pre-Effect-Lücken für die vollständige Zauberabdeckung

Dieses Dokument erfasst die offenen Unterschiede zwischen dem gegenwärtigen
Pre-Effect-System und der vollständigen Regelwirkung der überprüften Zauber.
**Stand: 23. September 2026.** Es ist die Arbeitsgrundlage für spätere
OpenSpec-Änderungen; es nimmt keine Vorentscheidung über ihre Reihenfolge vor.

## Geltungsbereich

Nicht enthalten sind die ausdrücklich als Platzhalter behandelten Zauber:
_Destructibo Arcanitas_, _Memorans Gedächtniskraft_, _Respondami
Wahrheitszwang_, _Krötensprung_, _Spinnenlauf_ und _Granit und Marmor_. Für sie
reicht ein sichtbarer, regelneutraler Hinweis-Effekt.

„Teilweise“ bedeutet hier: Der verwendbare Pre-Effect- oder Zone-Baustein
existiert bereits, aber mindestens eine regelrelevante Wirkung des konkreten
Zaubers fehlt. Eine sichtbare Markierung zählt nicht als erzwungene
Regelwirkung.

_Krabbelnder Schrecken_ ist vollständig im vereinbarten Umfang: Bei
misslungener Willenskraft-Probe erzeugt er den sichtbaren, zeitlich begrenzten
Marker _Handlungsunfähig_. Das System verwaltet noch keine Kampfhandlungen und
leitet aus diesem Marker daher keine Aktionssperre ab; das ist keine offene
Pre-Effect-Lücke.

## Offene Zauberwirkungen – priorisiert

P0 ist ausschließlich Compendium-Autoring auf bereits vorhandenen Bausteinen.
P1/P2 bündeln kleine, mehrfach nutzbare Erweiterungen. P5 bleibt bewusst
zuletzt.

| Priorität | Zauber                             | Stand heute                                                                                                                                        | Für vollständige Abdeckung fehlt                                                                                                                                               |
| --------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P0        | _Dämonenbann — Magie unterdrücken_ | Zone und auf `Dämonisch` begrenzter Ilaris-Modifikator sind vorhanden; der Zauber besitzt aber noch keine entsprechende Quelldaten.                | Konkrete passive Zone mit Geometrie, Dauer und Fertigkeitsmalus authoren.                                                                                                      |
| P0        | _Blitz dich find_                  | Ziel-eigene Magieresistenz ist umgesetzt und im Zauber aktiviert.                                                                                  | Den globalen `-2`-Pre-Effect authoren.                                                                                                                                         |
| P1        | _Wand aus Flammen_                 | Persistente rechteckige Zonen, Rotation, Durchquerungs-Trigger und _Nachbrennen_ sind vorhanden; der Zauber enthält gegenwärtig nur Sofortschaden. | Rechteckige, persistente Quelle mit 4W6 beim Durchqueren, KO-12 beim Annähern, _Nachbrennen_ und quellendefinierter Größen-Skalierung authoren.                                |
| P2        | _Bannschwert_                      | Nicht abgedeckt.                                                                                                                                   | Waffenauswahl, zeitlich begrenzte oder permanente Verzauberung sowie Kennzeichnung als magisch mit Bannungsbonus `+2`.                                                         |
| P2        | _Pandämonium_                      | Persistente passive Zone, DOT und GE-16-Bewegungswiderstand sind authoriert.                                                                       | Filter für Wesen ohne _Unheilig_. Die misslungene Bewegungsprobe bleibt ein Spielleitungs-Hinweis, nicht automatisches Token-Zurücksetzen.                                     |
| P2        | _Schutzkreis gegen Daimonide_      | Zonen- und Bewegungswiderstandsablauf sind ausreichend; Quelldaten fehlen.                                                                         | Zonenprofil plus datengetriebenen Filter auf `system.kreaturentyp` und Beschwörungsschwierigkeit authoren. _Bannkreis_ nutzt denselben Hinweis-Ablauf.                         |
| P3        | _Armatrutz_                        | Nicht authoriert.                                                                                                                                  | Zeitlich begrenzte Änderung des abgeleiteten RS, einschließlich `+1 RS` je zwei Stufen Mächtige Magie.                                                                         |
| P3        | _Corpofrigo Kälteschock_           | Ziel-MR ist authoriert; Athletik kann über den vorhandenen Selektor auf Bewegungsproben eingeschränkt werden.                                      | Pre-Effect für Athletik und stufenweise GS-Teilung; außerdem den elementaren Nebeneffekt _Erfrieren_.                                                                          |
| P3        | _Fesselranken_                     | Der Basis-Pre-Effect kann _Umklammern_ wiederverwenden, ist aber noch nicht im Zauber authoriert.                                                  | Basiswirkung authoren; optional _Dornenfessel_ mit Schaden nach misslungener Befreiung.                                                                                        |
| P4        | _Ignisphaero_                      | Nicht authoriert.                                                                                                                                  | Caster-eigenen Sphären-Actor mit `Detonieren`, kreisförmige Distanz-Schadensreduktion und Konzentrations-Lebenszyklus. Blickkontakt bleibt Spieler-/Spielleitungsentscheidung. |
| P5        | _Corpofesso Gliederschmerz_        | Nicht authoriert; weitreichendste verbleibende Regelwirkung.                                                                                       | Kategorie `körperlich` für Fertigkeiten, gemeinsame Ereignisse aus Fertigkeits- und Kampfproben sowie actor-eigenes DH\*-Intervall mit Erschöpfung.                            |

## Seit der Ersterfassung erledigt

- _Krähenruf_ und _Skelettarius Totenherr_: `summonActor`, Auswahl aus dem
  Kreaturen-Compendium und Tokenplatzierung sind umgesetzt und authoriert.
- _Ignifaxius Flammenstrahl_: ballistische Auflösung, Feuerschaden mit
  Skalierung und _Nachbrennen_ sind umgesetzt und authoriert.
- Ziel-eigene Magieresistenz: Das Ziel würfelt `1W20`; MR plus Wurf wird zur
  Schwierigkeit der Zauberprobe.
- Nicht-runde Zonen speichern ihre Rotation und werden korrekt ausgerichtet.

### Lieferreihenfolge der Bausteine

1. **P0:** _Dämonenbann_ und _Blitz dich find_ ausschließlich in den
   Quelldaten authoren.
2. **P1:** Skalierbare Zonenausmaße ergänzen und _Wand aus Flammen_ authoren.
3. **P2:** Gefilterte Zonen, Waffenverzauberung sowie abgeleitete RS/GS
   angehen; daraus folgen _Pandämonium_, _Schutzkreis_, _Bannschwert_,
   _Armatrutz_ und _Corpofrigo_.
4. **P3:** _Fesselranken_ und die noch fehlenden elementaren Nebeneffekte
   angehen.
5. **P4:** Konzentrations-Lebenszyklus ergänzen und anschließend
   _Ignisphaero_ authoren.
6. **P5:** _Corpofesso_ zuletzt, weil dafür Fertigkeitsdaten und zwei
   unterschiedliche Wurfeldialoge gemeinsam Instrumentierung brauchen.

## Gemeinsame Erweiterungspunkte

- **Compendium-Autoring:** Mehrere Zauber haben keine `preEffects` oder
  `zone`-Quelldaten, obwohl die benötigte Infrastruktur vorhanden ist. Diese
  Datenarbeit bleibt von neuen Regelbausteinen getrennt planbar.
- **Gefilterte Zonen:** _Pandämonium_ und _Schutzkreis gegen Daimonide_
  benötigen Filter auf Actor- bzw. Kreatureneigenschaften. Für einen
  _Schutzkreis_ soll der Textwert der Zauberquelle (etwa `Daimonide`) als
  konfigurierbarer String gegen `system.kreaturentyp` des Kreatur-Actors
  verglichen werden. Damit kann derselbe Mechanismus auch andere Schutzkreise
  abbilden, ohne eine feste Liste von Kreaturenkategorien im Code zu pflegen.
  Die Filter dürfen nicht die bestehende Regionsgeometrie duplizieren.
  _Dämonenbann_ verwendet dagegen den vorhandenen Fertigkeits-Selektor.
- **Zonengeometrie:** Nicht-runde Zonen speichern ihre Rotation. Offen bleibt
  eine quellendefinierte Größen-Skalierung durch Mächtige Magie, etwa Länge
  und Höhe einer Wand.
- **Zustände und abgeleitete Werte:** RS, prozentuale GS und
  aktivitätsabhängige Erschöpfung brauchen jeweils eine Regelgrenze, damit ein
  Active Effect nicht nur einen irreführenden Marker erzeugt.
- **Körperliche Anstrengung:** _Corpofesso_ braucht eine Fertigkeitskategorie
  `körperlich` und einen gemeinsamen Abschluss-Hook für Fertigkeits- und
  Kampfproben. Der verursachende Active Effect führt dabei seinen eigenen
  Ereignis- und DH\*-Stand.
- **Kreaturenbeschwörung:** _Krähenruf_ und _Skelettarius Totenherr_ sind
  umgesetzt. Weitere Beschwörungszauber können denselben `summonActor`-
  Baustein verwenden.

## Konzentration (offen)

Konzentration ist ein noch fehlender, wiederverwendbarer Lebenszyklus für jede
Wirkung mit `requiresConcentration`. Eine Anwendung wird mit der zaubernden
Person und einer gemeinsamen Anwendungs-ID verbunden.

Die vollständige Aktion _Konzentration (voll)_ muss nicht nachgebildet
werden: Das System verwaltet weder die Wahl dieser Aktion in jeder
Initiativphase noch ihre Einschränkung für Freie Aktionen und Reaktionen. Als
ausreichende Ergänzung für konzentrierte Pre-Effects endet die Konzentration,
wenn die zaubernde Person einen neuen Zauber beginnt oder eine andere
Fertigkeitsprobe ablegt.

Eingetretener Schaden eröffnet dagegen die besondere Willenskraft-Probe der
Aktion Konzentration: Schwierigkeit 16, erhöht um `+4` je gerade erlittener
Wunde. Diese Probe zählt nicht als unterbrechende Fertigkeitsprobe; nur ihr
Misslingen beendet die Konzentration.

Beim Ende muss der Lebenszyklus alle zur Anwendungs-ID gehörenden Artefakte
entfernen: Active Effects, beschworene Gegenstände, beschworene Actors/Tokens
und Zonen. Damit endet zum Beispiel eine nicht detonierte _Ignisphaero_
vollständig und ohne verwaiste Dokumente.

## Ballistische Zauber

Ein Zauber braucht eine explizite Ballistik-Kennung in seinen Quelldaten. Nach
einer erfolgreichen Zauberprobe gegen ein Ziel führt die Auflösung, vor jedem
Pre-Effect, dieselben Schritte wie ein Fernkampfangriff aus:

1. Direkte Sichtlinie zum Ziel prüfen.
2. Dem Ziel die Abwehr eines Fernkampfangriffs ermöglichen, einschließlich
   vorhandener Abwehrmodifikatoren.
3. Nur bei nicht abgewehrtem Zauber Schaden, elementare Nebeneffekte und
   weitere Pre-Effects auf das Ziel anwenden.

Damit verwendet _Ignifaxius Flammenstrahl_ keinen Sonderweg. Derselbe Ablauf
steht allen als ballistisch markierten Zaubern offen.

## Elementare Nebeneffekte

Elementare Nebeneffekte werden an den vom Spielleiter konfigurierten
Schadenstyp gebunden. Ein Schadenstyp erhält dazu optional eine
`elementalSideEffect`-Kennung. Aktuell ist nur _Nachbrennen_ implementiert
und dem Standard-Schadenstyp Feuer zugeordnet:

| Schadenstyp | Nebeneffekt        | Status    | Regelwirkung                                                                                   |
| ----------- | ------------------ | --------- | ---------------------------------------------------------------------------------------------- |
| Eis         | _Erfrieren_        | Offen     | KO 20: 1 Erschöpfung; bei drei Wunden aus einem Angriff KO 24, um 1 Erschöpfung zu vermeiden.  |
| Wasser      | _Ertränken_        | Offen     | GE 20: bis zur übernächsten Initiativephase handlungsunfähig.                                  |
| Humus       | _Fesseln_          | Offen     | GE 20: für vier Initiativephasen bewegungsunfähig.                                             |
| Feuer       | _Nachbrennen_      | Umgesetzt | KO 20: nach vier Initiativephasen einmalig 1 Wunde, sofern nicht gelöscht.                     |
| Erz         | _Niederschmettern_ | Offen     | KK 20: stürzen.                                                                                |
| Luft        | _Zurückstoßen_     | Offen     | KK 20: vier Schritt zurück; als Spielleitungs-Hinweis, nicht durch automatische Tokenbewegung. |

Bei Schaden löst eine konfigurierte Kennung die passende Regelwirkung aus.
Ein reiner Nebeneffekt ohne Schaden benötigt weiterhin den noch nicht
implementierten Konterproben-Pfad. _Ignifaxius_ verwendet die vorhandene
Feuer-/Nachbrennen-Kennung; _Ignisphaero_ und _Wand aus Flammen_ können sie
nach ihrem jeweiligen Quell-Autoring wiederverwenden.

## Bereits vorhandene Bausteine

- Persistente Regionen mit Eintritts-, Runden- und
  Durchquerungsauslösern, einschließlich der bewussten Entscheidung, Bewegung
  nicht selbst zurückzusetzen.
- Direktschaden, Schaden über Zeit, zeitlich begrenzte regelbewusste
  Probenmodifikatoren, Widerstands-Ergebniszweige und sichtbare Marker.
- Temporäre Beschwörung von Actor-eigenen Gegenständen, zum Beispiel für
  _Hexenkrallen_.

Siehe auch die [aktive Wirkungsinventur](spell-liturgy-effect-inventory.md)
und die [allgemein zurückgestellten Mechaniken](pre-effect-deferred-mechanics.md).
