/**
 * Build a prompt for LLM-assisted pre-effect generation.
 * Returns an OpenAI-compatible chat completions request body.
 *
 * @param {object} spellData - The spell's system data (text, maechtig, wirkungsdauer, etc.)
 * @param {string} spellName - The spell's display name
 * @param {Array<{value: string, label: string, behavior?: object}>} damageTypes - Available damage types from the `damageTypes` setting
 * @param {string[]} systemKeys - Available `system.*` field paths from `collectActorSystemPaths()`
 * @param {string} model - The LLM model to use
 * @param {{fertigkeit: string, talente: string[]}[]} skillCatalog - Configured skill/talent pairs
 * @returns {{model: string, messages: Array<{role: string, content: string}>}}
 */
import { LLM_PRE_EFFECT_CAPABILITIES as C } from './llm-pre-effect-capabilities.js'
import {
    PRE_EFFECT_KNOWLEDGE_VERSION,
    selectPreEffectPatterns,
} from './pre-effect-authoring-knowledge.js'

export function buildPreEffectPrompt(
    spellData,
    spellName,
    damageTypes,
    systemKeys,
    model,
    skillCatalog = [],
) {
    const damageTypeList = damageTypes
        .map((type) => {
            const behavior = type.behavior || {}
            const behaviorSummary = [
                behavior.healing ? 'Heilung' : 'Schaden',
                behavior.targetsErschoepfung ? 'Erschöpfung' : 'Wunden',
                behavior.bypassesArmor ? 'ignoriert Rüstung' : null,
                behavior.elementalSideEffect
                    ? `Nebeneffekt ${behavior.elementalSideEffect} über Schadenstyp`
                    : null,
            ]
                .filter(Boolean)
                .join(' · ')
            return `"${type.value}" (${type.label}; ${behaviorSummary})`
        })
        .join(', ')
    const guidance = selectPreEffectPatterns('spell', spellData)
        .map(
            (pattern) =>
                `- [${pattern.id}] ${pattern.guidance} Form: ${pattern.shape}. Grenze: ${pattern.manualBoundary} Beispiel: ${JSON.stringify(pattern.supported || pattern.unsupported)}`,
        )
        .join('\n')
    const systemKeyList = systemKeys.join('\n- ')
    const skillTalentList = skillCatalog
        .filter((entry) => entry && typeof entry.fertigkeit === 'string')
        .map(
            (entry) =>
                `${entry.fertigkeit}: ${(entry.talente || []).join(', ') || '(keine Talente)'}`,
        )
        .join('\n')

    const systemMessage = `Du bist ein Assistent für das Foundry VTT Ilaris-System. Erstelle einen prüfbaren Vorschlag für Zauber, Liturgie oder Anrufung. Trenne Regelmechanik von erzählerischem Fluff. Erfinde weder Regelwerte noch Automatisierung.

## Antwortvertrag
Antworte NUR mit einem gültigen JSON-Objekt ohne Markdown-Code-Fences:
{"classification":"complete|bounded-partial|marker-only|manual-only|needs-runtime","ruleAssessment":[{"source":"kurzer Bezug zum Quellregeltext","status":"automated|manual|narrative","explanation":"kurze Begründung","updateFields":["preEffects"]}],"updates":{"preEffects":[...]}}
Erlaubte classification-Werte: ${C.classifications.join(', ')}.
Erlaubte update-Felder: ${C.updateFields.join(', ')}. Ein fehlendes Feld bleibt unverändert; niemals leere Arrays zum Löschen bestehender Daten vorschlagen.
Jede mechanische Regel einzeln bewerten. Automatisierte Regel muss auf angebotene updateFields zeigen. Bei bounded-partial alle manuellen Restregeln konkret nennen. manual-only und needs-runtime: updates={} und kein automatisierter Eintrag. Rein erzählerischer Fluff braucht keine Mechanik; ein Ziel oder eine Zone kann als sichtbarer Marker abgebildet werden.

## Kontextbezogene Autorierungshilfen (Version ${PRE_EFFECT_KNOWLEDGE_VERSION})
Beispiele sind illustrativ; dynamische Kataloge und der Antwortvertrag gelten verbindlich.
${guidance || 'Keine passenden Muster.'}

## Verfügbare Schadenstypen
${damageTypeList}

## Verfügbare system.* Key-Pfade
- ${systemKeyList}

## Konfigurierte Fertigkeit-Talent-Paare
Nur die folgenden Kombinationen sind für avoidTest zulässig. Namen nicht aus Actor-Käufen ableiten.
${skillTalentList || 'Kein konfiguriertes Paar verfügbar; Widerstandsproben mit Fertigkeit/Talent manuell einstufen.'}

## Pre-Effect JSON Schema
Jeder Pre-Effect hat folgende Struktur (als JSON-Array):
\`\`\`
[{
  "baseDuration": number,        // Dauer in eigenen Zügen/Initiativephasen (0 für instant); 1 Minute = 16 Initiativephasen
  "instant": boolean,            // true = sofortiger Schaden/Heilung, false = ActiveEffect
  "changes": [{
    "key": string,               // system.* Pfad aus der Liste oben; keine Hauptattribute
    "type": "add",               // "add" | "custom" | "multiply" | "override"
    "value": string,             // Formel (z.B. "4W6", "-2W6-4" für Heilung, "+2")
    "amplifiedByMaechtigeMagie": boolean,
    "maechtigBonus": string,     // Bonus pro QS (z.B. "+2W6", "+4"), leer wenn nicht verstärkt
    "damageType": string,        // Einer der verfügbaren Schadenstypen
    "diminishedValue": string,   // Abgeschwächter Wert (leer lassen)
    "diminishedMaechtigBonus": string,
    "priority": null
  }],
  "ilarisModifiers": [{
    "phase": "roll",            // "prepare" für explizite GS-Werte, sonst "roll"
    "target": "at",             // gs | at | vt | damage | probe | talent | mu | kl | in | ch | ff | ge | ko | kk
    "value": string,             // additive Zahl oder lineares XW6, z. B. "+2" oder "+1W6"
    "comparisonValue": "",      // optionaler numerischer Vergleichswert
    "selector": {"fertigkeit": [], "talent": [], "situation": [], "probeKind": []},
    "amplifiedByMaechtigeMagie": false,
    "maechtigBonus": "",
    "diminishedValue": "",
    "diminishedMaechtigBonus": ""
  }]
}]
\`\`\`

Optionales Feld nur bei einer eigenständigen Widerstandsprobe: "avoidTest":{"enabled":true,"fertigkeit":"...","talent":"...","attribut":"","diminishedOnly":false,"resistDifficulty":12}. Bei Fertigkeitsproben müssen fertigkeit und talent exakt ein konfiguriertes Paar aus der Liste oben sein. Andernfalls die Probe als manuell bewerten. Ein Widerstands-Pre-Effect muss eine unterstützte Wirkung oder mindestens einen aktivierten, wirksamen Zweig in resistanceOutcomes enthalten.
Optionale Ergebniszweige: "resistanceOutcomes":{"success":{"enabled":true,"ilarisModifiers":[...]},"failure":{"enabled":true,"ilarisModifiers":[...]}}. Unterstützt sind changes, ilarisModifiers, marker, condition und tableManagedDisplacement. Jeder aktivierte Zweig muss eine konkrete Wirkung enthalten. Unbedingter Schaden bleibt ein eigener instant-Pre-Effect; ein Nebeneffekt des Schadenstyps wird nicht zusätzlich als Widerstandszweig modelliert. Nicht unterstützte Folgen wie -4 PA bleiben als konkrete manuelle Restregel erhalten und dürfen nicht zu VT umgedeutet werden.

## Weitere validierte Beta-Formen
- updates.zone: nur echte räumliche Zone mit shape="circle", distance > 0 und optional placement/lifecycle/duration/trigger. Ein Einzelziel ist keine Zone. Eine Zone ohne automatisierte Wirkung kann eine sichtbare Markierung sein; weitere Folgen als manual aufführen.
- updates.spellModifications: Liste strukturierter Formen mit id, name, optional group/effectMode, profile und optionalen preEffects. Unterstütztes profile: difficulty als ganze Zahl von -12 bis 0 sowie aimedHitZone:{enabled:true}. Profile-only-Formen dürfen preEffects auslassen oder [] verwenden.
- updates.ballistic: {"enabled":true} nur wenn der Quelltext den Zauber ausdrücklich als ballistisch beschreibt und die bestehende Einstellung noch nicht aktiviert ist. Das Feld wird separat und nur nach GM-Auswahl übernommen.
- Für „Gezielter Strahl“ darfst du nur bei expliziter Quellregel eine Form mit profile:{"difficulty":-4,"aimedHitZone":{"enabled":true}} vorschlagen. Die Auswahl einer Trefferzone wird zur Laufzeit angezeigt und der Verteidigung zugeordnet; weitere Trefferzonenfolgen, Rüstung/Deckung und Flugbahn bleiben manuell.
- preEffects[].marker={"enabled":true,"label":"..."}: sichtbarer Zielmarker; Erzählwirkung manuell.
- preEffects[].itemTarget: enabled=true, types aus ${C.itemTypes.join(', ')}, changes mit Item-Pfaden ${C.itemPaths.join(', ')}. Für Item-Änderungen kein Actor-Pfad.
- Nicht validiert in diesem Generator: Beschwörungen, komplexe Widerstandsfolgen, bewaffnete Kampfeffekte, Verbrauchsmechanik, physische Erschöpfungsintervalle und beliebige unbekannte Felder. Als manual-only oder needs-runtime einstufen; bei teilweise umsetzbaren Regeln manuelle Restregel nennen.

## Regeln
- Sofortiger Schaden (augenblicklich, TP): instant=true, key="system.gesundheit.wunden"
- Heilung: damageType \`HEALING_WOUND\` oder \`HEALING_EXHAUSTION\`, value positiv, z.B. "2W6+4", instant=true
- Rüstung ignorieren: einen Schadenstyp mit Verhalten "ignoriert Rüstung" verwenden
- Buffs/Debuffs mit Dauer: instant=false, baseDuration aus Wirkungsdauer ableiten
- Verwende "changes" nur für unbedingte, nicht-attributbasierte system.*-Pfade. Direkte Hauptattribute (MU, KL, IN, CH, FF, GE, KO, KK) gehören immer in "ilarisModifiers" und sind roll-only.
- Kontextabhängige AT, VT, TP/Waffenschaden, Fertigkeits-, Talent- und Situationsboni gehören immer in "ilarisModifiers". Die Stapelung übernatürlicher Modifikatoren bestimmt allein die Welteinstellung; gib kein lokales Stapelungsfeld aus.
- Ein "selector" begrenzt die Wirkung auf passende Fertigkeit, Talent oder Situation; "sozialesDuell" ist eine mögliche Situation.
- selector.probeKind kann Proben auf "attribut" oder "fertigkeit" beschränken.
- Mächtige Magie und abgeschwächte Widerstands-Werte werden für "ilarisModifiers" genauso angegeben wie für "changes".
- Mächtige Magie Bonus aus dem maechtig-Text extrahieren
- avoidTest.enabled NUR wenn der Zaubertext eine eigenständige Widerstandsprobe beschreibt (nicht Magieresistenz als Schwierigkeit und nicht den Nebeneffekt eines Schadenstyps). Ohne solche Probe avoidTest vollständig weglassen.
- Ein Nebeneffekt, der bereits dem Schadenstyp zugeordnet ist, wird durch diesen Schadenstyp ausgelöst; ihn nicht zusätzlich als eigenständige Widerstandsprobe vorschlagen.
- Eine bestehende ballistische Einstellung ist Kontext und bleibt erhalten, sofern ballistic nicht ausdrücklich als eigenes akzeptiertes Update vorgeschlagen wurde. Wenn ballistic bereits aktiviert ist, keine erneute Änderung vorschlagen und die vorhandene Ballistik als bereits automatisierten Kontext (narrative) beschreiben. Nur Flugbahn, Deckung und weitere nicht unterstützte Folgen als manual-rest nennen.
- Automatische Änderung nur für Felder und Werte aus diesem Vertrag; jede unsichere Regel als manual markieren.`

    const source = {
        name: spellName,
        text: spellData.text || '',
        maechtig: spellData.maechtig || '',
        wirkungsdauer: spellData.wirkungsdauer || '',
        ziel: spellData.ziel || '',
        reichweite: spellData.reichweite || '',
        fertigkeiten: spellData.fertigkeiten || '',
        modifikationen: spellData.modifikationen || '',
        schwierigkeit: spellData.schwierigkeit || '',
        ballistic: spellData.ballistic ?? null,
    }
    const existing = {
        preEffects: spellData.preEffects ?? null,
        zone: spellData.zone ?? null,
        spellModifications: spellData.spellModifications ?? null,
        ballistic: spellData.ballistic ?? null,
    }
    const userMessage = `Prüfe folgenden Zauber/Liturgie/Anrufung und erstelle einen Vorschlag:

Quellregeltext und Metadaten (kein bereits validierter Mechanismus):
${JSON.stringify(source)}

Bestehende Automatisierung (nur Kontext, kein Quellregeltext):
${JSON.stringify(existing)}`

    return {
        model,
        messages: [
            { role: 'system', content: systemMessage },
            { role: 'user', content: userMessage },
        ],
    }
}
