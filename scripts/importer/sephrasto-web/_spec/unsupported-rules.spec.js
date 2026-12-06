import { unsupportedRules } from '../unsupported-rules.js'

describe('unsupportedRules', () => {
    it('counts what the rule import does not take over, by kind', () => {
        const xml = `<Datenbank>
  <Version>10</Version>
  <Vorteil name="Krokodilhaut" kategorie="0">x</Vorteil>
  <Regel name="Wuchtschlag" kategorie="0" probe="AT -X">x</Regel>
  <Regel name="Freie Aktion" kategorie="5">x</Regel>
  <Talent name="Horriphobus" kategorie="1">x</Talent>
  <Talent name="Geheimtalent" kategorie="4">x</Talent>
  <Einstellung name="Basis Energie" typ="Int">8</Einstellung>
  <FreieFertigkeit name="Krokodilkunde" kategorie="0">x</FreieFertigkeit>
  <Remove name="Hammerschlag" typ="Regel" />
  <Remove name="Attributo" typ="Talent"/>
  <Talent name="Attributo" kategorie="1">umbenannt und neu geschrieben</Talent>
  <Remove name="Ochsenherde" typ="Waffe"/>
</Datenbank>`

        expect(unsupportedRules(xml)).toEqual([
            '2 entfernte Einträge (Hammerschlag, Ochsenherde)',
            '1 Regel, die kein Manöver ist (Freie Aktion)',
            '1 Talent einer anderen Kategorie (Geheimtalent)',
            '1 Einstellung (Basis Energie)',
            '1 freie Fertigkeit (Krokodilkunde)',
        ])
    })

    it('finds nothing in a file the import takes over completely', () => {
        expect(
            unsupportedRules('<Datenbank><Vorteil name="A" kategorie="1">x</Vorteil></Datenbank>'),
        ).toEqual([])
        expect(unsupportedRules('')).toEqual([])
    })
})
