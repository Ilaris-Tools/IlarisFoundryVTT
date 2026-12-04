# Runtime Verification: add-concentration-lifecycle

**Scope:** `runtime-relevant`
**Status:** `passed`
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** `feature/effect-extension-2` worktree

## Applicability

Konzentration beendet in Foundry verteilte persistente Dokumente: Active Effects,
eingebettete Gegenstände, beschworene Token und Regionen. Außerdem öffnet der
Schadenspfad eine eigentümerseitige Willenskraft-Probe. Deshalb müssen sichtbare
Unterbrechung und vollständige Dokumentbereinigung im laufenden World geprüft
werden.

## Traceability

| Case  | Requirement scenario / task                                                     | Player-visible behavior                                                                               |
| ----- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| RV-01 | Konzentrationsanwendung auf neue Zauber-/Fertigkeitsprobe beenden; Tasks 12, 13 | Ein neuer Zauber oder eine andere Probe entfernt ausschließlich die zugehörigen sichtbaren Artefakte. |
| RV-02 | Schadensstörung mit Willenskraft 16 + 4 je Wunde; Task 13                       | Der Eigentümer erhält die Willenskraft-Probe; Erfolg erhält, Fehlschlag beendet die Konzentration.    |

## Preconditions and baseline

- **World / user / scene:** `ilaris-e2e-world-v14363-r1`, GM und Eigentümer-Client auf der E2E-Szene.
- **Actors, items, packs, and settings:** `HatAlles`, dessen vorhandener Pre-Effect-Zauber nur für den Test Konzentration verlangt, sowie ein temporäres Willenskraft-Talent, Effekt, Gegenstand, Token und Region.
- **Baseline IDs/state to restore:** alle in den Fällen angelegten Effekt-, Item-, Token-, Region- und Chat-IDs sowie Zielauswahl.
- **Restart action:** `Restart`, weil ausschließlich Code, Templates und Tests geändert werden.
- **Foundry v14 API / wiki references consulted:** ActiveEffect, Actor#deleteEmbeddedDocuments, RegionDocument#delete und TokenDocument#delete; die Community-Wiki-Suche ergab keinen einschlägigen zusätzlichen Traversal-Helper.

## UI acceptance contract

Keine neue UI-Fläche. Die bestehende Fertigkeitsprobe wird als Willenskraft-Probe wiederverwendet; ihre vorhandene Darstellung bleibt unverändert.

## Cases

### RV-01 — Neue Handlung beendet nur die eigene Konzentration

- **Trace:** Requirement „Concentrated applications end atomically on agreed interruption“; Task 12.
- **Status:** `passed`
- **Fixture/setup:** Zwei getrennte konzentrierte Anwendungen desselben Akteurs mit Effekt, Gegenstand, Token und Region anlegen.
- **Visible player path:** Einen konzentrierten Zauber erfolgreich wirken; einen weiteren Zauber beziehungsweise eine gewöhnliche Fertigkeitsprobe ausführen.
- **Expected visible result:** Alle Artefakte der ersten Anwendung verschwinden; die zweite Anwendung bleibt erhalten.
- **Visual assertion:** Nicht anwendbar; keine neue Ansicht. Bestehender Chat-/Fertigkeitsdialog bleibt sichtbar.
- **State corroboration:** Effekte und Items des Akteurs sowie Token und Regionen der Szene enthalten nur noch die nicht unterbrochene Anwendungs-ID.
- **`page.evaluate` use:** begrenzt auf Fixture, Zustandsprüfung und Aufräumen; Zaubern und Probe erfolgen über sichtbare Dialoge.
- **Console/page errors:** keine.
- **Evidence:** `e2e-048`, Test „a visible recast removes every artifact …“ sowie „a visible ordinary skill roll interrupts …“ (24.09.2026).
- **Cleanup:** Neue Active Effects, Testgegenstand, Token, Region, Chat und Zielauswahl wurden im `afterEach` zurückgesetzt.
- **Result / unverified boundary:** bestanden. Der Neucast und die gewöhnliche Probe wurden über sichtbare Dialoge ausgeführt; die dokumentbasierte Mehrartefakt-Fixture ist nur Setup und Zustandsprüfung.

### RV-02 — Schaden verlangt eine eigentümerseitige Willenskraft-Probe

- **Trace:** Requirement „Concentrated applications end atomically on agreed interruption“; Task 13.
- **Status:** `passed`
- **Fixture/setup:** Konzentrierte Anwendung am eigentümergeführten Held anlegen; deterministischen Schaden für eine und zwei Wunden vorbereiten. Der Null-Wunden-Pfad ist zusätzlich im Unit-Test abgedeckt.
- **Visible player path:** Schaden über die bestehende Schadensaktion zufügen; den sichtbaren Willenskraft-Dialog beim Eigentümer öffnen und je einmal Erfolg sowie Fehlschlag auslösen.
- **Expected visible result:** Keine Probe bei null Wunden; bei einer bzw. mehreren Wunden Schwierigkeit 20 bzw. 24. Erfolg lässt Artefakte bestehen, Fehlschlag entfernt sie.
- **Visual assertion:** Bestehender Fertigkeitsdialog ist sichtbar; keine neue Oberfläche oder Themenänderung.
- **State corroboration:** Schwierigkeit im Dialog, Anwendungseffekte, Items, Token und Regionen nach dem Ergebnis prüfen.
- **`page.evaluate` use:** begrenzt auf deterministische Schaden- und Fixture-Daten, Ergebnisprüfung und Aufräumen; die Probe wird nicht per Evaluate ausgeführt.
- **Console/page errors:** keine.
- **Evidence:** `e2e-048`, Test „a visible ordinary skill roll interrupts, while damage asks Willenskraft first“ (24.09.2026); gezielter Unit-Test deckt zusätzlich null Wunden ab.
- **Cleanup:** Testtalent, Active Effects, Chat und Zielauswahl wurden im `afterEach` zurückgesetzt.
- **Result / unverified boundary:** bestanden. Der Schadensimpuls ist eine deterministische Fixture-Aktion; die Willenskraft-Probe und ihr Ergebnis sind sichtbar im vorhandenen Fertigkeitsdialog ausgeführt.

## Teardown record

- **Created IDs removed:** ja.
- **Settings, targets, documents, chat, map objects, and effects restored:** ja.
- **Termination/failure cleanup verified:** ja, über den Fixture-Teardown nach jedem E2E-Fall.

## Final assessment

- **Passed cases:** RV-01, RV-02.
- **Failed / blocked / not-run cases:** keine.
- **Unexpected console diagnostics and disposition:** keine.
- **Runtime validation conclusion:** bestanden.
