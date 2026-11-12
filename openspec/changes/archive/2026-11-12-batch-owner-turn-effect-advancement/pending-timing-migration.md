# Pending timing migration procedure

This is a manual, GM-only procedure. Do not run it automatically on world load. First stop other edits and make a complete world backup. Run on a disposable isolated world first and confirm the checks below before applying it to any other world. Never edit LevelDB directly. The v14 [Document API](https://foundryvtt.com/api/v14/modules/foundry.documents.html) documents `_replace` for explicit replacement; `diff: false` prevents the normalized source from suppressing the replacement. An isolated test showed the old timing schema reinserts fields after deletion, and the new schema hides them before they are removed from storage. A single-effect isolated test confirmed that replacing the timing object after schema removal removed the stored keys, while an untouched control retained them.

In the browser console of the intended world, import the helper and collect world Actor, Actor-owned Item, world Item, and unlinked Token Actor effects. Linked Token Actors are already covered by world Actors. This deliberately excludes compendiums.

```js
const migration = await import('/systems/Ilaris/scripts/effects/migrate-pending-timing.js')
const actors = [...game.actors]
for (const scene of game.scenes) {
    for (const token of scene.tokens) {
        if (!token.actorLink && token.actor) actors.push(token.actor)
    }
}
const effects = [
    ...actors.flatMap((actor) => [
        ...actor.effects,
        ...actor.items.flatMap((item) => [...item.effects]),
    ]),
    ...game.items.flatMap((item) => [...item.effects]),
]
let backup = migration.inventoryPendingTiming(effects)
console.log(
    'Effects requiring cleanup:',
    backup.length,
    backup.map((entry) => entry.uuid),
)
saveDataToFile(JSON.stringify(backup, null, 2), 'application/json', 'pending-timing-backup.json')
```

Store the downloaded backup privately outside the repository, check its count and UUIDs against the intended inventory, and retain it together with the full world backup. If the inventory looks wrong or anyone has edited the world, stop and repeat the inventory and backup. Deploy the new schema, restart the isolated world, and recreate only `migration`, `actors`, and `effects` using the collection code above. Load the saved JSON backup using a browser file picker and retain its original entries:

```js
const picker = document.createElement('input')
picker.type = 'file'
picker.accept = '.json,application/json'
picker.onchange = async () => {
    window.pendingTimingBackup = JSON.parse(await picker.files[0].text())
    console.log('Loaded backup entries:', window.pendingTimingBackup.length)
}
picker.click()
```

After selecting the saved file and verifying its count and UUIDs, the helper compares each current source against that backup after excluding the two obsolete fields and update audit metadata; it refuses all writes if any target is missing or differs. Then run:

```js
await migration.migratePendingTiming(effects, window.pendingTimingBackup)
console.log('Normalized inventory:', migration.inventoryPendingTiming(effects))
```

The helper checks each document again before writing and stops at the first mismatch or failed post-write comparison. A failure can leave earlier documents migrated; stop and inspect rather than rerunning blindly. Compare every backed-up source with its current `toObject()` after excluding only the two obsolete fields and Foundry's update audit fields (`_stats.modifiedTime`, `_stats.lastModifiedBy`, and `_stats.systemVersion`), then reload the isolated world and repeat the comparison. An empty normalized inventory is not proof of stored deletion. Verify persistence on a stopped, read-only copy of the isolated world's database, and verify representative effect timing in combat. Check that new effects omit the obsolete fields. Rollback uses the full world backup together with the prior code/schema revision; do not restore unrelated fields from stale effect snapshots over later user edits.

## Isolated verification

The isolated test backed up 22 effects under the old schema. After removing the schema fields and restarting the isolated world, all 22 targeted Document API updates succeeded. The post-reload normalized-source comparison found no unrelated differences. A read-only copy of the stopped isolated world's database contained all 22 effects with neither obsolete field. E2E-063 also passed with the new schema. No active development world was migrated by this verification.
