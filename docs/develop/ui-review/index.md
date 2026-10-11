# UI-Review: Branch `feature/effect-extension-2`

Review der Oberflächenänderungen des Branches `feature/effect-extension-2` gegenüber
`develop`. Grundlage sind die tatsächlich gerenderten Foundry-Oberflächen (Screenshots in
[`img/`](img/)) sowie der Quellcode der betroffenen Templates, Stylesheets und Dialoge.

> **Historischer Review-Stand:** Die Befunde und vorgeschlagenen Aufgaben unten beschreiben
> die Ausgangslage vor der Umsetzung. Alle zehn zugehörigen OpenSpec-Changes wurden am 11. Oktober 2026 synchronisiert und archiviert. Der aktuelle Nachweis steht im
> [Umsetzungsbericht](implementation.md), die Zuordnung im
> [Change-Verzeichnis](proposal-map.md) und die neuen Screenshots in
> [`implemented/`](implemented/README.md). Aus dieser Aufgabenliste entsteht kein offener
> UI-Auftrag.

> **Die Mockups sind keine Umsetzungsvorlage.** Die Dateien in
> [`mockups/`](mockups/index.html) zeigen den **Soll-Zustand** der Oberfläche. Sie sind bewusst
> als statisches HTML mit eigenem CSS geschrieben und dürfen **nicht** in das System kopiert
> werden. Die Umsetzung erfolgte als Handlebars-Template plus Foundry-CSS und musste
> Foundry-Konventionen verwenden (`fieldset`, `.form-group`, `.form-fields`, `data-action`,
> `data-tooltip`, `--color-*`-Variablen) verwenden. Die Mockups waren Diskussions- und
> Abnahmegrundlage für die archivierten Changes, nicht deren Ergebnis.
>
> Was genau übernommen werden muss und was frei ist, steht in den
> [**Abnahmekriterien**](acceptance-criteria.md) — je Mockup eine Liste aus
> _Muss übereinstimmen_, _Darf abweichen_ und _Offen_.

## Farben und Themes

Diese Einordnung galt für die ursprüngliche Bewertung und die daraus entstandenen Changes:

- **Farbgebung wurde für diesen Review akzeptiert.** Befunde, deren Behebung eine Farbänderung oder
  die Einführung von Farbvariablen erfordert hätte, wurden nicht in den UI-Changes umgesetzt; sie sind in den
  Fundlisten mit **`akzeptiert`** markiert.
- **Light- und Dark-Mode-Farbgebungen blieben außerhalb dieses Reviews.** Diese Einordnung
  begründet hier keinen neuen Arbeitsauftrag.
- **Ein großer Teil der Farben stammt direkt von Foundry** und wurde vom System nicht angepasst.
  Eine allgemeine Farbüberarbeitung gehörte nicht zum Umfang dieser Changes.
- **Neue Elemente orientieren sich an den vorhandenen Farben** des jeweiligen Fensters. Es wird
  keine neue Farbpalette und keine vorzeitige Token-Schicht eingeführt.
- **Das Held-Sheet rendert hell und kennt keine Umschaltung.** Es gibt derzeit weder einen
  Hell- noch einen Dunkelmodus — nur dieses eine Erscheinungsbild. Neue Stile dort müssen in
  dieses Bild passen; eine Dark-Mode-Variante ist nicht Teil der Aufgabe.
- **Systemeigene harte Farben sind gesetzt, nicht versehentlich.** Die Akzente der Ergebnis-Karten
  im Kampfdialog (`combat-dialogs.css`) und `#b8860b` in `fertigkeit.hbs` werden nicht
  „aufgeräumt". Bei `#b8860b` geht es allein um die Stimmigkeit mit den vorhandenen Farben des
  Fensters, nicht um Tokens.

## Umfang und Methodik

| Punkt                | Wert                                                                      |
| -------------------- | ------------------------------------------------------------------------- |
| Branch               | `feature/effect-extension-2`                                              |
| Vergleichsbasis      | `develop` (`develop...HEAD`, 985 Dateien, +78.145 / −2.055 Zeilen)        |
| UI-relevante Dateien | 24 `.hbs`-Templates, 5 Stylesheets, ~15 JS-Dateien mit UI-Anteil          |
| Aufnahmeumgebung     | Foundry V14 Build 363, Welt `ilaris-e2e-world-v14363-r1`, Nutzer `e2e-gm` |
| Aufnahme             | [`capture-ui-shots.mjs`](capture-ui-shots.mjs), 24 Screenshots            |

Nicht jeder der 985 geänderten Dateien ist UI-relevant; der allergrößte Teil sind
OpenSpec-Artefakte, Kompendium-Quelldaten und Tests. Geprüft wurden die in der Tabelle
unten gelisteten Oberflächenbereiche.

## Screenshot-Katalog

| #   | Bild                                                                                     | Bereich                        |
| --- | ---------------------------------------------------------------------------------------- | ------------------------------ |
| 01  | [`img/01-pre-effect-editor.png`](img/01-pre-effect-editor.png)                           | Pre-Effect-Sheet (Zauber)      |
| 02  | [`img/02-pre-effect-automation-expanded.png`](img/02-pre-effect-automation-expanded.png) | Automatisierung aufgeklappt    |
| 03  | [`img/03-pre-effect-card-detail.png`](img/03-pre-effect-card-detail.png)                 | Pre-Effekt-Karte im Detail     |
| 04  | [`img/04-pre-effect-add-features.png`](img/04-pre-effect-add-features.png)               | „Automatisierung hinzufügen“   |
| 05  | [`img/05-zone-editor.png`](img/05-zone-editor.png)                                       | Zonen-Karte zugeklappt         |
| 06  | [`img/06-zone-editor-expanded.png`](img/06-zone-editor-expanded.png)                     | Zonen-Editor + Wirkungen       |
| 07  | [`img/07-spell-forms.png`](img/07-spell-forms.png)                                       | Strukturierte Modifikationen   |
| 08  | [`img/08-spell-forms-expanded.png`](img/08-spell-forms-expanded.png)                     | Formularblöcke im Detail       |
| 09  | [`img/09-dialog-supernatural.png`](img/09-dialog-supernatural.png)                       | Zauberdialog                   |
| 10  | [`img/10-dialog-melee.png`](img/10-dialog-melee.png)                                     | Nahkampfdialog                 |
| 11  | [`img/11-dialog-ranged.png`](img/11-dialog-ranged.png)                                   | Fernkampfdialog                |
| 12  | [`img/12-zone-administration.png`](img/12-zone-administration.png)                       | Zonenverwaltung (Leerzustand)  |
| 13  | [`img/13-actor-effekte-tab.png`](img/13-actor-effekte-tab.png)                           | Effekte-Tab am Held            |
| 14  | [`img/14-skill-dialog-simple.png`](img/14-skill-dialog-simple.png)                       | Fertigkeitsdialog              |
| 15  | [`img/15-skill-dialog-talent-warning.png`](img/15-skill-dialog-talent-warning.png)       | Fertigkeitsdialog mit Talenten |
| 16  | [`img/16-settings-compendien.png`](img/16-settings-compendien.png)                       | Einstellungen Kompendien       |
| 17  | [`img/17-settings-automation.png`](img/17-settings-automation.png)                       | Einstellungen Automatisierung  |
| 18  | [`img/18-settings-general.png`](img/18-settings-general.png)                             | Einstellungen Sonstige         |
| 19  | [`img/19-settings-damage-types.png`](img/19-settings-damage-types.png)                   | Schadenstypen-Liste            |
| 20  | [`img/20-settings-damage-type-dialog.png`](img/20-settings-damage-type-dialog.png)       | Schadenstyp bearbeiten         |
| 21  | [`img/21-weapon-sheet.png`](img/21-weapon-sheet.png)                                     | Waffen-Sheet                   |
| 22  | [`img/22-effect-config-details.png`](img/22-effect-config-details.png)                   | Effekt-Konfiguration Details   |
| 23  | [`img/23-effect-config-duration.png`](img/23-effect-config-duration.png)                 | Ilaris Dauer                   |
| 24  | [`img/24-effect-config-modifiers.png`](img/24-effect-config-modifiers.png)               | Ilaris-Modifikatoren           |

## Bewertung je Bereich

Schweregrade:

- **P0** – sichtbarer Defekt oder klare Regel-/Verständnisverletzung, sollte vor einem Release
  behoben werden.
- **P1** – deutliche Usability-Schwäche, hoher Nutzen bei überschaubarem Aufwand.
- **P2** – Politur, Konsistenz, Wartbarkeit.
- **akzeptiert** – erkannt, aber **bewusst nicht in diesen Changes**. Betrifft ausschließlich
  Farbgebung. Eine allgemeine Light-/Dark-Mode-Überarbeitung gehörte nicht zum Umfang
  des Reviews (siehe [Farben und Themes](#farben-und-themes)).

### A · Pre-Effect-Authoring (Item-Sheets)

**Was gut ist**

- Fortschreitende Offenlegung: nicht konfigurierte Automatisierungsblöcke werden gar nicht
  erst gerendert und über ein „+ Automatisierung hinzufügen“-Menü bewusst ergänzt
  (abgesichert durch `e2e-027` und `e2e-044`).
- Jede Karte trägt eine aus den Daten abgeleitete deutsche Zusammenfassung
  (`scripts/items/sheets/summaries.js`), z. B. `Wand/Rechteck · 4 Schritt · 1 breit`.
- Zonenprofil liegt als eigener Datenpfad (`system.zone`) neben den Pre-Effects.

**Probleme**

| #   | Schwere    | Beobachtung                                                                                                               | Beleg                                                                        |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| A1  | P0         | Eingabefelder spannen über die volle Fensterbreite; Labels kleben links am Rand. Kein Foundry-`form-group`-Raster.        | 01, 02, 03 · `scripts/items/styles/pre-effects.css` (`.form-group`-Override) |
| A2  | P0         | Rohschlüssel im sichtbaren Text: die Wirkungskarte zeigt `4W6 - TRUE_DAMAGE - Mächtig +2W6`.                              | 06 · `partials/effect-wirkung.hbs`                                           |
| A3  | P0         | Unbeschriftetes Zahlenfeld: `profile.cost.value` steht ohne Label neben „Kostenmodus“.                                    | 08 · `pre-effects.hbs`                                                       |
| A4  | P1         | Alle Icon-Aktionen (`✕`, `✎`, `↑`, `↓`) sind nackte Zeichen ohne `data-tooltip` und ohne Beschriftung.                    | 02, 03, 04, 08                                                               |
| A5  | P1         | Lösch-Button liegt **in** einem `<summary>` – ein Klickziel im Klickziel (Zuklappen vs. Löschen).                         | 02 · `partials/pre-effect-card.hbs`, `partials/effect-wirkung.hbs`           |
| A6  | P1         | Uneinheitliche Begriffe: „Dauer (Runden)“ hier, „Initiativephasen“ im Effekt-Tab.                                         | 02, 23                                                                       |
| A7  | P1         | Zwei verschiedene Label-Layouts auf demselben Sheet: linksbündig bei Pre-Effects, darüber bei strukturierten Formen.      | 02 vs. 08                                                                    |
| A8  | P1         | Fehlende Umlaute: `Laenge`, `ausloesen`, `Zonenueberschreibung loeschen`, `Leer laesst das Basisprofil unveraendert`.     | 06, 08 · `partials/zone-editor.hbs`, `pre-effects.hbs`                       |
| A9  | P1         | `Gruppe` einer Modifikation ist ein Freitextfeld mit `datalist` – der exakte Schlüssel muss getippt werden.               | 08 · `pre-effects.hbs`                                                       |
| A10 | P1         | Technische `ID`-Felder stehen als normale Hauptfelder neben Inhalten für Spieler.                                         | 08                                                                           |
| A11 | akzeptiert | `--ilaris-border-color`, `--ilaris-heading-color`, `--ilaris-border-light` werden verwendet, aber **nirgends definiert**. | `pre-effects.css` – einzige Vorkommen sind `var(..., fallback)`              |
| A12 | P2         | Drei konkurrierende Button-Stile: Vollbreite-Balken, kleine Rahmen-Buttons, Textlinks.                                    | 02, 04                                                                       |
| A13 | P2         | `.ilaris-info` (Info-Symbol) hat keine CSS-Definition.                                                                    | 06 · `partials/zone-editor.hbs`                                              |
| A14 | P2         | `data-tooltip` enthält rohes HTML mit `<div style=…>` und einfachen Anführungszeichen.                                    | 06                                                                           |
| A15 | P2         | „Sofort (kein Effekt, direkter Schaden)“ widerspricht sich sprachlich.                                                    | 02, 03                                                                       |
| A16 | P2         | `Manöver-Operation` ist ein `<select>` mit genau einer Option.                                                            | 03                                                                           |
| A17 | P2         | Zwei Ebenen nutzen dieselbe Klasse `.delete-ilaris-modifier`; der Handler muss per DOM-Scan unterscheiden.                | `pre-effects.hbs`                                                            |

**Mockup:** [mockups/01-pre-effect-authoring.html](mockups/01-pre-effect-authoring.html)

### B · Strukturierte Zaubermodifikationen

Bündelt Regelvarianten eines Zaubers in Gruppen und Formen. Das Konzept ist sinnvoll, die
Formularausführung ist die schwächste Stelle des Branches.

| #   | Schwere | Beobachtung                                                                       | Beleg |
| --- | ------- | --------------------------------------------------------------------------------- | ----- |
| B1  | P0      | `profile.cost.value` ohne Label (siehe A3).                                       | 08    |
| B2  | P1      | Gruppenkarte wird als „Gruppe 0“ beschriftet, nicht mit der Bezeichnung.          | 08    |
| B3  | P1      | `Gruppe` als Freitext + `datalist` statt Auswahl aus bestehenden Gruppen.         | 08    |
| B4  | P1      | `ID` und `Name`/`Bezeichnung` stehen gleichberechtigt nebeneinander.              | 08    |
| B5  | P2      | `↑`/`↓`/„Form löschen“ als nackte Zeichen am Ende einer sehr langen Karte.        | 08    |
| B6  | P2      | Reihenfolge der Aktionen liegt optisch weit unter den Feldern, die sie betreffen. | 08    |

**Mockup:** [mockups/02-spell-forms.html](mockups/02-spell-forms.html)

### C · Zonen-Editor

| #   | Schwere | Beobachtung                                                                                                  | Beleg                           |
| --- | ------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| C1  | P1      | „Laenge/Radius“ und dreimal „ausloesen“ ohne Umlaute.                                                        | 06 · `partials/zone-editor.hbs` |
| C2  | P1      | „Szenenrunden“ und „Hauptattribut“ sind immer sichtbar, obwohl nur eines zur gewählten `Dauerquelle` gehört. | 06                              |
| C3  | P1      | Bei `Lebenszyklus = Sofortig` bleiben alle Dauer-Felder stehen.                                              | 06                              |
| C4  | P1      | „Schwierigkeit“ im Bewegungswiderstand ist leer – kein Startwert, obwohl das Beispiel 14 nennt.              | 06                              |
| C5  | P2      | „Attribut“ bietet zwei leere Optionen („Basis übernehmen“ **und** „-- wählen --“).                           | 06                              |
| C6  | P2      | Mehrere Label/Input-Paare in einer Zeile – die Zeilenbreite springt mit der Form (Kegelwinkel/Wandbreite).   | 06                              |
| C7  | P2      | Erklärtext nur im rohen HTML-Tooltip, nicht sichtbar.                                                        | 06                              |

**Mockup:** [mockups/03-zone-editor.html](mockups/03-zone-editor.html)

### D · Kampfdialoge

**Was gut ist**

- Konsequentes Zwei-Spalten-Layout: links Eingaben, rechts die berechneten Würfelaktionen.
- Die Ergebnis-Karten (Angriff/Verteidigung/Schaden bzw. Zauber/Energiekosten) sind klar
  beschriftet; Energiemangel wird rot ausgewiesen.
- **Bewusst beibehalten:** die farbige Fassung dieser Ergebnis-Karten. Zur Einordnung: der
  überwiegende Teil der Farben in diesen Fenstern stammt **direkt von Foundry** und wurde vom
  System nicht angepasst — systemeigene Zutat sind hier im Wesentlichen die Akzente. Akzente:
  Zauber/Talent `#8a2be2`, Energie `#4169e1`, Angriff `#8b0000`, Verteidigung `#006400`, Schaden
  `#cc4400` (Quelle: `scripts/combat/styles/combat-dialogs.css`,
  `scripts/items/styles/manoever.css`). Kartenhintergrund, Rahmenstärke und Radius folgen dem
  Foundry-Look. Die damals geplanten Changes sollten hier weder neutralisieren noch Farben
  „aufräumen"; das gehörte nicht zu ihrem Umfang.

| #   | Schwere | Beobachtung                                                                                                                                                                                | Beleg                                   |
| --- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| D1  | P1      | Der Würfelmodus heißt „Public as User“ – englischer Foundry-String in deutschem Dialog.                                                                                                    | 09, 10, 11, 14, 15                      |
| D2  | P1      | Erklärtexte (Blutmagie, Basisenergiekosten) sind ungestylte Absätze und konkurrieren mit Feldern.                                                                                          | 09                                      |
| D3  | P1      | „Bannung beschworener Wesenheit“ steht ohne Gruppe und ohne Hinweis zwischen anderen Feldern.                                                                                              | 10, 11                                  |
| D4  | P1      | Im Fernkampfdialog wird die Zeile „Manöver:“ der Ergebniskarte für die Größenklasse wiederverwendet.                                                                                       | 11                                      |
| D5  | P2      | „Manöver: AUSKLAPPEN“ vermischt Überschrift und Umschalter.                                                                                                                                | 09, 10, 11                              |
| D6  | P2      | Magieresistenz liegt innerhalb des Zielauswahl-Containers und verschwindet mit ihr, obwohl sie unabhängig ist.                                                                             | `uebernatuerlich.hbs`                   |
| D7  | P2      | In den Zusammenfassungen sind klickbare `div` mit `data-action` statt `<button>` verbaut.                                                                                                  | `dialogs/summaries.hbs`                 |
| D8  | P2      | Die **Zauber**-Ergebniskarte wird über die Klasse `talent-summary` gestylt (daher Violett `#8a2be2`) – der Klassenname passt nicht zum Inhalt und macht spätere Änderungen fehleranfällig. | `combat/dialogs/uebernatuerlich.js:288` |

**Mockup:** [mockups/05-combat-dialog.html](mockups/05-combat-dialog.html)

### E · Zonenverwaltung (neu)

Positiv: Das Fenster nutzt Foundry-Farbvariablen (`--color-level-warning`,
`--color-border-light-primary`), `data-action`-Verdrahtung und liefert einen sauberen
Leerzustand. Es ist damit das Foundry-konformste neue Fenster im Branch.

| #   | Schwere    | Beobachtung                                                                               | Beleg                                        |
| --- | ---------- | ----------------------------------------------------------------------------------------- | -------------------------------------------- |
| E1  | P2         | Titel doppelt: Fenstertitel _und_ Überschrift „Ilaris-Zonen verwalten“.                   | 12                                           |
| E2  | akzeptiert | Aktionen haben gleiches visuelles Gewicht; destruktiv ist nur über einen Rahmen markiert. | 12 · `zone-administration.css`               |
| E3  | P2         | Pluralisierung „N Mitglied(er)“ in `effectSummary`.                                       | `combat/zones/zone-administration-dialog.js` |
| E4  | P2         | Warnungen zu fehlerhaften Zonen sind Absätze statt einer Liste.                           | `zone-administration.hbs`                    |

### F · Effekte-Tab am Actor

| #   | Schwere | Beobachtung                                                                                                                                                   | Beleg                                     |
| --- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| F1  | P0      | Effekte werden als fortlaufender Fließtext in einer Zeile ausgegeben; getrennt wird mit einem Rohr-Zeichen (`\|`), umgeben von geschützten Leerzeichen.       | 13 · `held/tabs/effekte.hbs`              |
| F2  | P1      | Dauer, Ladungen und Quellen sind mit `\|` in den Linktext geklebt und werden bei langen Texten unlesbar.                                                      | 13 · `actor/sheets/effect-row-utils.js`   |
| F3  | P1      | Bei Vorteil-Effekten fehlt der Löschen-Link kommentarlos – ein fehlendes Element wirkt wie ein Fehler.                                                        | 13 · `effekte.hbs`                        |
| F4  | P2      | „Befreiungsprobe“ steht ungruppiert hinter dem Löschen-Link.                                                                                                  | 13                                        |
| F5  | P2      | Große leere Fläche unter der Liste; kein Leerzustandstext.                                                                                                    | 13                                        |
| F6  | P1      | Keine Trennung von dauerhaften und temporären Effekten – beides steht in derselben Zeile, obwohl Spieler im Spiel vor allem ihre temporären Effekte brauchen. | 13 · `effect-row-utils.js`, `effekte.hbs` |

**Mockup:** [mockups/04-actor-effects-tab.html](mockups/04-actor-effects-tab.html)

> **Definition für die Umsetzung.** „Dauerhaft“ = Effekt ohne Restdauer und ohne Ladungen,
> er tickt also nicht herunter. Typischer Fall sind Effekte aus einem Vorteil, es gibt aber auch
> passive Zauber (Beispiel: `Opferdolch (passiv)`). „Temporär“ = Effekt mit Restdauer oder
> Ladungen. Das ist in `effect-row-utils.js` ein Einzeiler, weil `prepareEffectRows()` beide
> Größen bereits berechnet: `isPermanent = !effectDurationLabel && !armedChargesLabel`. Als
> zusätzliches Herkunftssignal dient `flags.ilaris.sourceType === 'vorteil'` bzw.
> `effect.parent?.type === 'vorteil'`. `effect.disabled` existiert zwar, ist auf einem Actor
> aber kein regulärer Spielzustand – ein Filter dafür ist nicht vorgesehen.

### G · Fertigkeitsdialog

| #   | Schwere    | Beobachtung                                                                                                                                  | Beleg                 |
| --- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| G1  | P1         | Dauerhafter Warnhinweis „Kein Talent ausgewählt“, obwohl eine gültige Option gewählt ist.                                                    | 15                    |
| G2  | akzeptiert | Warnfarbe als Inline-Style (`style="color: #b8860b"`) in einer Farbe, die neben den übrigen Hinweisfarben des Fensters aus dem Rahmen fällt. | 15 · `fertigkeit.hbs` |
| G3  | P1         | Talentoptionen heißen „ohne Talent“ (−2) und „mit Talent“ (−1) und verdecken damit die Regelbedeutung.                                       | 15                    |
| G4  | P1         | „Hohe Qualität“ hat kein `name`-Attribut und ist damit für die normale Formularübermittlung unsichtbar.                                      | `fertigkeit.hbs`      |
| G5  | P2         | „Anzahl W20“ mischt Bedienelemente: `1W20` als Kästchen, `3W20` als Radioknopf.                                                              | 14, 15                |

**Mockup:** [mockups/08-skill-dialog.html](mockups/08-skill-dialog.html)

### H · Einstellungen

| #   | Schwere | Beobachtung                                                                                                                                                                                                                                                             | Beleg                                                             |
| --- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| H1  | P1      | Schadenstypen-Liste ohne Spaltenköpfe – Spalte 2 ist nur als Schlüssel erkennbar, wenn man es weiß.                                                                                                                                                                     | 19                                                                |
| H2  | P1      | Rohschlüssel (`PROFAN`, `TRUE_DAMAGE`, `HEALING_WOUND`) stehen gleichwertig neben den Anzeigenamen.                                                                                                                                                                     | 19                                                                |
| H3  | P1      | Lange Verhaltensangaben brechen um und verschieben die Spalten (Zeile „SP-Schaden“). Betroffen sind 7 der 14 Standardtypen, weil sechs Elementartypen zusätzlich einen Nebeneffekt tragen.                                                                              | 19 · `settings.css`                                               |
| H4  | P1      | Steuerelemente sitzen am äußersten rechten Rand, weit entfernt von ihrer Beschriftung.                                                                                                                                                                                  | 16, 17, 18                                                        |
| H5  | P2      | Tab-Beschriftung doppelt gepflegt: Template sagt „Sonstige“, `TABS` sagt „Allgemein“.                                                                                                                                                                                   | `ilaris-settings_navigation.hbs`                                  |
| H6  | P2      | Icon-Buttons nutzen `title` statt `data-tooltip`.                                                                                                                                                                                                                       | 19 · `ilaris-settings_general.hbs`                                |
| H7  | P2      | LLM-Zeilen setzen die Breite per Inline-Style (`style="width: 60%"`).                                                                                                                                                                                                   | `ilaris-settings_general.hbs`                                     |
| H8  | P2      | Der Tab „Automatisierung“ enthält genau zwei Einstellungen – schlechtes Verhältnis von Tab zu Inhalt.                                                                                                                                                                   | 17                                                                |
| H9  | P1      | Der **elementare Nebeneffekt fehlt in der Liste vollständig**: `damage-type-behavior` rendert nur Heilung/Schaden, Wunden/Erschöpfung und optional Rüstung ignorieren. Für Feuer, Eis, Erz, Humus, Luft und Wasser ist damit der Unterschied zu Profan nicht erkennbar. | `ilaris-settings_general.hbs`, `scripts/settings/damage-types.js` |

**Mockups:** [mockups/06-settings-damage-types.html](mockups/06-settings-damage-types.html)

> **Datengrundlage der Liste.** `DEFAULT_DAMAGE_TYPE_DEFINITIONS` in
> `scripts/settings/damage-types.js` legt **14** Standardtypen an: `PROFAN`, `STUMPF`, `MAGISCH`,
> `GEWEIHT`, `DAEMONISCH`, `FEUER`, `EIS`, `ERZ`, `HUMUS`, `LUFT`, `WASSER`, `HEALING_WOUND`,
> `HEALING_EXHAUSTION`, `TRUE_DAMAGE`. Die sechs Elementartypen tragen einen
> `elementalSideEffect` samt Prüfattribut; die Anzeigenamen stehen in `ELEMENTAL_SIDE_EFFECTS`
> (`scripts/effects/elemental-side-effects.js`). Das Mockup listet alle 14 Einträge.

### I · Active-Effect-Konfiguration

| #   | Schwere | Beobachtung                                                                                                                                                                                                               | Beleg                          |
| --- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| I1  | P0      | `Änderungen speichern` liegt im scrollenden Tab-Bereich und rutscht bei kurzen Tabs an den **Anfang** des Inhalts.                                                                                                        | 24 · `ilaris-effect-config.js` |
| I2  | P0      | `<legend>` steht außerhalb eines `<fieldset>` – ungültiges HTML.                                                                                                                                                          | 23, 24 · `ilaris-*-tab.hbs`    |
| I3  | P1      | Abschnittsüberschrift wiederholt das Tab-Label („Ilaris-Modifikatoren“ zweimal).                                                                                                                                          | 23, 24                         |
| I4  | P1      | Die Kern-Beschriftungen folgen der Client-Sprache (im Screenshot „Changes“), die Ilaris-Tabs sind dagegen fest deutsch im Code hinterlegt.                                                                                | 22, 23, 24                     |
| I5  | P2      | Im Modifikatoren-Tab bleibt viel Leerraum; kein Karten-Layout für Modifikatoren.                                                                                                                                          | 24                             |
| I6  | P2      | Reihenfolge der Tabs trennt „Ilaris Dauer“ von „Ilaris-Modifikatoren“ („Changes“ liegt dazwischen).                                                                                                                       | 22, 23, 24                     |
| I7  | P2      | Tab-Beschriftungen uneinheitlich: „Ilaris Dauer“ mit Leerzeichen gegen „Ilaris-Modifikatoren“ mit Bindestrich.                                                                                                            | `ilaris-effect-config.js`      |
| I8  | P2      | Der Foundry-Duration-Tab wird nicht ersetzt, sondern über einen zweiten `TABS`-Eintrag mit **derselben `id: 'duration'`** nur umbenannt – funktioniert allein dadurch, dass Tabs intern nach `id` zusammengefasst werden. | `ilaris-effect-config.js`      |

**Mockup:** [mockups/07-effect-config-tabs.html](mockups/07-effect-config-tabs.html)

> **Korrektur zu den Screenshots.** Die Maske hat **vier** Tabs: _Details_, _Ilaris Dauer_,
> _Changes_, _Ilaris-Modifikatoren_. Ein eigener Foundry-Dauer-Tab existiert nicht – `PARTS.duration`
> wird durch das Ilaris-Template ersetzt und der Tab nur umbenannt. Das Mockup zeigt die
> vorgeschlagene Fassung mit vier Tabs (_Details · Dauer · Modifikatoren · Änderungen_).

#### Geklärt: Core-Dauer-Tab ersetzen statt verdoppeln

Bevor die Tab-Beschriftungen angefasst werden, muss geklärt werden, ob der Foundry-Duration-Tab
**ersetzt** werden kann. Belegt ist bisher nur der Ist-Zustand am Quellcode:

| Frage                                                                                                                                                                 | Warum sie offen ist                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Wo nachsehen                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lässt sich der Core-Tab per `TABS` **ersetzen** – also ein Eintrag mit derselben `id`, aber neuem `label` – statt einen zweiten Eintrag mit gleicher `id` anzuhängen? | Der Ist-Zustand hängt einen Duplikat-Eintrag an und verlässt sich darauf, dass Tabs intern nach `id` zusammengefasst werden. Das ist undokumentiertes Verhalten auf Basis der Core-Struktur.                                                                                                                                                                                                                                                                                   | Foundry-v14-API: `foundry.applications.api.ApplicationV2` (`TABS`, `_prepareTabs`) und `HandlebarsApplicationMixin`                                                                 |
| Darf `ActiveEffectConfig.PARTS.duration` gefahrlos durch ein eigenes Template ersetzt werden?                                                                         | Das Ilaris-Template rendert ausschließlich `system.ilarisTiming.*`. Die Core-Eingaben `duration.value`, `duration.units`, `duration.expiry` und `duration.startTime` fehlen dadurch im Formular, und `#onSubmitForm` schreibt nur die tatsächlich abgeschickten Formulardaten (`foundry.utils.expandObject` → `document.update(updateData)`, Zeile 313). Ergebnis: Die Foundry-Dauer ist über die Oberfläche **nicht mehr editierbar** und bleibt auf ihrem alten Wert stehen. | `scripts/effects/templates/ilaris-duration-tab.hbs`, `scripts/effects/ilaris-effect-config.js:249-313`, Foundry-v14-API: `foundry.applications.sheets.ActiveEffectConfig` (`PARTS`) |
| Bleibt die Tab-Reihenfolge stabil, wenn der Core-Eintrag ersetzt statt angehängt wird?                                                                                | Die Reihenfolge folgt der Reihenfolge der Einträge in `TABS.sheet.tabs`.                                                                                                                                                                                                                                                                                                                                                                                                       | wie oben                                                                                                                                                                            |

**Ergebnis der Prüfung.** Die Foundry-v14-API-Doku war nicht erreichbar, deshalb wurde gegen die
**echte Client-Quelle der laufenden Instanz** (Build 363) geprüft:

- **Der Tab-Eintrag darf ersetzt werden.** `TABS.sheet.tabs` ist ein Array, das
  `ApplicationV2._prepareTabs(group)` in ein **`id`-gekeytes Record** reduziert
  (`prepared[id] = tab`). Ein Eintrag mit derselben `id` überschreibt damit den Core-Eintrag und
  behält dessen Position. Das heutige Duplikat ist unnötig; die Beschriftung lässt sich in einem
  gemappten Array direkt setzen. I8 ist damit reine Aufräumarbeit, kein Risiko.
- **Der Ersatz von `PARTS.duration` nimmt die Core-Eingaben aus dem Formular.** Das Ilaris-Template
  rendert nur `system.ilarisTiming.*`; der Submit-Handler schreibt ausschließlich die
  abgeschickten Formulardaten. Der _Context_ bleibt erhalten, weil `super._preparePartContext`
  weiterhin läuft — es fehlt nur die Eingabemaske.
- **Die Core-Dauer wird weiterhin gelesen.** `effect-row-utils.js` nutzt für Nicht-`ownerTurns`-
  Effekte `effect.duration.remaining`; `elemental-side-effects.js` und `summoned-items.js` legen
  Effekte mit `duration: { turns: … }` an. Ohne Maske ist dieser Wert nur noch programmatisch
  setzbar.

**Entscheidung: Variante (b).** Die Core-Felder werden in den Dauer-Tab geholt, aber deutlich als
_ohne Wirkung auf die Ilaris-Mechanik_ gekennzeichnet. Der Nutzer muss erkennen können, dass die
Foundry-Dauer hier nichts steuert: Ilaris rechnet ausschließlich mit den Initiativephasen. Ohne
diesen ausdrücklichen Hinweis wären die Felder genau die Art irreführender Oberfläche, die dieses
Review an anderer Stelle bemängelt.

**Weitere Korrekturen aus derselben Prüfung:**

- **I1 ist kleiner als gemeldet.** Der Footer ist in Foundry bereits ein eigener Part
  (`footer: templates/generic/form-footer.hbs`). Es ist kein Strukturproblem, sondern eine
  Layout-/Optionsfrage (das `duration`-Part hat kein `scrollable`-Flag, `details` und `changes`
  haben eins).
- **I4 präzisiert.** Die Core-Tab-Labels entstehen aus `labelPrefix: "EFFECT.TABS"` plus
  `game.i18n`. Foundry hat die Übersetzungsschicht also bereits; nur Ilaris setzt ein literales
  deutsches `label`. Der Weg über `game.i18n` ist damit offen, ohne eine neue i18n-Architektur zu
  erfinden.
- **Neu gefunden.** `IlarisActiveEffectConfig._preparePartContext` setzt `context.tab` manuell und
  ruft danach `super`, das dieselbe Zuweisung erneut ausführt — doppelte Zuweisung, gehört mit
  ins Aufräumen.

### J · Waffen-Sheets

| #   | Schwere    | Beobachtung                                                                                                              | Beleg                                                        |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| J1  | P1         | Der Abschnitt „Aktive Verzauberungen“ kann doppelt erscheinen (Legacy-Block und neues Partial mit gleicher Überschrift). | `nahkampfwaffe.hbs`, `partials/item-effect-applications.hbs` |
| J2  | akzeptiert | Schadenfeld hebt sich durch grünen Rahmen und Häkchen von allen anderen Feldern ab – wirkt wie ein Fehlerzustand.        | 21                                                           |
| J3  | P2         | Leerer Eigenschaften-Bereich: nur „+ Eigenschaft hinzufügen“, kein Leerzustandstext.                                     | 21                                                           |
| J4  | P2         | „Eigenschaften migrieren (alte → neue Format)“ ist ein Entwicklerwerkzeug in der Spieleroberfläche ohne Warnhinweis.     | 21                                                           |

## Bereichsübergreifende Beobachtungen

1. **Keine zentrale Labelquelle.** Deutsche Texte liegen verteilt in `CONFIG.ILARIS`
   (`scripts/core/config.js`), in Konstantenmodulen
   (`scripts/effects/utils/ilaris-modifier-constants.js`), in JS-Zusammenfassungen
   (`summaries.js`, `waffe.js`, `effect-row-utils.js`) und direkt in Templates. Dasselbe Konzept
   trägt dadurch mehrere Schreibweisen („Runden“ / „Initiativephasen“).
2. **Gemischtes Aktionssystem.** Neue AppV2-Bereiche nutzen `data-action` und `static actions`,
   der komplette Pre-Effect-Editor arbeitet mit Klassendelegation und manuellen
   `addEventListener`. Das ist der Hauptgrund für die fragile DOM-Suche in
   `pre-effect-item.js`.
3. **Farben kommen überwiegend von Foundry selbst.** Der größte Teil der in den Screenshots
   sichtbaren Farben stammt aus Foundry und wurde vom System nicht angepasst. Systemeigene
   harte Farben gab es dort,
   wo bewusst Akzente gesetzt wurden (`combat-dialogs.css`: `#8b0000`, `#006400`, `#cc4400`;
   `fertigkeit.hbs`: `#b8860b`), dazu die nirgends definierten `--ilaris-*`-Variablen.
   Handlungsempfehlung ist deshalb **kein** Token-Umbau, sondern: bestehenden Farbgebrauch
   beibehalten und neue Elemente an den vorhandenen Farben des jeweiligen Fensters orientieren.
4. **Barrierefreiheit.** Icon-only-Schaltflächen ohne Beschriftung, klickbare `div`s statt
   `<button>`, `title` statt `data-tooltip`, fehlende `name`-Attribute.

## Historischer Umsetzungsplan

Die Mockups waren die Abnahmegrundlage. Die Umsetzung erfolgte je Paket als
OpenSpec-Change (`AGENTS.md`); alle zehn Changes sind inzwischen synchronisiert und
archiviert. Die folgende Liste hält den ursprünglichen Plan fest und ist keine offene
Aufgabenliste. Den abgeschlossenen Stand und die Laufzeitnachweise dokumentiert der
[Umsetzungsbericht](implementation.md).

Die Zuordnung aller Review-Bereiche zu den angelegten Changes steht in der
[OpenSpec-Zuordnung](proposal-map.md).

**Nicht enthalten waren Farbänderungen.** Befunde zur Farbgebung sind in den
Fundlisten als `akzeptiert` markiert (siehe [Farben und Themes](#farben-und-themes)). Die
archivierten Changes betrafen Struktur, Layout, Text, Markup und Verhalten.

### Paket 1 – P0-Korrekturen (klein, hohe Wirkung)

1. **Formularlayout auf Foundry-Standard** – `.form-group`-Override in
   `scripts/items/styles/pre-effects.css` entfernen, `fieldset`/`.form-fields` verwenden,
   Feldbreiten begrenzen. Betrifft A1, A7, C6.
2. **Rohwerte aus der Oberfläche** – Schadenstyp über Anzeigenamen rendern, technische
   Schlüssel nur im Erweitert-Bereich. Betrifft A2, H2.
3. **Unbeschriftete Felder** – `profile.cost.value` labeln. Betrifft A3, B1.
4. **Ungültiges Markup und Footer-Position** – `legend` in `fieldset`, Aktionsleiste aus dem
   Tab-Inhalt herausziehen, doppelte Abschnittsüberschrift entfernen. Betrifft I1, I2, I3.
5. **Effekte-Tab als Liste mit Dauer-Filter** – eine Liste mit allen Effekten und den Spalten
   Name, Art, Restdauer, Ladungen und Herkunft; gefiltert wird in derselben Liste über die
   Segmente „Alle / Temporär / Dauerhaft“ (Standard: Alle, temporäre Effekte zuerst sortiert),
   zusätzlich Herkunftsauswahl und Freitextsuche. Betrifft F1–F6.
   → **umgesetzt**, siehe [Umsetzungsstand: Effekte-Tab](#umsetzungsstand-effekte-tab).

### Paket 2 – P1-Usability

6. Icon-Aktionen mit `data-action`, `data-tooltip` und Beschriftung; Buttons aus `<summary>`
   herausziehen. Betrifft A4, A5.
7. Umlaute und Begriffe normalisieren („Initiativephasen“, „Länge“, „auslösen“).
   Betrifft A6, A8, C1.
8. Abhängige Felder nur bei Relevanz rendern (Zone, Kosten, Talent). Betrifft C2–C4, G3.
9. Gruppenzuordnung als Auswahl statt Freitext/Datalist. Betrifft A9, B3.
10. **Ausgeklammert – Farbgebung.** Die undefinierten `--ilaris-*`-Tokene, die Warnfarbe `#b8860b` in
    `fertigkeit.hbs` und die Akzente der Ergebnis-Karten wurden in diesen Changes
    nicht angefasst. Betrifft A11, G2,
    J2 — in den Fundlisten als `akzeptiert` markiert.
    Im damaligen Umfang blieb `.ilaris-info` (A13); dafür waren die vorhandenen
    Fensterfarben zu verwenden.
11. Beschriftungen vereinheitlichen und aus einer Quelle beziehen: Tab-Labels
    (_Details · Dauer · Modifikatoren · Änderungen_), doppelte `TABS`-Einträge mit gleicher
    `id` auflösen, Würfelmodus und Foundry-Strings über `game.i18n` lokalisieren.
    Betrifft D1, I4, I7, I8.
    **Randbedingung:** Farben werden nicht angefasst — jede Färbung bleibt wie sie ist, bis die
    eigene Farbstory sie behandelt (siehe [Farben und Themes](#farben-und-themes)).
12. Hinweistexte als `.hint`-Klassen statt Fließabsätze. Betrifft D2, C7.
13. Schadenstypen-Tabelle mit Kopfzeile, Chips und eigener Spalte für den elementaren
    Nebeneffekt (Anzeigename aus `ELEMENTAL_SIDE_EFFECTS` statt Rohschlüssel). Betrifft
    H1–H3, H9.
14. Einstellungszeilen: Steuerelement neben das Label; Tab-Labels aus einer Quelle.
    Betrifft H4, H5.
15. Fertigkeitsdialog: Talentoptionen im Klartext, Warnung nur wenn nötig, `name`-Attribut für
    „Hohe Qualität“. Betrifft G1, G3, G4.
16. Dauerhaftigkeit im Effekte-Tab ableiten – `effect-row-utils.js` um `isPermanent`
    (`!effectDurationLabel && !armedChargesLabel`) und `sourceLabel` erweitern; die
    Segmentleiste filtert clientseitig innerhalb derselben Liste. Betrifft F6.

### Paket 3 – Konsistenz und Wartbarkeit

17. Einheitliche Button-Hierarchie (primär/sekundär/destruktiv) über **Form, Größe und
    Platzierung**. Die farbliche Unterscheidung folgt der eigenen Farbstory. Betrifft A12;
    E2 ist als `akzeptiert` markiert.
18. Aktionssystem vollständig auf `data-action` umstellen. Betrifft A17, D7.
19. Label-Zentralisierung für Pre-Effect-, Zonen- und Formularbegriffe. Betrifft
    bereichsübergreifend Punkt 1.
20. Leerzustände für Zonen, Waffeneigenschaften und Effekte. Betrifft C, F5, J3.
21. Entwicklerwerkzeuge (z. B. Eigenschaften-Migration) klar kennzeichnen oder aus der
    Spieleroberfläche entfernen. Betrifft J4.
22. **Klassennamen an den Inhalt angleichen.** Die Zauber-Ergebniskarte nutzt
    `talent-summary` (`combat/dialogs/uebernatuerlich.js:288`); die Klasse sollte nach ihrem
    Inhalt benannt sein (z. B. `spell-summary`). **Nur der Name** — die Färbung bleibt unberührt.
    Betrifft D8.

### Prüfauftrag vor der Umsetzung

23. **Core-Dauer-Tab verifizieren** – vorgelagert zu Aufgabe 11. Vor dem Umbenennen der Tabs ist
    zu klären, ob der Foundry-Duration-Tab über `TABS` ersetzt werden darf (statt einen zweiten
    Eintrag mit derselben `id` anzuhängen) und ob der Ersatz von `PARTS.duration` die
    Core-Dauer-Felder unbeabsichtigt aus dem Formular nimmt. Die konkreten Prüfschritte und
    Fundstellen stehen im Prüfauftrag in **Bereich I**. Das Ergebnis ist im Change zu
    dokumentieren. Betrifft I7, I8.

## Umsetzungsstand: Effekte-Tab

Historischer Stand des ersten Durchstichs im inzwischen archivierten Change
[`redesign-actor-effects-tab`](../../../openspec/changes/archive/2026-10-11-redesign-actor-effects-tab/proposal.md).
Referenz für das Aussehen war
[mockups/04-actor-effects-tab.html](mockups/04-actor-effects-tab.html); die dortigen CSS-Klassen
und Farbwerte sind ausdrücklich **nicht** maßgeblich (siehe
[Abnahmekriterien](acceptance-criteria.md#4--effekte-tab-am-held)).

**Erfüllte Abnahmepunkte** – am laufenden System geprüft (`HatAlles`, `Testlauf-Held`, Foundry
v14 Build 363):

- Eine Liste mit einer Zeile je Effekt; Spalten **Name, Art, Restdauer, Ladungen, Herkunft,
  Aktionen**. Kein Rohr-Fließtext mehr. → F1, F2, F5 erledigt.
- Spalte _Art_ trennt **Temporär** und **Dauerhaft** und ist abgeleitet aus den Zählern, nicht
  aus der Herkunft. → F6 erledigt.
- Temporäre Zeilen stehen vor dauerhaften; innerhalb einer Gruppe bleibt die
  `appliedEffects`-Reihenfolge erhalten.
- Filterleiste mit Segmenten `Alle / Temporär / Dauerhaft` inklusive Zählwerten aus der
  **ungefilterten** Menge, Herkunftsauswahl, Freitextsuche und „Filter zurücksetzen“ (inaktiv
  ausgegraut).
- Standardansicht zeigt alle Effekte. Bei aktivem Filter nennt eine Hinweiszeile die Anzahl der
  ausgeblendeten Zeilen; bleibt nichts übrig, erscheint „Keine Effekte gefunden.“.
- Vorteil-Effekte bieten kein Löschen, sondern eine Sperranzeige mit erklärendem Tooltip.
  → F3, F4 erledigt.
- „Befreiungsprobe“, Bearbeiten und Löschen bleiben `data-action`-gesteuert mit `data-itemid`
  und `data-itemclass="effect"`.
- Der Filterzustand lebt nur am Sheet-Exemplar und wird nicht gespeichert.

**Abweichungen vom Mockup (bewusst oder technisch bedingt)**

| Punkt                      | Umsetzung                                                                                             | Grund                                                                                                                                                                                             |
| -------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aktionen                   | Alle Zeilenaktionen sind `<button>` statt `<a>`.                                                      | Tastaturbedienbarkeit; das Mockup zeigt ebenfalls Buttons. Zwei E2E-Fälle prüften den Effektnamen **am Aktions-Element** und wurden auf die Zeile umgestellt.                                     |
| „Befreiungsprobe“          | Icon-Button ohne sichtbaren Text; der Name steckt in `aria-label` und `data-tooltip`.                 | Das Mockup sieht genau das vor. `e2e-045` prüft jetzt den Accessible Name statt des Texts.                                                                                                        |
| Herkunftsauswahl und Suche | Binden `change` bzw. `input` selbst in `_onRender`, nicht über `data-action`.                         | Im laufenden v14-Client verteilt `ApplicationV2` `data-action` ausschließlich über `click`/`auxclick` (`_attachFrameListeners` → `#onClickAction`). Ein `<select>` erreicht damit keinen Handler. |
| Suchfeld                   | Das Sheet rendert nach jeder Eingabe vollständig neu; die Schreibmarke wird danach wiederhergestellt. | Der Filterzustand bleibt so die einzige Quelle für Zeilen, Zählwerte und Leerzustand.                                                                                                             |
| Kopfzeile                  | Keine zweite Gesamtzahl neben der Überschrift.                                                        | Die Segmente nennen die Zahlen bereits; „Effekte 5 Effekte“ war Doppelung.                                                                                                                        |
| Aktionen (Layout)          | Buttons nutzen `inline-flex` statt Foundrys `display: flex`.                                          | Foundry rendert `button` als Block-Element; in einer Tabellenzelle stapelten sich die Symbole sonst untereinander (am laufenden System geprüft).                                                  |
| Debug-Ausgabe              | Das `{{log 'effekte' this}}` am Anfang des Templates wurde entfernt.                                  | Durch das Neurendern bei jeder Eingabe hätte es die Konsole geflutet.                                                                                                                             |
| Farben                     | Nur Farben, die das Held-Sheet bereits verwendet. Keine neue Palette, keine Token-Schicht.            | Siehe [Farben und Themes](#farben-und-themes); eine umfassende Farbüberarbeitung gehörte nicht zu diesem Review.                                                                                  |

**Historische Grenzen dieses Durchstichs**

- Weitere optische Feinabstimmung von Zeilenhöhe und Farben gehörte nicht dazu und wird
  hier nicht als offene Aufgabe geführt.
- Der Startfilter blieb `Alle`; eine Änderung war nicht Teil der Abnahme.

### Nachprüfung des Tabellenlayouts am 9. Oktober 2026

Die [erste Laufzeitaufnahme](img/14-actor-effekte-tab-overlap.png) zeigte einen übersehenen
Layoutfehler: Die fünf festen Breiten rechts neben _Name_ belegten zusammen 650 px. Im
verfügbaren Bereich des Heldenbogens blieb für _Name_ praktisch kein Platz; Namen liefen über
die Art-Markierungen, und die Kopfzeile war kaum lesbar. Die bisherigen E2E-Fälle prüften
sichtbare Zeilen und Filterfunktionen, aber keine geometrische Trennung der Spalten.

Die Spalten teilen sich die verfügbare Tabellenbreite nun prozentual. Lange Namen und
Zusatztexte umbrechen innerhalb ihrer Zellen; die Aktionsspalte bleibt breit genug für ihre
Schaltflächen. Die [erneute Laufzeitaufnahme](img/15-actor-effekte-tab-corrected.png) zeigt
getrennte Spalten in der Standardbreite. E2E-055 prüft jetzt zusätzlich die Breite der
Namensspalte und meldet Zellen, deren Inhalt über die eigene Spalte hinausragt. E2E-015 und
E2E-055 bestanden nach dem Foundry-Neustart. Das vollständige Prüfprotokoll steht in
[`runtime-verification.md`](../../../openspec/changes/archive/2026-10-11-redesign-actor-effects-tab/runtime-verification.md).

**Tests, die diesen Stand absichern**

- `scripts/actors/_spec/effect-row-utils.spec.js` – Zeilenform, `isPermanent`, Herkunft,
  stabile Sortierung, Filter je Achse und kombiniert.
- `e2e/cases/e2e-015-effekte-tab/` – Zeilen, Sperre, Löschen, Dauer, keine Dauer bei
  dauerhaften Effekten.
- `e2e/cases/e2e-055-effects-tab-filter/` – Filterachsen, Zählwerte aus der ungefilterten
  Menge, Hinweiszeile, Zurücksetzen, „nichts gespeichert“.

## Grenzen dieser Analyse

- Die **Zonenverwaltung** konnte nur im Leerzustand aufgenommen werden; in der Prüfwelt sind
  keine Zonen platziert. Die Bewertung der Zeilenansicht stützt sich auf Template und CSS.
- Es stand **keine verzauberte Waffe** zur Verfügung; der Abschnitt „Aktive Verzauberungen“
  ist daher nicht als Screenshot belegt (J1 ist aus dem Code abgeleitet).
- Aufgenommen wurde mit **dunklem Foundry-Theme** (Foundrys Standard für die Item-Fenster). Das
  Helden-Sheet rendert hell — es gibt derzeit **keine** Hell/Dunkel-Umschaltung, weder systemweit
  noch am Held-Sheet. Die Kontrastbewertung gilt deshalb vor allem für die dunklen Fenster; für
  das Held-Sheet ist sein helles Erscheinungsbild der Bezugspunkt.
- Die Prüfwelt ist die **E2E-Welt** mit Beispieldaten. Objekte und Mengen können von
  produktiven Welten abweichen.
- Die **Foundry-v14-API-Dokumentation war während des ursprünglichen Reviews nicht abrufbar**
  (Zugriff blockiert). Die damaligen Aussagen über Foundry-Verhalten wurden gegen die
  **Client-Quelle der laufenden Instanz** (Build 363) und gegen dieses Repository belegt. Die
  späteren API-Prüfungen stehen in den archivierten Changes; die damals offenen Fragen in
  Bereich I sind historische Prüfaufträge.

## Screenshots reproduzieren

```bash
# Foundry starten (falls nicht aktiv)
node utils/foundry-lifecycle.mjs Status
node utils/foundry-lifecycle.mjs Start

# Screenshots neu erzeugen
node docs/develop/ui-review/capture-ui-shots.mjs
```

Das Skript ist read-only: es öffnet Sheets und Dialoge, klickt keine Speichern-Schaltflächen und
importiert keine Kompendiumseinträge. Es schreibt nach [`img/`](img/) und erwartet die
E2E-Baseline-Welt `ilaris-e2e-world-v14363-r1` mit dem GM-Konto `e2e-gm`.

## Mockups öffnen

Die Mockups sind eigenständige HTML-Dateien und können direkt im Browser geöffnet werden:

- Übersicht: [`mockups/index.html`](mockups/index.html)
- 1 [Pre-Effect-Authoring](mockups/01-pre-effect-authoring.html)
- 2 [Strukturierte Zaubermodifikationen](mockups/02-spell-forms.html)
- 3 [Zonen-Editor](mockups/03-zone-editor.html)
- 4 [Effekte-Tab](mockups/04-actor-effects-tab.html)
- 5 [Kampfdialog](mockups/05-combat-dialog.html)
- 6 [Schadenstypen](mockups/06-settings-damage-types.html)
- 7 [Active-Effect-Tabs](mockups/07-effect-config-tabs.html)
- 8 [Fertigkeitsdialog](mockups/08-skill-dialog.html)
