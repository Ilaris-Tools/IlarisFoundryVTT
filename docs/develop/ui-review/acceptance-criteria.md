# Abnahmekriterien der Mockups

> Diese Kriterien dokumentieren die Abnahme der zehn am 11. Oktober 2026
> [archivierten OpenSpec-Changes](proposal-map.md). Die Abschnitte „Offen“ halten
> damalige Entwurfsfragen fest; sie sind keine aktuelle Aufgabenliste. Den
> umgesetzten Stand und die Laufzeitnachweise zeigt der
> [Umsetzungsbericht](implementation.md).

Diese Liste ist die Brücke zwischen Mockup und Umsetzung. Sie ist bewusst **nicht** pixelgenau:
Die Mockups in [`mockups/`](mockups/index.html) sind statisches HTML mit eigenen `mk-*`-Klassen
und eigenem CSS. Maßgeblich ist die **Informationsarchitektur** — welche Elemente es gibt, in
welcher Reihenfolge und Gruppierung sie stehen und wie sie auf Deutsch heißen. Der Produktivcode
setzt das mit Foundry-Klassen um.

## Wie diese Liste zu lesen ist

| Abschnitt               | Bedeutung                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Muss übereinstimmen** | Abnahmerelevant. Fehlt oder weicht einer dieser Punkte ab, ist die Umsetzung nicht fertig.                 |
| **Darf abweichen**      | Ausdrücklich frei: Klassennamen, Maße, Icon-Wahl, konkrete CSS-Umsetzung, Feldbreiten. Farben siehe unten. |
| **Offen**               | Punkte, die bei der ursprünglichen Planung noch eine Entscheidung brauchten.                               |

Soweit für einen Bereich ein HTML-Mockup existierte, verlinkt der archivierte
Change es im Proposal; die zugehörigen **Muss**-Punkte dienten als
Abnahmegrundlage. Für Zonenverwaltung und Waffen-Sheets gab es kein HTML-Mockup.

## Farben und Themes (gilt für alle Mockups)

**Farbgebung war kein Abnahmekriterium dieser Changes.** Die entsprechenden Befunde
wurden für diesen Review akzeptiert. Eine allgemeine Light-/Dark-Mode-Überarbeitung
war nicht Teil der archivierten Changes und ist hier kein offener Auftrag.

- Ein großer Teil der Farben stammt **direkt von Foundry** und wurde vom System nicht angepasst.
  Eine allgemeine Farbüberarbeitung gehörte nicht zum Umfang dieser Changes.
- Neue Elemente orientieren sich an den **vorhandenen** Farben des jeweiligen Fensters. Es wird
  keine neue Farbpalette und keine vorzeitige Token-Schicht eingeführt.
- Das **Helden-Sheet rendert hell und kennt keine Umschaltung** — es gibt derzeit weder Hell- noch
  Dunkelmodus. Neue Stile dort müssen in dieses helle Bild passen; eine Dark-Mode-Variante ist
  nicht Teil der Aufgabe.
- Systemeigene Akzente (Ergebnis-Karten im Kampfdialog, `#b8860b` in `fertigkeit.hbs`) sind bewusst
  gesetzt und werden nicht „aufgeräumt".
- Wo ein Muss-Punkt unten eine Farbe nennt, geht es um **„nicht verändern"**, nicht um „exakt so
  reproduzieren".

## 1 · Pre-Effect-Authoring

Mockup: [`mockups/01-pre-effect-authoring.html`](mockups/01-pre-effect-authoring.html) ·
Befunde A1–A17 in [`index.md`](index.md)

**Muss übereinstimmen**

- Eine Karte pro Pre-Effekt mit **Titel und Zusammenfassungs-Chips** statt Rohwert-Text im Kopf.
- Löschen ist eine eigene Icon-Schaltfläche **außerhalb** eines `<summary>`, mit Tooltip.
- Zusammengehörige Felder stehen in eigenen Gruppen: _Auslöser und Dauer_, _Wirkungen_,
  _Ilaris-Modifikatoren_.
- Technische Felder (`Systempfad`, `Operation`, Priorität, IDs) stehen in einem zugeklappten
  Bereich _Erweitert_.
- Feldbreiten sind begrenzt; Werte laufen nicht über die volle Fensterbreite.
- Einheitliche Einheit **Initiativephasen** statt „Runden“.
- Schadenstypen erscheinen als **Anzeigename**, nicht als Rohschlüssel (`TRUE_DAMAGE`).

**Darf abweichen**

- Anzahl und Wortlaut der Chips, Icon-Auswahl, Reihenfolge innerhalb einer Gruppe.
- Konkrete Feldbreiten, Farben, Abstände.
- Ob die Gruppen als `<fieldset>` oder als Überschrift-plus-Block umgesetzt werden.

**Offen**

- Ob die Karte weiterhin ein `<details>`-Accordion ist oder eine immer offene Karte mit
  Gruppen.

## 2 · Strukturierte Zaubermodifikationen

Mockup: [`mockups/02-spell-forms.html`](mockups/02-spell-forms.html) · Befunde B1–B6

**Muss übereinstimmen**

- `profile.cost.value` hat ein **eigenes Label** (im Ist-Zustand unbeschriftet neben dem
  Kostenmodus).
- `Gruppe` ist eine **Auswahl mit Anzeigenamen**, kein Freitextfeld mit Datalist.
- Gruppen- und Formkarten werden über **Bezeichnung/Name** identifiziert, nicht über
  `Gruppe 0` / `Form 0`.
- Technische IDs stehen im zugeklappten _Erweitert_-Bereich.
- Umlaute korrekt: „lässt“, „unverändert“, „Zonenüberschreibung löschen“.
- Verschiebe- und Löschaktionen sind beschriftete Icon-Schaltflächen mit Tooltip.

**Darf abweichen**

- Ob Gruppen und Formen verschachtelt oder in zwei Listen dargestellt werden.
- Anordnung der Profilfelder, Anzahl der Spalten.

## 3 · Zonen-Editor

Mockup: [`mockups/03-zone-editor.html`](mockups/03-zone-editor.html) · Befunde C1–C7

**Muss übereinstimmen**

- `Länge` heißt **Länge** (nicht `Laenge`), Auslöser heißen „auslösen“.
- **Abhängige Felder erscheinen nur, wenn sie gelten**: Kegelwinkel nur beim Kegel,
  Wandbreite nur bei Wand/Rechteck; der Dauer-Block nur bei zeitlich begrenztem Lebenszyklus;
  Szenenrunden nur bei fester Dauer, sonst die Attributauswahl; Bewegungswiderstand-Felder nur
  wenn aktiviert.
- „Schwierigkeit“ hat einen **sinnvollen Startwert** statt eines leeren Felds.
- Erklärtexte stehen als sichtbarer Hinweis, nicht nur in einem rohen HTML-Tooltip.
- Beschriftung links, Eingabe rechts, ein Paar pro Zeile.

**Darf abweichen**

- Ob „Zonenprofil entfernen“ in der Kopfzeile oder am Blockende steht.
- Auswahl-Widgets (Select vs. Segment) für Lebenszyklus und Verankerung.

**Offen**

- Ob eine nicht gesetzte Zone sichtbar als „keine Zone“ ausgewiesen oder ganz ausgeblendet wird.

## 4 · Effekte-Tab am Held

Mockup: [`mockups/04-actor-effects-tab.html`](mockups/04-actor-effects-tab.html) · Befunde F1–F6 ·
**erster Durchstich**, Change `redesign-actor-effects-tab`

**Muss übereinstimmen**

- **Eine** Liste mit allen Effekten als Zeilen — kein Fließtext mit Rohr-Trennern.
- Spalten: **Name, Art, Restdauer, Ladungen, Herkunft, Aktionen**.
- Bei der Standardbreite des Heldenbogens bleiben Überschriften und Zeileninhalte in ihren
  jeweiligen Spalten; lange Effektnamen umbrechen, statt die Art-Markierung zu überdecken.
- Spalte _Art_ unterscheidet **Temporär** und **Dauerhaft** sichtbar.
- **Filterleiste**: Segmente `Alle / Temporär / Dauerhaft` mit Zählwerten, dazu Herkunftsauswahl,
  Freitextsuche und „Filter zurücksetzen“.
- Standardansicht zeigt **alle** Effekte; temporäre stehen vor dauerhaften.
- Bei aktivem Filter nennt der Tab, **wie viele Zeilen ausgeblendet** sind.
- Vorteil-Effekte bieten **kein Löschen**, sondern eine erklärte Sperre.
- Aktionen bleiben über `data-action` erreichbar (`itemEdit`, `itemDelete`, `escapeEffect`).

**Darf abweichen**

- Tabelle vs. Liste mit Spaltenlabels — solange die Spalten erkennbar getrennt sind.
- Icon-Auswahl, ob der Filter eine Leiste oder eine Zeile in der Kopfzeile ist.
- Ob die Suche zusätzlich in Ladungen sucht.

**Offen**

- Ob der Startfilter später auf „Temporär“ wechselt. Die Anforderung testet die
  `Alle`-Voreinstellung.

## 5 · Kampfdialog

Mockup: [`mockups/05-combat-dialog.html`](mockups/05-combat-dialog.html) · Befunde D1–D8

**Muss übereinstimmen**

- Der Würfelmodus ist **deutsch beschriftet** (im Ist-Zustand „Public as User“).
- Erklärtexte erscheinen als **Hinweis** unter dem Feld, nicht als ungestylter Absatz zwischen
  den Feldern.
- „Bannung beschworener Wesenheit“ steht in einer **eigenen Gruppe** mit Hinweis.
- „Manöver“ ist eine **Überschrift mit aufklappbarer Liste**, nicht „Manöver: AUSKLAPPEN“.
- Die **Färbung der Ergebnis-Karten bleibt unverändert**. Zur Einordnung: der größte Teil der
  Farben in diesem Dialog stammt direkt von Foundry und wurde vom System nicht angepasst —
  systemeigene Zutat sind die Akzente. Akzente: Zauber/Talent `#8a2be2`, Energie `#4169e1`,
  Angriff `#8b0000`, Verteidigung `#006400`, Schaden `#cc4400`. Kartenhintergrund, Rahmenstärke
  und Radius folgen dem Foundry-Look. Diese Farben und Formen waren für die damalige
  Abnahme kein Änderungsziel.

**Darf abweichen**

- Reihenfolge der Gruppen links, Anzahl der Ergebnis-Karten rechts.
- Icon-Auswahl und Abstände innerhalb der Karten.

## 6 · Schadenstypen

Mockup: [`mockups/06-settings-damage-types.html`](mockups/06-settings-damage-types.html) ·
Befunde H1–H9

**Muss übereinstimmen**

- **Alle 14** Standardtypen werden gelistet, nicht nur eine Auswahl.
- **Spaltenköpfe**: Anzeigename, Wirkung, Elementarer Nebeneffekt, Schlüssel, Aktionen.
- Wirkung erscheint als **einzelne Chips** (Schaden/Heilung, Wunden/Erschöpfung,
  Rüstung ignorieren) — kein Umbruch, der Spalten verschiebt.
- **Eigene Spalte für den elementaren Nebeneffekt**, gerendert über den **Anzeigenamen**
  (`Nachbrennen`, `Erfrieren`, `Niederschmettern`, `Fesseln`, `Zurückstoßen`, `Ertränken`) samt
  Prüfattribut — nicht über den technischen Schlüssel (`nachbrennen`).
- Anzeigename steht zuerst; der technische Schlüssel ist nachrangig dargestellt.
- Icon-Schaltflächen nutzen `data-tooltip`, nicht `title`.
- Einstellungszeilen: das Steuerelement steht **neben** der Beschriftung, nicht am äußeren Rand.
- Die Tab-Beschriftung wird nur an **einer** Stelle gepflegt.

**Darf abweichen**

- Ob der Schlüssel standardmäßig ausgeblendet ist.
- Ob die Liste scrollt oder die Seite wächst.
- Ob „+ Typ hinzufügen“ im Kopf oder unter der Liste steht.

## 7 · Active-Effect-Tabs

Mockup: [`mockups/07-effect-config-tabs.html`](mockups/07-effect-config-tabs.html) ·
Befunde I1–I8, **geklärt** in [`index.md`](index.md)

**Muss übereinstimmen**

- **Vier** Tabs mit je einer Beschriftung: _Details · Dauer · Modifikatoren · Änderungen_.
  Kein „Ilaris“-Präfix, kein Bindestrich-Mix, „Changes“ deutsch.
- Der Tab-Name ist die Überschrift; im Inhalt stehen `<legend>`-Titel nur für echte
  Untergruppen (_Zählung_, _Ablauf_, _Quelle_, _Modifikatoren_, _Foundry-Dauer_).
- Jedes `<legend>` steht **innerhalb** eines `<fieldset>`.
- Die Aktionsleiste liegt **außerhalb** des scrollenden Tab-Bereichs.
- Dauer-Typ mit den echten Optionen: _Keine (Standard)_, _Eigener Zug_, _Unbegrenzt_.
- **Entscheidung (b):** Die Core-Felder der Foundry-Dauer (`duration.value`, `duration.units`,
  `duration.expiry`) sind erreichbar und **deutlich als „ohne Wirkung auf die Ilaris-Mechanik“
  gekennzeichnet**. Der Nutzer muss erkennen können, dass Ilaris ausschließlich mit den
  Initiativephasen rechnet.

**Darf abweichen**

- Ob der Foundry-Dauer-Block zugeklappt startet.
- Ob die Markierung als Warnhinweis, Hinweiszeile oder Feldbeschriftung umgesetzt wird.
- Icon-Auswahl der Tabs.

**Offen**

- Ob die Tab-Beschriftungen als Literale oder über `game.i18n`-Schlüssel gesetzt werden.

## 8 · Fertigkeitsdialog

Mockup: [`mockups/08-skill-dialog.html`](mockups/08-skill-dialog.html) · Befunde G1–G5

**Muss übereinstimmen**

- Talentoptionen sind **im Klartext** beschrieben statt „ohne Talent“ / „mit Talent“.
- Der Warnhinweis erscheint **nur**, wenn tatsächlich keine bewusste Auswahl getroffen wurde.
- „Hohe Qualität“ trägt ein `name`-Attribut und kommt über die Formularübermittlung an.
- Keine hartkodierten Farben; keine Inline-Styles für Warnfarben.
- Die bestehenden Selektoren `select[id^="situation-"]` und die Talent-Select-ID bleiben
  erhalten.

**Darf abweichen**

- Ob die Talentauswahl ein Select oder eine Radiogruppe ist.
- Reihenfolge der Felder innerhalb der Gruppe.
