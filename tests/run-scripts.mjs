// Runs every script in the packs in the stand-in world, and says what each one did.
//
//   npm run report     writes tests/report.txt. Compare it before and after a change
//                      Also writes tests/expected.json, which tests/live.js compares with Foundry
import { realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { calculate, calculateVehicle, tierDice } from "../tools/stats.mjs";
import { MODULE, items, runAsync, threat, threats } from "./packs.mjs";
import { clearLog, createArgs, createContext, createTraits, createWorld, installFoundry, log } from "./world.mjs";

export const DIALOGS = ["melee", "ranged", "vehicle", "power", "resolve", "conviction", "determination", "skill", "attribute", "strength", "intimidation", "awareness", "pilot"];

// Many threats share a rule, so run each of its forms once
export function everyEffect() {
  const seen = new Map();
  for (const owner of [...threats, ...items]) {
    for (const item of owner.items ?? [owner]) {
      for (const effect of item.effects ?? []) {
        const rule = effect.flags?.[MODULE]?.automation;
        const form = [rule, effect.name.replace(/\[\d+\]/, ""), ...effect.system.scriptData.map((s) => s.label + s.trigger)].join("|");
        if (rule && !seen.has(form)) seen.set(form, { rule, effect, item });
      }
    }
  }
  return seen.values();
}

export function flatten(object, path = "", found = {}) {
  for (const [key, value] of Object.entries(object ?? {})) {
    if (value && typeof value === "object" && !(value instanceof Set) && !value.uuid) flatten(value, `${path}${key}.`, found);
    else if (typeof value !== "function") found[path + key] = value;
  }
  return found;
}
export const changes = (before, after) => Object.keys(after).filter((k) => before[k] !== after[k]).map((k) => `${k}: ${before[k]} -> ${after[k]}`);

// The world, "this" and "args" for one script
export function setUp(script, effect, item, kind) {
  const world = createWorld(kind);
  installFoundry(world);
  if (kind === "skill") game.combat.round = 1;

  // Dialog and test scripts belong to the attacker, unless they are the target's ("targeter")
  const attacking = (script.trigger === "dialog" && !script.options?.targeter) || /roll|compute|preApply|applyDamage/i.test(script.trigger);
  const actor = attacking ? world.attacker : world.target;
  const own = world.weapon ?? { name: item.name, type: item.type, actor, system: { ...item.system, traits: createTraits(item.system.traits ?? []) } };
  own.id = item._id;
  own.update = async (changes) => { log.push(`item update ${JSON.stringify(changes)}`); };
  own.effects = (item.effects ?? []).map((e) => ({ ...e, id: e._id, async update() {}, convertToApplied: () => e }));

  const context = createContext(effect, own, actor, world.source, script);
  if (effect.system.transferData.type === "document") actor.appliedEffects = [effect];
  const args = createArgs(script.trigger, kind, world);
  const state = () => flatten({ fields: args.fields, damage: { wounds: args.wounds, shock: args.shock, mortal: args.mortal, update: args.updateObj, modifiers: args.modifiers }, actor: actor.system, item: args.item?.system });
  return { world, context, args, state };
}

async function runOne(script, effect, item, kind) {
  const { context, args, state } = setUp(script, effect, item, kind);
  const { hideScript, activateScript, submissionScript } = script.options ?? {};

  clearLog();
  if (hideScript && (await runAsync(hideScript, context, args))) return null;
  const ticked = activateScript && (await runAsync(activateScript, context, args));
  const before = state();
  await runAsync(script.script, context, args);
  await new Promise((resolve) => setImmediate(resolve)); // lets anything the script did not wait for finish
  const done = changes(before, state());
  if (submissionScript) await runAsync(submissionScript, context, args);
  if (done.some((change) => /NaN|-> undefined/.test(change))) throw new Error(`bad value: ${done}`);
  return [script.trigger === "dialog" ? (ticked ? "ticked" : "offered") : "", ...done, ...log].filter(Boolean).join("; ");
}

export async function runScripts() {
  const report = [];
  const errors = [];
  for (const { rule, effect, item } of everyEffect()) {
    for (const script of effect.system.scriptData) {
      const title = `${rule} / ${script.label} [${script.trigger}]`;
      const lines = new Set();
      for (const kind of script.trigger === "dialog" ? DIALOGS : ["melee", "ranged"]) {
        try {
          const did = await runOne(script, effect, item, kind);
          if (did !== null) lines.add(`  ${kind}: ${did || "nothing"}`);
        } catch (error) {
          errors.push(`${title} on ${item.name}, ${kind}: ${error.message}`);
        }
      }
      report.push([title, ...(lines.size ? lines : ["  never offered in the stand-in world"])].join("\n"));
    }
  }
  return { report, errors };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { report, errors } = await runScripts();
  writeFileSync(new URL("report.txt", import.meta.url), report.join("\n"));
  const count = (pack) => pack.filter((entry) => !entry._key.startsWith("!folders")).length;
  const crew = threat("Ethereal Guard"); // has no rules of its own that change a test
  const expected = {
    packs: { "apocryphal-adversaries-threats": count(threats), "apocryphal-adversaries-items": count(items) },
    threats: Object.fromEntries(threats.filter((t) => t.type === "threat").map((t) => [t._id, { ...calculate(t), tierDice: tierDice(t) }])),
    crew: crew._id,
    vehicles: Object.fromEntries(threats.filter((t) => t.type === "vehicle").map((t) => [t._id, calculateVehicle(t, crew)])),
  };
  writeFileSync(new URL("expected.json", import.meta.url), JSON.stringify(expected));
  console.log(`${report.length} scripts run, ${errors.length} errors. See tests/report.txt`);
  for (const error of errors) console.error(`  - ${error}`);
}
