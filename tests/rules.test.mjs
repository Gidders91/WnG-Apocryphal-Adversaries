// What particular rules do. Add a test here for each fault found in play.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, test } from "node:test";
import { MODULE, item, items, root, run, runAsync, script, threat, threats } from "./packs.mjs";
import { clearLog, createActor, createFields, createWeapon, createWorld, installFoundry, log, token } from "./world.mjs";

beforeEach(() => {
  installFoundry(createWorld("melee"));
  clearLog();
});

// Offers a dialog option as the system does: is it shown, is it ticked by itself, and what does it change?
function offer(option, { fields, ...args }, context = {}) {
  args = { context: { flags: {} }, fields: createFields(fields), ...args };
  const { hideScript, activateScript } = option.options;
  if (hideScript && run(hideScript, context, args)) return { hidden: true };
  const ticked = Boolean(activateScript && run(activateScript, context, args));
  run(option.script, context, args);
  return { ticked, fields: args.fields, args };
}
const ranged = (...traits) => createWeapon("ranged", "Lasgun", traits);
const targeting = (...actors) => (game.user.targets = new Set(actors.map(token)));

// ---------------------------------------------------------------- Weapon traits

test("Marked is ticked for T'au attackers only, and T'AU EMPIRE uses one up", async () => {
  const setup = [];
  const config = {};
  const onSetup = (hook, callback) => hook === "setup" && setup.push(callback);
  globalThis.Hooks = { on: onSetup, once: onSetup };
  globalThis.game = { wng: { config: new Proxy(config, { get: (all, key) => (all[key] ??= {}) }) } };
  new Function(readFileSync(join(root, "scripts", "TGInitialisation.js"), "utf8"))();
  for (const callback of setup) callback();

  const applied = [];
  const target = { actor: { async applyEffect({ effectData }) { applied.push(...effectData); } } };
  await runAsync(config.traitEffects.markerlight.system.scriptData[0].script, { item: {} }, { result: { isSuccess: true }, targetTokens: [target] });
  const option = applied[0].system.scriptData[0];

  for (const [keyword, aura, ticked, used] of [
    ["T’AU EMPIRE", null, true, true],
    ["T'AU EMPIRE", null, true, true],
    ["T’AU AUXILIARIES", null, true, false],
    ["T’AU AUXILIARIES", "Unifying Influence (Dal’yth)", true, true],
    ["ORK", null, false, false],
  ]) {
    let ended = false;
    const effect = { name: "Marked", delete: () => (ended = true) };
    const actor = createActor("Shooter", { keywords: [keyword] });
    actor.allApplicableEffects = () => (aura ? [{ name: aura }] : []);
    const context = { effect, actor: { effects: [effect] } };
    const result = offer(option, { actor, weapon: ranged() }, context);
    assert.equal(result.ticked, ticked, keyword);
    assert.equal(result.fields.pool, 10);
    run(option.options.submissionScript, context, result.args);
    assert.equal(ended, used, `${keyword} ${aura ?? ""}`);
  }
});

// ---------------------------------------------------------------- Heretic Astartes

test("a Dark Pact goes to the Threat that swears it, and to targeted Legionaries on its side", async () => {
  const champion = threats.flatMap((t) => t.items).find((i) => i.name === "Champion" && i.effects.some((e) => e.name === "Dark Pacts"));
  const swear = script(champion, "Swear a Dark Pact");
  const legion = { keywords: ["HERETIC ASTARTES"] };
  const actor = createActor("Champion", legion);
  const effect = { item: { effects: champion.effects.map((e) => ({ ...e, id: e._id })) } };
  targeting(createActor("Ally", legion), createActor("Enemy", { ...legion, side: 2 }), createActor("Cultist"));

  foundry.applications.api.Dialog.wait = async ({ buttons }) => {
    assert.deepEqual(buttons.map((b) => b.label), ["Blood for the Blood God", "Graceful Killer", "Implacable", "Protected by Fate"]);
    return buttons[2].action;
  };
  await runAsync(swear.script, { actor, effect });
  assert.deepEqual(log, ["Champion gets Dark Pact: Implacable", "Ally gets Dark Pact: Implacable"]);

  clearLog();
  foundry.applications.api.Dialog.wait = async () => null;
  await runAsync(swear.script, { actor, effect });
  assert.deepEqual(log, []);
});

// ---------------------------------------------------------------- Tyranids

test("Warp Field adds its dice and ignores Shock when rolling Determination, and at no other time", () => {
  const field = threat("Neurothrope").items.find((i) => i.name === "Warp Field" && i.type === "talent");
  assert.ok(offer(script(field, "Warp Field"), { context: { flags: {} } }).hidden);
  const rolled = offer(script(field, "Warp Field"), { context: { determination: true, flags: {} } });
  assert.ok(rolled.ticked);
  assert.equal(rolled.fields.pool, 14);
  assert.ok(offer(script(field, "Ignore Shock"), { context: { determination: true, flags: {} } }).fields.ignoreShock);
  const damage = { resilience: {} };
  for (const label of ["Ignore AP", "Determination against Mortal Wounds"]) run(script(field, label).script, {}, damage);
  assert.ok(damage.resilience.invulnerable && damage.mortalDetermination);
});

test("a power that adds a condition and does more leaves its effect on the target", async () => {
  for (const [name, condition, lasts] of [["Gift of Contagion", "poisoned", true], ["Death Frenzy", "frenzied", true], ["Warp Reality", "staggered", false]]) {
    const added = [];
    const result = await runAsync(script(item(name), "Add Condition").script, { actor: { addCondition: async (key) => added.push(key) } });
    assert.deepEqual(added, [condition], name);
    // An effect whose script returns false is not created
    assert.equal(result !== false, lasts, name);
  }
});

// ---------------------------------------------------------------- Orks

test("Mob Rule gives 1 Icon for every 10 Orks in the Mob", () => {
  for (const [mob, icons] of [[0, null], [9, null], [10, 1], [25, 2]]) {
    const actor = createActor("Boyz");
    actor.system.mob.value = mob;
    const result = offer(script(item("Mob Rule", "Slugga Boy")), { actor, context: { resolve: true, flags: {} } });
    if (icons === null) assert.ok(result.hidden, `${mob} Orks`);
    else assert.equal(result.fields.icons, icons, `${mob} Orks`);
  }
});

test("Red Skull Kommandos are faster only while they have a Stealth Score", () => {
  for (const [stealth, speed] of [[0, 6], [4, 8]]) {
    const actor = createActor("Kommando");
    actor.system.combat.stealth = stealth;
    run(script(item("Red Skull Kommandos", "Boss Snikrot")).script, { actor });
    assert.equal(actor.system.combat.speed, speed);
  }
});

// ---------------------------------------------------------------- Astra Militarum: Regimental Doctrines

test("regiment keywords and doctrines link to each other", () => {
  const regiments = items.filter((i) => i.type === "keyword");
  assert.equal(regiments.length, 9);
  const printed = threats.flatMap((t) => t.items).filter((i) => i.type === "keyword" && regiments.some((r) => r.name === i.name));
  assert.equal(printed.length, 22);
  for (const keyword of [...regiments, ...printed]) {
    const [, id, name] = keyword.system.description.match(/Item\.(\w{16})\]\{([^}]+)\}/);
    const doctrine = items.find((i) => i._id === id);
    assert.equal(doctrine.name, name);
    assert.equal(keyword.system.group, "REGIMENT");
    assert.equal(keyword.effects[0].name, `Regimental Doctrine [${name}]`);
    assert.ok(doctrine.system.description.includes(regiments.find((r) => r.name === keyword.name)._id));
  }
});

test("adding a regiment keyword offers its doctrine once", async () => {
  const krieg = item("KRIEG");
  const context = (answer) => ({ item: krieg, actor: createActor("Trooper"), effect: { specifier: "Cult of Sacrifice" }, script: { dialog: async () => answer, notification() {} } });
  await runAsync(script(krieg, "Offer Its Doctrine").script, context(false));
  assert.deepEqual(log, []);
  await runAsync(script(krieg, "Offer Its Doctrine").script, context(true));
  assert.deepEqual(log, ["Trooper gets item uuid.Cult of Sacrifice"]);

  clearLog();
  const already = context(true);
  already.actor.items.getName = () => ({ name: "Cult of Sacrifice" });
  await runAsync(script(krieg, "Offer Its Doctrine").script, already);
  await runAsync(script(krieg, "Add Its Doctrine").script, already);
  assert.deepEqual(log, []);
});

test("Born Soldiers inflicts at least 1 damage when a 6 was rolled", () => {
  for (const [name, wounds, shock, result, expected] of [["nothing, a 6", 0, 0, 6, 1], ["nothing, no 6", 0, 0, 5, 0], ["2 Wounds", 2, 0, 6, 2], ["1 Shock", 0, 1, 6, 0]]) {
    const args = { wounds, shock, mortal: 0, test: { weapon: { isRanged: true }, result: { dice: [{ result }] } } };
    run(script(item("Born Soldiers"), "Minimum Damage").script, {}, args);
    assert.equal(args.wounds, expected, name);
  }
});

test("Born Soldiers doubles an Officer's aura, however often the sheet is prepared", () => {
  const area = { radius: "6" };
  const aura = { flags: { [MODULE]: { automation: "LeadersPresence" } }, _source: { system: { transferData: { area: { ...area } } } }, system: { transferData: { area } } };
  const actor = createActor("Officer", { keywords: ["CADIAN", "OFFICER"] });
  actor.items = { contents: [{ effects: { contents: [aura] } }] };
  const officers = script(item("Born Soldiers"), "Officers").script;
  run(officers, { actor });
  assert.equal(actor.system.combat.resolve.bonus, 1);
  assert.equal(actor.system.combat.conviction.bonus, 1);
  run(officers, { actor });
  assert.equal(area.radius, "12");
});

test("Rapid Fire doctrines add its rating at the ranges they allow", () => {
  const rapid = ranged({ name: "rapidFire", rating: "2" });
  const shooters = script(item("Disciplined Shooters"));
  assert.ok(offer(shooters, { weapon: rapid, fields: { range: "medium" } }).ticked);
  assert.ok(!offer(shooters, { weapon: rapid, fields: { range: "short" } }).ticked);
  assert.ok(offer(shooters, { weapon: ranged() }).hidden);
  assert.equal(offer(shooters, { weapon: rapid, fields: { range: "medium" } }).fields.ed.value, 5);

  const drill = script(item("Parade Drill"));
  assert.ok(offer(drill, { weapon: rapid, fields: { range: "long", aim: true } }).ticked);
  assert.ok(!offer(drill, { weapon: rapid, fields: { range: "long" } }).ticked);
  assert.ok(offer(drill, { weapon: createWeapon("ranged", "Boltgun", [{ name: "rapidFire", rating: "2" }]) }).hidden);
});

test("Trophy Hunters and Monster Hunters know a monster or vehicle", () => {
  const monster = createActor("Carnifex");
  monster.items = [{ name: "Monstrous Creature" }];
  const targets = [["vehicle", createActor("Tank", { type: "vehicle" }), true, false], ["MONSTER", createActor("Tervigon", { keywords: ["MONSTER"] }), true, true], ["talent", monster, true, true], ["Ork", createActor("Ork"), false, false], ["nobody", undefined, false, false]];
  for (const [name, target, trophy, hunted] of targets) {
    assert.equal(offer(script(item("Trophy Hunters")), { weapon: ranged(), target }).ticked, trophy, name);
    assert.equal(offer(script(item("Monster Hunters")), { weapon: ranged("heavy"), target }).ticked, hunted, name);
  }
});

test("doctrines that change weapons change the right ones", () => {
  const change = (doctrine, weapon) => {
    run(script(item(doctrine)).script, { actor: createActor("Trooper") }, { item: weapon });
    return weapon.system;
  };
  assert.deepEqual(change("Heirloom Weapons", ranged()).range, { short: 14, medium: 28, long: 42 });
  assert.deepEqual(change("Spotter Details", ranged("heavy")).range, { short: 15, medium: 30, long: 45 });
  assert.deepEqual(change("Spotter Details", ranged()).range, { short: 12, medium: 24, long: 36 });
  assert.ok(change("Fire From the Hip", ranged("rapidFire")).traits.has("assault"));
  assert.ok(!change("Fire From the Hip", ranged("rapidFire", "heavy")).traits.has("assault"));
  assert.equal(change("Gunnery Experts", ranged("blast")).attack.bonus, 2);
  assert.equal(change("Gunnery Experts", ranged()).attack.bonus, 0);
});

test("Industrial Efficiency ignores AP -1 and no other", () => {
  for (const [ap, less] of [[0, 0], [1, 1], [2, 0]]) {
    const args = { ap, modifiers: { ap: [] } };
    run(script(item("Industrial Efficiency")).script, { effect: {} }, args);
    assert.equal(args.modifiers.ap.length, less, `AP -${ap}`);
  }
});

test("Lords' Approval needs an Officer of the same regiment within 9m", () => {
  const soldier = (regiment, officer, x, side = 1) => {
    const actor = createActor(regiment, { keywords: officer ? ["OFFICER"] : [], side });
    actor.sharesKeywordGroup = (other) => other.name === regiment;
    return { actor, document: { x } };
  };
  canvas.grid.measurePath = ([a, b]) => ({ distance: Math.abs(a.x - b.x) });
  for (const [name, other, near] of [["9m", soldier("KRIEG", true, 9), true], ["10m", soldier("KRIEG", true, 10), false], ["another regiment", soldier("CADIAN", true, 3), false], ["a trooper", soldier("KRIEG", false, 3), false], ["an enemy", soldier("KRIEG", true, 3, 2), false]]) {
    const { actor } = soldier("KRIEG", false, 0);
    canvas.tokens.placeables = [other];
    assert.equal(offer(script(item("Lords’ Approval")), { actor, weapon: createWeapon("melee") }).ticked, near, name);
  }
});
