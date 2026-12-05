/**
 * Creature traits of the Ilaris base rules, by the stable key the
 * `sephrasto-kreaturen` file refers to them with. The file carries keys only,
 * so title, parameter order and rule text come from this table.
 *
 * Source: `backend/app/data/kreaturenregeln.xml` of sephrasto-web. A key that
 * is missing here is imported under the name the file gives it and reported.
 */
export const KREATUR_EIGENSCHAFTEN = Object.freeze({
    'ilaris:regeneration': {
        titel: 'Regeneration',
        parameter: ['stufe'],
        quelle: 'Ilaris 2, S. 97',
        text: 'Heilt in jeder eigenen Initiativephase Wunden in Höhe der Stufe (I–IV).',
    },
    'ilaris:resistenz': {
        titel: 'Resistenz',
        parameter: ['stufe', 'schadensquelle'],
        quelle: 'Ilaris 2, S. 98',
        text: 'Verringert erlittene Wunden der angegebenen Schadensquelle um die Stufe (I–IV).',
    },
    'ilaris:verwundbarkeit': {
        titel: 'Verwundbarkeit',
        parameter: ['stufe', 'schadensquelle'],
        quelle: 'Ilaris 2, S. 98',
        text: 'Erhöht erlittene Wunden der angegebenen Schadensquelle um die Stufe (I–IV).',
    },
    'ilaris:immunitaet-schaden': {
        titel: 'Immunität gegen Schaden',
        parameter: ['schadensquelle'],
        quelle: 'Ilaris 2, S. 97',
        text: 'Die Kreatur erleidet keinen Schaden aus der angegebenen Quelle.',
    },
    'ilaris:immunitaet-fertigkeit': {
        titel: 'Immunität gegen Fertigkeiten',
        parameter: ['fertigkeiten'],
        quelle: 'Ilaris 2, S. 97',
        text: 'Die Kreatur ist immun gegen Zauber, die auch einer der angegebenen Fertigkeiten zugeordnet sind. Ausgenommen sind indirekte Effekte: Ein Odem erfasst auch einen Dämon mit Immunität (Hellsicht); Immunität (Umwelt) schützt nicht vor mittels Wettermeisterschaft gerufenem Regen.',
    },
    'ilaris:empfindlichkeit': {
        titel: 'Empfindlichkeit',
        parameter: ['stufe', 'umstand'],
        quelle: 'Ilaris 2, S. 97',
        text: 'Unter dem angegebenen Umstand erleidet das Wesen pro Initiativephase Wunden in Höhe der Stufe (I–II).',
    },
    'ilaris:schreckgestalt': {
        titel: 'Schreckgestalt',
        parameter: ['stufe'],
        quelle: 'Ilaris 2, S. 98',
        text: 'Bei der Begegnung erleidet der Charakter einen Furcht-Effekt der Stufe I–IV. Er dauert an, bis die Kreatur besiegt ist oder der Charakter sich in sicherer Entfernung befindet.',
    },
    'ilaris:schmerzimmun': {
        titel: 'Schmerzimmun',
        parameter: ['stufe'],
        quelle: 'Ilaris 2, S. 98',
        text: 'Stufe I schützt vor Blutungen, Betäubt und Organtreffer; Stufe II vor allen Wundschmerzeffekten.',
    },
    'ilaris:koerperlosigkeit': {
        titel: 'Körperlosigkeit',
        parameter: [],
        quelle: 'Ilaris 2, S. 97',
        text: 'Keine Wundabzüge oder Kampfunfähigkeit durch Wunden; die neunte Wunde vernichtet das Wesen.',
    },
    'ilaris:paraphysikalitaet': {
        titel: 'Paraphysikalität',
        parameter: [],
        quelle: 'Ilaris 2, S. 97',
        text: 'Bewegung an Wänden und Decken, sofortige Beschleunigung und gewaltige Sprünge; immun gegen Umreißen, Niederwerfen, Zurückstoßen und Niederschmettern.',
    },
    'ilaris:lichtscheu': {
        titel: 'Lichtscheu',
        parameter: [],
        quelle: 'Ilaris 2, S. 97',
        text: 'Licht von Fackel, Lagerfeuer oder Sonne erschwert alle Proben um 2, 4 bzw. 8.',
    },
    'ilaris:aura': {
        titel: 'Aura',
        parameter: ['art', 'probe', 'intervall', 'wirkung'],
        quelle: 'Ilaris 2, S. 97',
        text: 'Schädlicher Flächeneffekt um die Kreatur. Art, Widerstandsprobe, Intervall und Auswirkung stehen in den Parametern. Die Widerstandsprobe wird pro Schritt Abstand um +1 erleichtert.',
    },
    'ilaris:flieger': {
        titel: 'Flieger',
        parameter: [],
        quelle: 'Ilaris 2, S. 97',
        text: 'Die angegebenen Angriffs- und Bewegungswerte gelten in der Luft. Am Boden stellen Flieger meist keine Gefahr dar. Flugfähige Kreaturen kämpfen dagegen in der Luft und am Boden gleichermaßen gewandt.',
    },
    'ilaris:unsichtbarkeit': {
        titel: 'Unsichtbarkeit',
        parameter: [],
        quelle: 'Ilaris 2, S. 98',
        text: 'Kann sich ohne Begrenzung von Häufigkeit oder Dauer unsichtbar machen.',
    },
    'ilaris:rudel': {
        titel: 'Rudel',
        parameter: [],
        quelle: 'Ilaris 2, S. 98',
        text: 'Die Beschwörungsmodifikation Mehrere Ziele ist nicht erschwert. Eine Kontrollprobe genügt für alle gemeinsam beschworenen Wesen.',
    },
    'ilaris:astralsinn': {
        titel: 'Astralsinn',
        parameter: [],
        quelle: 'Ilaris 2, S. 97',
        text: 'Nimmt die Umgebung magisch wahr und erleidet keine Sichtabzüge. Antimagie (etwa Hellsicht trüben mit Magie unterdrücken) kann den Sinn stören; die Schwierigkeit beträgt mindestens 20, bei mächtigen Wesen deutlich mehr.',
    },
    'ilaris:explosion': {
        titel: 'Explosion',
        parameter: ['schaden'],
        quelle: 'Ilaris 2, S. 97',
        text: 'Wird die Kreatur im Kampf vernichtet, verursacht ihre Explosion den angegebenen Schaden mit Nachbrennen. Pro Schritt Abstand entfällt der niedrigste Schadenswürfel.',
    },
    'ilaris:flugfaehig': {
        titel: 'Flugfähig',
        parameter: [],
        quelle: 'Ilaris 2, S. 97',
        text: 'Kann fliegen und kämpft in der Luft und am Boden gleichermaßen gewandt. Die Geschwindigkeiten der Bewegungsarten sind separat angegeben.',
    },
    'ilaris:tarnung': {
        titel: 'Tarnung',
        parameter: [],
        quelle: 'Ilaris 2, S. 98',
        text: 'Passt sich seiner Umgebung an, etwa durch eine Farbänderung. Bei Heimlichkeits-Proben entfällt der Malus für ein fehlendes Versteck.',
    },
    'ilaris:unheilig': {
        titel: 'Unheilig',
        parameter: [],
        quelle: 'Ilaris 2, S. 98',
        text: 'Besonders anfällig gegen bestimmte karmale Wirkungen; deren zusätzliche Wirkungen gegen unheilige Wesen gelten (Ilaris, S. 91).',
    },
    'ilaris:wasserwesen': {
        titel: 'Wasserwesen',
        parameter: [],
        quelle: 'Ilaris 2, S. 98',
        text: 'Erleidet unter Wasser keinerlei Abzüge. An Land kann sich das Wesen kaum oder gar nicht bewegen.',
    },
    'ilaris:amphibisch': {
        titel: 'Amphibisch',
        parameter: [],
        quelle: 'Ilaris 2, S. 98',
        text: 'Kann an Land und im Wasser ungehindert agieren. Die Geschwindigkeiten sind separat angegeben.',
    },
    'ilaris:zusaetzliche-attacke': {
        titel: 'Zusätzliche Attacke',
        parameter: ['stufe'],
        quelle: 'Ilaris 2, S. 98',
        text: 'Kann in seiner Initiativephase I/II/III/IV zusätzliche Aktionen Konflikt für Attacken nutzen, üblicherweise mit unterschiedlichen Gliedmaßen.',
    },
    'ilaris:immunitaet-umstand': {
        titel: 'Immunität',
        parameter: ['gegen'],
        quelle: 'Ilaris 2, S. 99',
        text: 'Die Kreatur ist immun gegen den angegebenen Umstand, zum Beispiel Krankheiten oder Gifte. Für Zauberfertigkeiten und Schadensquellen gelten die jeweiligen Immunitätseigenschaften.',
    },
})

/** Weapon properties that only creature attacks have; not in the weapon-property packs. */
export const KREATUR_WAFFENEIGENSCHAFTEN = Object.freeze({
    Flächenangriff: {
        text: 'Trifft jedes Ziel im angegebenen Bereich. Jedem Ziel steht eine eigene Verteidigung zu. (Ilaris, S. 98.)',
    },
    Mutation: {
        text: 'Verursachte Wunden zeigen widernatürliche, hauptsächlich kosmetische Veränderungen. Heilkunde Wunden (28) kuriert sie; nach einem Monat verheilen sie von selbst. (Ilaris, S. 98.)',
    },
    Erfrieren: {
        text: 'Ab zwei Wunden durch einen einzelnen Angriff muss das Opfer eine KO-Probe (20, I) ablegen; jede weitere Wunde erhöht die Schwierigkeit um 4. Misslingt sie, erleidet das Opfer einen Punkt Erschöpfung. Tritt der Effekt ohne Schaden ein (etwa durch einen Zauber), wird stattdessen eine Konterprobe abgelegt. (Ilaris, S. 98.)',
    },
    Ertränken: {
        text: 'Ab zwei Wunden durch einen einzelnen Angriff muss das Opfer eine GE-Probe (20, I) ablegen; jede weitere Wunde erhöht die Schwierigkeit um 4. Misslingt sie, ist das Opfer bis zu seiner übernächsten Initiativephase handlungsunfähig. Tritt der Effekt ohne Schaden ein (etwa durch einen Zauber), wird stattdessen eine Konterprobe abgelegt. (Ilaris, S. 98.)',
    },
    Fesseln: {
        text: 'Ab zwei Wunden durch einen einzelnen Angriff muss das Opfer eine GE-Probe (20, I) ablegen; jede weitere Wunde erhöht die Schwierigkeit um 4. Misslingt sie, kann sich das Opfer vier Initiativephasen nicht von Ort und Stelle bewegen. Tritt der Effekt ohne Schaden ein (etwa durch einen Zauber), wird stattdessen eine Konterprobe abgelegt. (Ilaris, S. 98.)',
    },
    Nachbrennen: {
        text: 'Ab zwei Wunden durch einen einzelnen Angriff muss das Opfer eine KO-Probe (20, I) ablegen; jede weitere Wunde erhöht die Schwierigkeit um 4. Misslingt sie, geht das Opfer in Flammen auf und erleidet nach vier Initiativephasen einmalig eine Wunde, sofern es nicht gelöscht wird. Tritt der Effekt ohne Schaden ein (etwa durch einen Zauber), wird stattdessen eine Konterprobe abgelegt. (Ilaris, S. 98.)',
    },
    Niederschmettern: {
        text: 'Ab zwei Wunden durch einen einzelnen Angriff muss das Opfer eine KK-Probe (20, I) ablegen; jede weitere Wunde erhöht die Schwierigkeit um 4. Misslingt sie, stürzt das Opfer. Tritt der Effekt ohne Schaden ein (etwa durch einen Zauber), wird stattdessen eine Konterprobe abgelegt. (Ilaris, S. 98.)',
    },
    Zurückstoßen: {
        text: 'Ab zwei Wunden durch einen einzelnen Angriff muss das Opfer eine KK-Probe (20, I) ablegen; jede weitere Wunde erhöht die Schwierigkeit um 4. Misslingt sie, wird das Opfer vier Schritt zurückgeworfen. Tritt der Effekt ohne Schaden ein (etwa durch einen Zauber), wird stattdessen eine Konterprobe abgelegt. (Ilaris, S. 98.)',
    },
})
