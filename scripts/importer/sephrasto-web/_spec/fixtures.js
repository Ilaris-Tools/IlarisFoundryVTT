import fs from 'fs'
import path from 'path'

const directory = path.join(__dirname, 'fixtures')

/** The schema-5 manifest as sephrasto.de serves it, freshly parsed per call. */
export function rawManifest() {
    return JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'))
}

/** A fixture file's text. */
export function fixtureText(name) {
    return fs.readFileSync(path.join(directory, name), 'utf8')
}

export const IDS = {
    test: '11111111-1111-4111-8111-111111111111',
    alrik: '22222222-2222-4222-8222-222222222222',
    kreatur: '33333333-3333-4333-8333-333333333333',
    fahrzeug: '44444444-4444-4444-8444-444444444444',
    krokodilRef: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
}

export const MANIFEST_URL = 'https://sephrasto.de/api/sammlungs-link/testtoken/manifest.json'
