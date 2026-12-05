---
name: ilaris-pre-effect-authoring
description: Design or review Ilaris Pre-Effects for spells, liturgies, and maneuvers, including manual boundaries and supported automation.
---

Use this skill when turning an Ilaris rule text into Pre-Effects or reviewing an existing proposal. Read the versioned [authoring patterns](../../../scripts/effects/utils/pre-effect-authoring-knowledge.js) for the relevant Item type and rule cues. The same source supplies the generator's bounded examples. Its examples guide authoring; production validation decides which data the system accepts.

1. Separate narrative text from mechanical effects. Identify the trigger, recipient, duration, resistance, and outcome of each rule clause. Keep independent clauses independent, especially immediate damage and a separate resistance test.
2. Match each mechanical clause to a pattern and inspect the current system implementation, Item schema, configured catalogs, and existing Items. Use configured Fertigkeit–Talent pairs, regardless of what an Actor has purchased.
3. Produce only supported, meaningful Pre-Effects. State concrete manual remainders for partly supported rules. Never silently substitute another target or attach a resistance test to the wrong effect merely to make a proposal valid.
4. Check the result with the production proposal validator and relevant tests. For an existing Item, use the GM review and accept flow; do not overwrite other Item fields as a side effect.
