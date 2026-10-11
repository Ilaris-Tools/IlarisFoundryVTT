# OpenSpec-Zuordnung des UI-Reviews

Die [Abnahmekriterien](acceptance-criteria.md) und die HTML-Mockups beschreiben Reihenfolge,
Gruppierung und deutsche Beschriftungen. Sie geben weder Produktiv-CSS noch neue Farben vor.
Alle unten genannten Changes enthalten Proposal, Design, Delta-Specs und Aufgaben. Ihre
Anforderungen sind mit den Haupt-Specs synchronisiert; die Changes wurden am 11. Oktober
2026 archiviert. Der [Umsetzungsbericht](implementation.md) enthält die Laufzeitnachweise.

| Bereich im Review                      | OpenSpec-Change                                                                                                                       | Referenz und Schwerpunkt                                                                                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A · Pre-Effect-Authoring               | [`redesign-pre-effect-authoring`](../../../openspec/changes/archive/2026-10-11-redesign-pre-effect-authoring/proposal.md)             | [Mockup 01](mockups/01-pre-effect-authoring.html); Karten, Gruppen, Aktionen, technische Felder, Labels. A3/A8–A10 wurden mit den beiden folgenden Changes geteilt. |
| B · Strukturierte Zaubermodifikationen | [`refine-structured-spell-forms`](../../../openspec/changes/archive/2026-10-11-refine-structured-spell-forms/proposal.md)             | [Mockup 02](mockups/02-spell-forms.html); Gruppenauswahl, Kostenlabel, ID und Kartenaktionen.                                                                       |
| C · Zonen-Editor                       | [`refine-zone-profile-editor`](../../../openspec/changes/archive/2026-10-11-refine-zone-profile-editor/proposal.md)                   | [Mockup 03](mockups/03-zone-editor.html); abhängige Felder, Startwert, Hinweise und Beschriftung.                                                                   |
| D · Kampfdialoge                       | [`refine-combat-dialog-layout`](../../../openspec/changes/archive/2026-10-11-refine-combat-dialog-layout/proposal.md)                 | [Mockup 05](mockups/05-combat-dialog.html); Übersetzungen, Gruppen, Manöver, Ergebnisaktionen und MR.                                                               |
| E · Zonenverwaltung                    | [`refine-zone-administration-ui`](../../../openspec/changes/archive/2026-10-11-refine-zone-administration-ui/proposal.md)             | Review E1/E3/E4; hierfür gibt es kein HTML-Mockup.                                                                                                                  |
| F · Effekte-Tab am Held                | [`redesign-actor-effects-tab`](../../../openspec/changes/archive/2026-10-11-redesign-actor-effects-tab/proposal.md)                   | [Mockup 04](mockups/04-actor-effects-tab.html); bereits vorhandener erster Durchstich.                                                                              |
| G · Fertigkeitsdialog                  | [`refine-skill-roll-dialog`](../../../openspec/changes/archive/2026-10-11-refine-skill-roll-dialog/proposal.md)                       | [Mockup 08](mockups/08-skill-dialog.html); Talentwahl, Warnhinweis, Hohe Qualität, W20-Auswahl.                                                                     |
| H · Einstellungen und Schadenstypen    | [`redesign-system-settings-ui`](../../../openspec/changes/archive/2026-10-11-redesign-system-settings-ui/proposal.md)                 | [Mockup 06](mockups/06-settings-damage-types.html); 14 Typen, Nebeneffekte, Tabellenstruktur, Einstellungszeilen und Tab-Labels.                                    |
| I · Active-Effect-Konfiguration        | [`redesign-active-effect-config-tabs`](../../../openspec/changes/archive/2026-10-11-redesign-active-effect-config-tabs/proposal.md)   | [Mockup 07](mockups/07-effect-config-tabs.html); vier Tabs, Core-Dauerfelder, Markup und Footer.                                                                    |
| J · Waffen-Sheets                      | [`refine-weapon-sheet-effect-sections`](../../../openspec/changes/archive/2026-10-11-refine-weapon-sheet-effect-sections/proposal.md) | Review J1/J3/J4; hierfür gibt es kein HTML-Mockup.                                                                                                                  |

## Historische Umsetzungsreihenfolge und Grenzen

1. `redesign-pre-effect-authoring` schuf die gemeinsamen Formular- und Aktionsmuster.
2. `refine-structured-spell-forms` und `refine-zone-profile-editor` nutzten diese Muster. Die übrigen Changes wurden getrennt umgesetzt.
3. Beim Active-Effect-Change wurde der Core-Dauer-Vertrag gegen Foundry v14 geprüft; erreichbar sind die Core-Felder mit einem ausdrücklichen Hinweis auf die Ilaris-Initiativephasen.

Die als **akzeptiert** markierten Farbbefunde A11, E2, G2 und J2 sowie die vorhandenen
Kampfdialog-Akzente waren nicht Teil dieser Changes. Sie führten keine neue Farbpalette ein.
Aus diesem Review ist derzeit keine weitere UI-Aufgabe offen.
