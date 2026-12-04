import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
    explicitPidPresent,
    matchesExplicitFoundryPid,
    parseWindowsListeners,
} from '../foundry-lifecycle.mjs'

test('finds IPv4 and IPv6 listeners on the exact local port', () => {
    const output = `
  Proto  Local Address          Foreign Address        State           PID
  TCP    0.0.0.0:30000          0.0.0.0:0              LISTENING       1234
  TCP    [::]:30000             [::]:0                 LISTENING       5678
  TCP    [::]:300001            [::]:0                 LISTENING       1111
  TCP    127.0.0.1:40000        127.0.0.1:30000        ESTABLISHED     2222
  UDP    [::]:30000             *:*                                    3333
`
    assert.deepEqual(parseWindowsListeners(output, 30000), [1234, 5678])
})

test('recognizes the localized Windows listening state', () => {
    assert.deepEqual(parseWindowsListeners(' TCP [::]:30000 [::]:0 ABHÖREN 42', 30000), [42])
})

test('checks explicit PID shutdown without treating PowerShell empty objects as processes', () => {
    assert.equal(explicitPidPresent({ hasProcess: false, process: {} }, 42), false)
    assert.equal(explicitPidPresent({ hasProcess: true, process: { ProcessId: 42 } }, 42), true)
    assert.throws(() => explicitPidPresent({}, 42))
    assert.throws(() => explicitPidPresent({ hasProcess: true, process: {} }, 42))
})

test('explicit PID requires the configured Foundry process and its exact TCP binding', () => {
    const options = { pid: 26200, port: 30000, world: 'ilaris-e2e-world-v14363-r1' }
    const process = {
        ProcessId: 26200,
        Name: 'node.exe',
        CommandLine:
            'node "C:\\Program Files\\Foundry Virtual Tabletop\\resources\\app\\main.js" --port=30000 --world=ilaris-e2e-world-v14363-r1 --noupnp',
    }
    const connection = {
        OwningProcess: 26200,
        LocalPort: 30000,
        LocalAddress: '::',
        RemoteAddress: '::',
        RemotePort: 0,
    }
    const matches = (processOverride = {}, connectionOverride = {}) =>
        matchesExplicitFoundryPid(
            {
                process: { ...process, ...processOverride },
                connections: [{ ...connection, ...connectionOverride }],
            },
            options,
        )
    assert.equal(matches(), true)
    assert.equal(matches({ Name: 'other.exe' }), false)
    assert.equal(
        matches({ CommandLine: process.CommandLine.replace('main.js', 'other.js') }),
        false,
    )
    assert.equal(
        matches({
            CommandLine: process.CommandLine.replace(
                '--world=ilaris-e2e-world-v14363-r1',
                '--world=other',
            ),
        }),
        false,
    )
    assert.equal(
        matches({ CommandLine: process.CommandLine.replace('--port=30000', '--port=30001') }),
        false,
    )
    assert.equal(matches({}, { LocalPort: 30001 }), false)
    assert.equal(matches({}, { RemotePort: 123 }), false)
    assert.equal(matches({}, { OwningProcess: 1 }), false)
})
