## 1. Vorbereitung und API-Absicherung

- [ ] 1.1 Verify against Foundry API docs (v14): die Seiten zu `ActorSheetV2`, `HandlebarsApplicationMixin` und `ApplicationV2` prüfen und bestätigen, dass die in `design.md` genannten Klassenpfade stimmen
- [ ] 1.2 Verify against Foundry API docs (v14): `render()`-Optionen für das erneute Rendern eines einzelnen Parts (`effekte`) bestätigen, bevor der Filter-Rerender gebaut wird
- [ ] 1.3 Verify against Foundry API docs (v14): bestätigen, dass die AppV2-Action-Handler das Element mit `data-action` erhalten und dass `target.dataset.itemid` verfügbar bleibt, wenn die Aktion von `<a>` auf `<button>` wandert
- [ ] 1.4 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers für das Filtern und Sortieren der Zeilendaten; keine eigene Utility bauen, wenn eine vorhandene passt
- [ ] 1.5 Alle tatsächlich vom System geschriebenen Werte von `flags.ilaris.sourceType` per Suche ermitteln und die vollständige Herkunftszuordnung daraus ableiten (offene Frage aus `design.md`)
- [ ] 1.6 Aktuellen Inhalt von `scripts/actors/_spec/effect-row-utils.spec.js` lesen und festhalten, welche Assertions unverändert bestehen bleiben müssen

## 2. Zeilenaufbereitung (`scripts/actors/sheets/effect-row-utils.js`)

- [ ] 2.1 `isPermanent` als `!effectDurationLabel && !armedChargesLabel` ergänzen, ohne die bestehenden Labels zu verändern
- [ ] 2.2 `sourceLabel` aus `flags.ilaris.sourceType` ableiten (Herkunft in Klartext)
- [ ] 2.3 `disabled` unverändert durchreichen, damit die Zeile den Zustand kennt
- [ ] 2.4 Stabile Sortierung einführen: temporäre Zeilen vor dauerhaften, Reihenfolge innerhalb einer Gruppe bleibt die eingehende `actor.appliedEffects`-Reihenfolge
- [ ] 2.5 Filterung als reine Funktion neben der Zeilenaufbereitung extrahieren (`status`, `origin`, `query`) statt inline im Sheet

## 3. Sheet-Kontext und Aktionen (`scripts/actors/sheets/held.js`)

- [ ] 3.1 Instanzzustand `this.effectsFilter` mit Standard `{ status: 'all', origin: '', query: '' }` ergänzen; Zustand darf nie in ein Dokument geschrieben werden
- [ ] 3.2 In `_preparePartContext` für den Part `effekte` die ungefilterte Liste, die gefilterten Zeilen, die Zählwerte je Dauerart und die Anzahl ausgeblendeter Zeilen aus derselben Quelle berechnen
- [ ] 3.3 `data-action`-Handler für Dauerart-Segmente, Herkunftsauswahl, Suchfeld und Zurücksetzen ergänzen und das Sheet neu rendern
- [ ] 3.4 `context.effects` weiterhin aus `actor.appliedEffects` speisen; keine Änderung am Datenmodell und keine Persistenz

## 4. Template (`scripts/actors/templates/held/tabs/effekte.hbs`)

- [ ] 4.1 Den fortlaufenden Link-Text durch eine Liste mit `<table>`, `<thead>` und einer Zeile je Effekt ersetzen
- [ ] 4.2 Spalten Art (Pille „Temporär“/„Dauerhaft“), Restdauer, Ladungen und Herkunft rendern
- [ ] 4.3 Zeilenaktionen als `<button>` mit `data-action`, `data-itemid`, `data-itemclass="effect"`, `aria-label` und `data-tooltip` ausgeben
- [ ] 4.4 Vorteil-Effekte ohne Löschen-Kontrolle rendern, stattdessen eine nicht interaktive Sperranzeige mit erklärendem Tooltip
- [ ] 4.5 Befreiungsprobe unverändert als `data-action="escapeEffect"` mit Effekt-ID anbieten
- [ ] 4.6 Filterleiste mit Segmenten inklusive Zählwerten, Herkunftsauswahl, Suchfeld, Trefferanzeige, Hinweiszeile zu ausgeblendeten Zeilen, Zurücksetzen und Leerzustand rendern

## 5. Styling (`scripts/actors/styles/actor-sheet.css`)

- [ ] 5.1 Tabellen- und Zeilenstile ergänzen, passend zum hellen Erscheinungsbild des Helden-Sheets (es gibt keine Hell/Dunkel-Umschaltung)
- [ ] 5.2 Stile für Filterleiste, Segmente und Pillen ergänzen
- [ ] 5.3 Farben an den vorhandenen orientieren: ein großer Teil stammt direkt von Foundry und bleibt unverändert; keine neue Farbpalette, keine vorzeitige Token-Schicht, keine neuen undefinierten Custom Properties, keine zusätzlichen harten Farben

## 6. Unit Tests

- [ ] 6.1 `scripts/actors/_spec/effect-row-utils.spec.js` an die neue Zeilenform anpassen, ohne die bestehenden Assertions zu Dauer und Ladungen abzuschwächen
- [ ] 6.2 Fälle für `isPermanent` ergänzen: Owner-Turn-Effekt, nativer Dauer-Effekt, reiner Ladungseffekt, weder Dauer noch Ladungen
- [ ] 6.3 Fälle für `sourceLabel` je zugeordnetem `sourceType` ergänzen
- [ ] 6.4 Sortierfälle ergänzen: temporär vor dauerhaft, stabile Reihenfolge innerhalb einer Gruppe
- [ ] 6.5 Fälle für die extrahierte Filterfunktion ergänzen: je Achse einzeln und kombiniert
- [ ] 6.6 `npm test` ausführen und Fehler beheben, statt Tests abzuschwächen

## 7. E2E Tests

- [ ] 7.1 `e2e/cases/e2e-015-effekte-tab/e2e-015-effekte-tab.spec.ts` an das neue Zeilenmarkup anpassen; die geprüften Verhalten (kein Löschen bei Vorteil-Effekten, keine Dauer bei dauerhaften Effekten) müssen erhalten bleiben
- [ ] 7.2 Neuen Fall `e2e/cases/e2e-055-effects-tab-filter/` anlegen (nächste freie Nummer beim Anlegen prüfen) und die Szenarien der Anforderung „Held Effekte tab filters rows by lifetime kind, origin and name“ abdecken
- [ ] 7.3 `openEffectsTab(page, actorName)` in `e2e/shared/fixtures/foundry.ts` ergänzen und in den berührten Specs verwenden, statt den Tab-Klick zu wiederholen
- [ ] 7.4 Regression: `e2e-045-fesselranken-pre-effect` (Selektor der Befreiungsprobe) sowie `e2e-039-wall-traversal-trigger` und `e2e-043-nachbrennen-effect` (Tab-Klick) ausführen
- [ ] 7.5 Prüfwelt-Baseline sicherstellen: Der Testakteur muss mindestens einen Vorteil-Effekt und einen zeitlich begrenzten Effekt besitzen; fehlende Erwartungen in `e2e/shared/baseline.ts` ergänzen
- [ ] 7.6 Betroffene E2E-Fälle über `node utils/foundry-lifecycle.mjs` (Status, ggf. Restart) deterministisch ausführen

## 8. Abschluss und Abgleich mit dem Mockup

- [ ] 8.1 `npm run lint` ausführen
- [ ] 8.2 Den gerenderten Tab gegen die Abnahmekriterien von `docs/develop/ui-review/mockups/04-actor-effects-tab.html` prüfen: Spalten, Reihenfolge, Gruppierung und deutsche Beschriftungen müssen übereinstimmen; CSS-Klassen und Farbwerte des Mockups sind ausdrücklich nicht maßgeblich
- [ ] 8.3 Abweichungen zwischen Umsetzung und Mockup im Review-Dokument `docs/develop/ui-review/index.md` vermerken, damit der nächste Change darauf aufsetzen kann
