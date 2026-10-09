## 1. Vorbereitung und API-Absicherung

- [x] 1.1 Verify against Foundry API docs (v14): die Seiten zu `ActorSheetV2`, `HandlebarsApplicationMixin` und `ApplicationV2` prüfen und bestätigen, dass die in `design.md` genannten Klassenpfade stimmen
- [x] 1.2 Verify against Foundry API docs (v14): `render()`-Optionen für das erneute Rendern eines einzelnen Parts (`effekte`) bestätigen, bevor der Filter-Rerender gebaut wird
- [x] 1.3 Verify against Foundry API docs (v14): bestätigen, dass die AppV2-Action-Handler das Element mit `data-action` erhalten und dass `target.dataset.itemid` verfügbar bleibt, wenn die Aktion von `<a>` auf `<button>` wandert
- [x] 1.4 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers für das Filtern und Sortieren der Zeilendaten; keine eigene Utility bauen, wenn eine vorhandene passt
- [x] 1.5 Alle tatsächlich vom System geschriebenen Werte von `flags.ilaris.sourceType` per Suche ermitteln und die vollständige Herkunftszuordnung daraus ableiten (offene Frage aus `design.md`)
- [x] 1.6 Aktuellen Inhalt von `scripts/actors/_spec/effect-row-utils.spec.js` lesen und festhalten, welche Assertions unverändert bestehen bleiben müssen

## 2. Zeilenaufbereitung (`scripts/actors/sheets/effect-row-utils.js`)

- [x] 2.1 `isPermanent` als `!effectDurationLabel && !armedChargesLabel` ergänzen, ohne die bestehenden Labels zu verändern
- [x] 2.2 `sourceLabel` aus `flags.ilaris.sourceType` ableiten (Herkunft in Klartext)
- [x] 2.3 `disabled` unverändert durchreichen, damit die Zeile den Zustand kennt
- [x] 2.4 Stabile Sortierung einführen: temporäre Zeilen vor dauerhaften, Reihenfolge innerhalb einer Gruppe bleibt die eingehende `actor.appliedEffects`-Reihenfolge
- [x] 2.5 Filterung als reine Funktion neben der Zeilenaufbereitung extrahieren (`status`, `origin`, `query`) statt inline im Sheet

## 3. Sheet-Kontext und Aktionen (`scripts/actors/sheets/held.js`)

- [x] 3.1 Instanzzustand `this.effectsFilter` mit Standard `{ status: 'all', origin: '', query: '' }` ergänzen; Zustand darf nie in ein Dokument geschrieben werden
- [x] 3.2 In `_preparePartContext` für den Part `effekte` die ungefilterte Liste, die gefilterten Zeilen, die Zählwerte je Dauerart und die Anzahl ausgeblendeter Zeilen aus derselben Quelle berechnen
- [x] 3.3 `data-action`-Handler für Dauerart-Segmente, Herkunftsauswahl, Suchfeld und Zurücksetzen ergänzen und das Sheet neu rendern
- [x] 3.4 `context.effects` weiterhin aus `actor.appliedEffects` speisen; keine Änderung am Datenmodell und keine Persistenz

## 4. Template (`scripts/actors/templates/held/tabs/effekte.hbs`)

- [x] 4.1 Den fortlaufenden Link-Text durch eine Liste mit `<table>`, `<thead>` und einer Zeile je Effekt ersetzen
- [x] 4.2 Spalten Art (Pille „Temporär“/„Dauerhaft“), Restdauer, Ladungen und Herkunft rendern
- [x] 4.3 Zeilenaktionen als `<button>` mit `data-action`, `data-itemid`, `data-itemclass="effect"`, `aria-label` und `data-tooltip` ausgeben
- [x] 4.4 Vorteil-Effekte ohne Löschen-Kontrolle rendern, stattdessen eine nicht interaktive Sperranzeige mit erklärendem Tooltip
- [x] 4.5 Befreiungsprobe unverändert als `data-action="escapeEffect"` mit Effekt-ID anbieten
- [x] 4.6 Filterleiste mit Segmenten inklusive Zählwerten, Herkunftsauswahl, Suchfeld, Trefferanzeige, Hinweiszeile zu ausgeblendeten Zeilen, Zurücksetzen und Leerzustand rendern

## 5. Styling (`scripts/actors/styles/actor-sheet.css`)

- [x] 5.1 Tabellen- und Zeilenstile ergänzen, passend zum hellen Erscheinungsbild des Helden-Sheets (es gibt keine Hell/Dunkel-Umschaltung)
- [x] 5.2 Stile für Filterleiste, Segmente und Pillen ergänzen
- [x] 5.3 Farbgebung ist bewusst ausgeklammert: keine vorhandene Farbe ändern, keine Palette und keine Token-Schicht einführen, sondern nur nutzen, was das Held-Sheet bereits verwendet (Light-/Dark-Farben sind eine eigene Story)

## 6. Unit Tests

- [x] 6.1 `scripts/actors/_spec/effect-row-utils.spec.js` an die neue Zeilenform anpassen, ohne die bestehenden Assertions zu Dauer und Ladungen abzuschwächen
- [x] 6.2 Fälle für `isPermanent` ergänzen: Owner-Turn-Effekt, nativer Dauer-Effekt, reiner Ladungseffekt, weder Dauer noch Ladungen
- [x] 6.3 Fälle für `sourceLabel` je zugeordnetem `sourceType` ergänzen
- [x] 6.4 Sortierfälle ergänzen: temporär vor dauerhaft, stabile Reihenfolge innerhalb einer Gruppe
- [x] 6.5 Fälle für die extrahierte Filterfunktion ergänzen: je Achse einzeln und kombiniert
- [x] 6.6 `npm test` ausführen und Fehler beheben, statt Tests abzuschwächen

## 7. E2E Tests

- [x] 7.1 `e2e/cases/e2e-015-effekte-tab/e2e-015-effekte-tab.spec.ts` an das neue Zeilenmarkup anpassen; die geprüften Verhalten (kein Löschen bei Vorteil-Effekten, keine Dauer bei dauerhaften Effekten) müssen erhalten bleiben
- [x] 7.2 Neuen Fall `e2e/cases/e2e-055-effects-tab-filter/` anlegen (nächste freie Nummer beim Anlegen prüfen) und die Szenarien der Anforderung „Held Effekte tab filters rows by lifetime kind, origin and name“ abdecken
- [x] 7.3 `openEffectsTab(page, actorName)` in `e2e/shared/fixtures/foundry.ts` ergänzen und in den berührten Specs verwenden, statt den Tab-Klick zu wiederholen
- [x] 7.4 Regression: `e2e-045-fesselranken-pre-effect` (Selektor der Befreiungsprobe) sowie `e2e-039-wall-traversal-trigger` und `e2e-043-nachbrennen-effect` (Tab-Klick) ausführen
- [x] 7.5 Prüfwelt-Baseline sicherstellen: Der Testakteur muss mindestens einen Vorteil-Effekt und einen zeitlich begrenzten Effekt besitzen; fehlende Erwartungen in `e2e/shared/baseline.ts` ergänzen
- [x] 7.6 Betroffene E2E-Fälle über `node utils/foundry-lifecycle.mjs` (Status, ggf. Restart) deterministisch ausführen

## 8. Abschluss und Abgleich mit dem Mockup

- [x] 8.1 `npm run lint` ausführen
- [x] 8.2 Den gerenderten Tab gegen die Abnahmekriterien von `docs/develop/ui-review/mockups/04-actor-effects-tab.html` prüfen: Spalten, Reihenfolge, Gruppierung und deutsche Beschriftungen müssen übereinstimmen; CSS-Klassen und Farbwerte des Mockups sind ausdrücklich nicht maßgeblich
- [x] 8.3 Abweichungen zwischen Umsetzung und Mockup im Review-Dokument `docs/develop/ui-review/index.md` vermerken, damit der nächste Change darauf aufsetzen kann

## 9. Korrektur nach Sichtprüfung am 2026-10-09

- [x] 9.1 Überlagerte Namen und Art-Markierungen im echten Held-Sheet dokumentieren; Ursache anhand der Spaltenbreiten prüfen
- [x] 9.2 Tabellenbreiten und Zeilenumbruch so korrigieren, dass alle sechs Spalten in der Standardbreite lesbar bleiben
- [x] 9.3 E2E-055 um eine prüfbare Spalten-Geometrie ergänzen und betroffene E2E-Fälle nach Foundry-Restart ausführen
- [x] 9.4 Vorher/Nachher-Screenshots prüfen und das Ergebnis in `runtime-verification.md` sowie im UI-Review festhalten; Unit-Tests und Lint erneut ausführen
