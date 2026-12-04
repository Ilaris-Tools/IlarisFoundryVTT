## Check-Liste

Hier ist eine Liste von Dingen, die beim Release zu einer neuen minor version auf jeden Fall beachtet werden sollten.
Vieles davon gilt auch schon für kleinere Fixes im main-Branch. Wenn du im PR das passende Template wählst, bekommst du diese Liste zum abhaken direkt im PR:

- Neue Version in system.json (zB `x.1.x` auf `x.2.x`)
- Prüfe den dazugehörigen Meilenstein und ob ggf. noch offene Issues auf die nächste version geschoben werden.
- Updates im Changelog (Blick auf commits seit letztem eintrag und closed issues im Meilenstein)
- Falls nötig werden Spielwelten automatisch migriert?
- Sind die migrations getested und gut dokumentiert? Hinweise/Anleitungen?
- Sind sonstige Anpassungen der Dokumentation nötig?
- Bei einer Pre-Effect-Beta: [Zauber- und Liturgienliste](../pre-effect-beta.md) mit `node utils/generate-pre-effect-beta-coverage.mjs --check` gegen die ausgelieferten Kompendien prüfen und auf Reimport sowie Hausregel-Abgleich hinweisen.
- Ist das Update eine Erwähnung im Forum wert?
- Branch `foundryvtt-v*` vom letzten kompatiblen stand anlegen wenn eine ältere FoundryVTT version nicht mehr supported wird.
-   - In der system.json, die alte Versionsnummer verwenden und die download url anpassen
-   - In der Readme die manifest url anpassen und ggf. ein spoiler nach ganz oben setzen, das dies nicht die neuste version ist.

## Testcases

Für manuelle Testfälle stehen jetzt PR-Templates zur Verfügung:

- **Minor Release**: [PR Template für Minor Releases](../../.github/PULL_REQUEST_TEMPLATE/pr_minor_release.md) - Enthält grundlegende manuelle Tests für kleinere Releases
- **Major Release**: [PR Template für Major Releases](../../.github/PULL_REQUEST_TEMPLATE/pr_major_release.md) - Enthält umfangreiche manuelle Tests für größere Releases

Diese Templates enthalten Checklisten für:

- Charaktererstellung und Import/Export (Sephrasto Integration)
- Charaktersheet-Funktionalität und Bearbeitung
- Kreaturenverwaltung und Kompendium-Tests
- Browser-Kompatibilität
- Kampfsystem (Manöver, Zauber, Energieverwaltung)
- Systemeinstellungen und Konfiguration (bei Major Releases)

Die Templates können direkt bei der PR-Erstellung ausgewählt werden und erlauben das Abhaken der getesteten Bereiche.

### Automatisierte Evidenz und Ergebnisbewertung

Die Einträge der Release-Templates nennen jeweils die zugehörigen E2E-Test-IDs oder begründen, warum eine Prüfung manuell bleibt. Automatisierte Evidenz reduziert den manuellen Umfang, ersetzt aber die dort markierten Sicht-, Browser- und Fachprüfungen nicht.

## Changelog und Major-Release-Kommunikation

Jeder Release-Eintrag benötigt unter dem passenden `## v<Foundry-Major>`-Abschnitt einen `### v<Major>.<Minor>`-Abschnitt. Ein `#### Breaking Changes`-Abschnitt muss immer ausdrücklich `Import erforderlich: Ja` oder `Import erforderlich: Nein` enthalten. `Ja` darf nur verwendet werden, wenn bestehende Charaktere tatsächlich neu importiert werden müssen; reine Hinweise oder automatisch migrierbare Änderungen bleiben bei `Nein`.

Bei einem Major-Release muss der Changelog außerdem mindestens einen `Tutorials:`-Verweis auf eine bereits gepflegte Kurzübersicht enthalten. Die Tutorial-Inhalte werden nicht im Changelog dupliziert. Der Build prüft diese Struktur und erzeugt daraus das statische Breaking-Changes-Template. Vor dem Release muss `npm run generate-breaking-changes` erfolgreich laufen.

Für Erweiterungen des Effekt- und Schadenstypsystems liefert E2E-030 die automatisierte Evidenz für Heilung und E2E-031 die Evidenz für das Bearbeiten und Speichern von Schadenstypen. Diese Fälle ersetzen nicht die im Major-Release-Template genannten manuellen Prüfungen weiterer Heilungsarten, Sonderfälle und übriger Welteinstellungen.

Ein isoliert erfolgreicher E2E-Test ist kein Ersatz für einen erfolgreichen seriellen Gesamtlauf. Schlägt ein Test nur im Gesamtlauf fehl, aber beim isolierten Wiederholen nicht, wird dies als Zuverlässigkeitsproblem der E2E-Suite dokumentiert und nicht als grüner Gesamtlauf gewertet. Der Fehlerbericht soll Test-ID, Reihenfolge beziehungsweise vorausgehende Fälle, die verwendete Baseline-Revision und Playwright-Artefakte enthalten.

## Packs

Die Binaries für die Kompendien müssen in den `/packs/`-Ordnern bei Änderungen neu aus den `_source/*`-Dateien gepackt werden.
Wir benutzen dafür das Tool [foundryvtt-cli](https://github.com/foundryvtt/foundryvtt-cli).
Installiert (und konfiguriert) werden kann es mit den Befehlen:

```bash
npm install -g @foundryvtt/foundryvtt-cli
fvtt configure set dataPath "path/to/data/folder/"
fvtt package workon Ilaris
```

Das `-g` installiert das tool global ohne den Zusatz ist das Tool nur im jeweiligen Projekt verwendbar.
Danach steht der Befehl `fvtt` zur Verfügung (falls nicht: `npx @foundryvtt/foundryvtt-cli`) mit dem unter anderem packs gepackt und entpackt werden können.

### Binaries Packen

Wenn zB die json files von Vorteilen geändert wurden, kann das pack so neu gepackt werden:

```bash
fvtt package pack "vorteile"
```

Um die binaries für Alle verfügbar zu machen, push sie ins Repository
(`-f` da sie sonst von git ignoriert werden):

```bash
git add -f packs/vorteile/**
```

### Jsons Entpackten

Neue json-Dateien kannst du auch aus dem aktuellen Stand der DB generieren:

```bash
fvtt package unpack "vorteile"
```

Beachte, wenn du die DB direkt änderst (in der laufenden Foundry-Instanz), dass die Änderungen auch entpackt und ins repository committed werden, sonst werden sie von der nächsten Person ggf. überschrieben.
