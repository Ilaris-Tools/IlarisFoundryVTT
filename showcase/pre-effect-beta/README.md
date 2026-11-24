# Pre-Effects Beta – Videoentwurf

Die lokale Vorschau `pre-effect-beta-entwurf.webm` ist 41 Sekunden lang, 1280 × 720 Pixel groß und enthält keinen Ton. Sie wurde nicht veröffentlicht.

| Zeit im Video | Aufnahme und Aussage                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| 00:00–00:04   | Platzierte Übungszone; Titel und Beta-Kennzeichnung                                                           |
| 00:04–00:10   | Auswahl des Ziels Ardo für den Übungszauber                                                                   |
| 00:10–00:16   | Zauberdialog mit ausgewähltem Ziel                                                                            |
| 00:16–00:22   | Der tatsächlich erzeugte Effekt auf dem Ziel                                                                  |
| 00:22–00:30   | Übungszone mit tatsächlicher Widerstandsaufforderung; der Widerstand wurde in dieser Aufnahme nicht gewürfelt |
| 00:30–00:36   | Editor mit Dauer und MU-Modifikator                                                                           |
| 00:36–00:41   | Beta-Hinweis: Manche Regeln bleiben manuell                                                                   |

Die Beispiele sind für die Aufnahme vereinfacht und verwenden in einer isolierten Testwelt vorbereitete Figuren. Der Aufnahmetest legt den Würfelzufall für einen wiederholbaren Erfolg fest. Die Zone ist ein angepasstes Übungsbeispiel; die Einblendung behauptet nicht, dass jede Zone oder jeder Zauber vollständig automatisiert ist. Zur Einordnung siehe den [Beta-Leitfaden](../../docs/pre-effect-beta-guide.md) und die [bebilderten Tutorials](../../docs/pre-effect-authoring-tutorials.md).

## Reproduzieren

Die Rohaufnahmen liegen unter `sources/`. `storyboard.json` enthält die Schnittmarken und Texte. Die Aufnahmefälle `e2e/cases/e2e-showcase-cast/showcase-cast.spec.ts` und `e2e/cases/e2e-showcase-zone/showcase-zone.spec.ts` verwenden eine isolierte Foundry-Welt; vor einer erneuten Aufnahme die URLs und Zugangsdaten entsprechend setzen und die Tests nacheinander ausführen. Sie bereinigen ihre eigenen Dokumente und stellen geänderte Einstellungen beziehungsweise den Pausenzustand wieder her. Die ursprünglichen Clips werden nicht verändert.

Die verwendete Instanz lag in `.tmp/tutorial-foundry-20261123`, mit eigener Datenkopie und Port 30151. Hinweise zur Einrichtung einer getrennten E2E-Welt stehen in [e2e/README.md](../../e2e/README.md). Nachdem eine solche Instanz mit dem Lifecycle-Helfer gestartet wurde, lassen sich die Aufnahmefälle zum Beispiel wie folgt starten:

```powershell
$env:E2E_FOUNDRY_URL = 'http://127.0.0.1:30151'
$env:E2E_FOUNDRY_USER = 'e2e-gm'
$env:E2E_CI_HEADLESS = 'true'
npm run test:e2e -- e2e/cases/e2e-showcase-cast/showcase-cast.spec.ts
npm run test:e2e -- e2e/cases/e2e-showcase-zone/showcase-zone.spec.ts
```

Playwright legt neue Aufnahmen unter `.tmp/showcase-cast/` beziehungsweise `.tmp/showcase-zone/` ab. Wähle die geprüften Dateien aus, kopiere sie nach `sources/` und passe gegebenenfalls die Schnittmarken an.

```powershell
node utils/pre-effect-showcase/render.mjs showcase/pre-effect-beta/storyboard.json showcase/pre-effect-beta/pre-effect-beta-entwurf.webm
```

Der Renderer nutzt Playwright und einen lokalen Chromium-kompatiblen Browser, zeichnet die Clips mit Canvas und MediaRecorder als VP8/WebM auf und ergänzt die Laufzeitmetadaten. Er benötigt keine externe Musik oder zusätzliche Assets. Die Aufnahmen zeigen die vorhandene Foundry- und Ilaris-Oberfläche sowie die Assets der isolierten Testwelt. Vor einer späteren öffentlichen Veröffentlichung sind deren Nutzungsrechte gesondert zu prüfen.
