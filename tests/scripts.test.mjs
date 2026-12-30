// Every script in the packs compiles, exists, and runs without an error.
import assert from "node:assert/strict";
import { test } from "node:test";
import { code, items, library, threats } from "./packs.mjs";
import { runScripts } from "./run-scripts.mjs";

// The system runs these without waiting for them, so they cannot use "await"
const SYNCHRONOUS = /^(dialog|prepare|prePrepare)/;

const effects = [...threats, ...items].flatMap((owner) => (owner.items ?? [owner]).flatMap((i) => i.effects ?? []));
const parts = effects.flatMap((effect) => [
  { effect, body: effect.system.transferData.filter, waits: false },
  ...(effect.system.scriptData ?? []).flatMap((s) => [
    { effect, body: s.script, waits: !SYNCHRONOUS.test(s.trigger) },
    { effect, body: s.options?.hideScript, waits: false },
    { effect, body: s.options?.activateScript, waits: false },
    { effect, body: s.options?.submissionScript, waits: false },
  ]),
]).filter((part) => part.body);

test("every script compiles", () => {
  const AsyncFunction = (async () => {}).constructor;
  for (const { effect, body, waits } of parts) {
    assert.doesNotThrow(() => new (waits ? AsyncFunction : Function)("args", code(body)), `${effect.name}: ${body}`);
  }
});

test("the library holds the scripts the effects use, and no others", () => {
  const used = new Set(parts.map((part) => part.body.match(/^\[Script\.(\w{16})\]$/)?.[1]).filter(Boolean));
  assert.deepEqual(Object.keys(library).filter((id) => !used.has(id)), []);
});

test("every script runs in the stand-in world", async () => {
  const { errors } = await runScripts();
  assert.deepEqual(errors, []);
});
