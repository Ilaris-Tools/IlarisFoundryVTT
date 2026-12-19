# Vorführwelt für die Pre-Effect-Beta

Die Bilder in `assets/` wurden für diese Vorführung generiert: `courtyard.png` als Hintergrund, `caster.png` und `target.png` als Figurenbilder. Sie sind frei gewählte Entwürfe und können später ersetzt werden.

Die isolierte Arbeitswelt liegt unter `.tmp/showcase-story-foundry/Data/worlds/ilaris-showcase-story`; ihre verwendete Systemkopie und eigene Konfiguration liegen im selben Verzeichnisbaum. Sie ist unabhängig von bestehenden Nutzerwelten. Die Einrichtung der Szene und der beiden Figuren ist in `e2e/cases/e2e-showcase-story/showcase-setup.spec.ts` dokumentiert; die echten Zauber stammen aus den Ilaris-Kompendien. Die Schauspieler heißen „Mira – Zauberin“ und „Ardo – Ziel“.

Der aktuelle Schnitt liegt als `pre-effect-beta-vorschau.webm` vor (67 Sekunden, ohne Ton). Die Quellaufnahmen und Schnittzeiten liegen in `sources/` und `storyboard.json`. Der ursprüngliche Videoentwurf liegt unter `showcase/pre-effect-beta/`.

Ab Sekunde 43 zeigt die neue Pandämonium-Aufnahme den Zwei-Schritt-Kreis und die betroffenen Felder gleichzeitig. Beim Verschieben ab Sekunde 51 bleibt der Kreis auch im rechteckigen Auswahlrahmen sichtbar. Anschließend bewegt sich Ardo und die GE-Probe erscheint im Chat. Die kreative Abnahme und die erneute Einrichtung aus einer frischen Welt stehen noch aus.

Die Aufnahmen entstanden in der isolierten Welt über die Playwright-Skripte in `e2e/cases/e2e-showcase-story/`. Für reproduzierbare Aufnahmen wurden Würfelwürfe festgelegt; die gezeigten Proben und Auswirkungen liefen durch die tatsächliche Oberfläche. Das [Storyboard](../../openspec/changes/archive/2026-12-18-create-pre-effect-beta-showcase/storyboard.md), die [Aufgaben](../../openspec/changes/archive/2026-12-18-create-pre-effect-beta-showcase/tasks.md) und der [Beta-Leitfaden](../../docs/pre-effect-beta.md) enthalten weitere Informationen. Vor einer Veröffentlichung sind die Nutzungsrechte aller sichtbaren Foundry- und Ilaris-Bestandteile zu prüfen.
