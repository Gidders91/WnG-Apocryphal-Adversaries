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

// ---------------------------------------------------------------- The Blood Tithe

test("the effects of The Blood Tithe change what they print, and only that", async () => {
  const world = createWorld("melee");
  const changes = (name, args, label = name) => offer(script(item(name), label), { actor: world.attacker, ...args });
  const [melee, shooting] = [{ weapon: createWeapon("melee", "Chainaxe") }, { weapon: ranged() }];
  const before = createFields();
  assert.equal(changes("Warp Blades", melee).fields.ap.value, before.ap.value - 1);
  assert.equal(changes("Savage Guidance", melee).fields.pool, before.pool + 2);
  for (const name of ["Warp Blades", "Savage Guidance"]) assert.deepEqual([changes(name, melee).ticked, changes(name, shooting).hidden], [true, true], name);
  assert.equal(changes("Spiteful Nullification", { skill: "psychicMastery" }).fields.difficulty, before.difficulty + 2);
  assert.ok(changes("Spiteful Nullification", melee).hidden);

  const carnage = script(item("Total Carnage"), "Minimum 1 Wound").script;
  const wounds = (kind, dice, given = 0, determination = null) => {
    const args = { wounds: given, report: { determination }, test: { weapon: createWeapon(kind, "Weapon"), result: { dice: dice.map((result) => ({ result })) } } };
    run(carnage, {}, args);
    return args.wounds;
  };
  assert.deepEqual([wounds("melee", [2, 6]), wounds("melee", [2, 5]), wounds("ranged", [6]), wounds("melee", [6], 4), wounds("melee", [6], 0, {})], [1, 0, 0, 4, 0]);
});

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

test("a Dark Pact lasts until the next turn of the Threat that swore it, and Implacable until that turn ends", async () => {
  const champion = item("Dark Pacts");
  const pacts = champion.effects.filter((e) => e.name.startsWith("Dark Pact: "));
  assert.equal(pacts.length, 4);
  for (const effect of champion.effects.filter((e) => /^Dark Pact/.test(e.name))) assert.match(effect.description ?? "", /Threat/, `${effect.name} prints its text`);
  for (const pact of pacts) {
    assert.ok(!pact.system.scriptData.some((s) => s.trigger === "endTurn"), pact.name);
    const end = pact.system.scriptData.find((s) => s.trigger === "updateCombat");
    const implacable = pact.name === "Dark Pact: Implacable";
    const flags = {};
    let deleted = false;
    const effect = {
      sourceActor: { uuid: "Actor.Champion" }, delete: async () => (deleted = true),
      getFlag: (scope, key) => flags[key], setFlag: async (scope, key, value) => (flags[key] = value),
    };
    // Sworn in the Champion's turn. Then an ally acts, a new round starts, the Champion acts, and the ally again
    for (const [uuid, ended] of [["Actor.Ally", false], [undefined, false], ["Actor.Champion", !implacable], ["Actor.Ally", true]]) {
      await runAsync(end.script, { effect }, { combat: { combatant: uuid && { actor: { uuid } } } });
      assert.equal(deleted, ended, `${pact.name}: ${uuid}`);
    }
  }
});

// Ruled on 1 January 2027: a Pact is individual. Command the Damned and Exalted Pact print a shared boon, which the GM gives by hand
test("a Dark Pact goes to the Threat that swears it, and to nobody else", async () => {
  const champion = item("Dark Pacts");
  const swear = script(champion, "Swear a Dark Pact");
  const legion = { keywords: ["HERETIC ASTARTES"] };
  const actor = createActor("Champion", legion);
  const effect = { item: { effects: champion.effects.map((e) => ({ ...e, id: e._id })) } };
  targeting(createActor("Ally", legion), createActor("Enemy", { ...legion, side: 2 }), createActor("Cultist"));

  foundry.applications.api.Dialog.wait = async ({ buttons }) => {
    assert.deepEqual(buttons.map((b) => b.label), ["Blood for the Blood God", "Graceful Killer", "Implacable", "Protected by Fate"]);
    return buttons[2].action;
  };
  for (const pact of champion.effects.filter((e) => e.name.startsWith("Dark Pact: "))) {
    const { type, selfOnly } = pact.system.transferData;
    assert.deepEqual([type, selfOnly], ["target", true], `${pact.name} cannot be given to a target`);
  }
  for (const ability of ["Champion", "Command the Damned", "Exalted Pact"]) {
    clearLog();
    actor.items = { find: (wanted) => [{ name: ability }].find(wanted) };
    await runAsync(swear.script, { actor, effect });
    assert.deepEqual(log, ["Champion gets Dark Pact: Implacable"], ability);
  }
  const sharing = threats.filter((t) => t.items?.some((i) => /Command the Damned|Exalted Pact/.test(i.name))).map((t) => t.name);
  assert.deepEqual(sharing.sort(), ["Exalted Champion", "Legionary Aspiring Champion"]);

  clearLog();
  foundry.applications.api.Dialog.wait = async () => null;
  await runAsync(swear.script, { actor, effect });
  assert.deepEqual(log, []);
});

// ---------------------------------------------------------------- Legions

const legion = (name) => items.find((i) => i.name.startsWith(name) && / \[.+\]$/.test(i.name));

test("the traits and relics of the other Legions are here, as the types the system uses", () => {
  const band = /\[(Black Legion|Word Bearers|Night Lords|Iron Warriors|Alpha Legion|Red Corsairs|Creations of Bile|Brazen Beasts|Crimson Slaughter|The Flawless Host|The Purge|The Scourged)\]$/;
  const count = {};
  for (const { type } of items.filter((i) => band.test(i.name))) count[type] = (count[type] ?? 0) + 1;
  assert.deepEqual(count, { talent: 41, gear: 22, weapon: 15, armour: 3, ammo: 2, weaponUpgrade: 1 });
  const traits = (name) => legion(name).system.traits.map((t) => [t.name, t.rating].filter(Boolean).join(" "));
  assert.deepEqual(traits("Loyalty’s Reward"), ["bane IMPERIUM", "mortal 1"]);
  assert.deepEqual(traits("Hydra’s Teeth"), ["careful", "rending 2", "warpWeapons"]);
  assert.deepEqual(traits("Crown of the Blasphemer"), ["powerField"]);
});

test("special ammo changes the shot, whatever weapon fires it", () => {
  const target = createActor("Target");
  target.system.combat.defence.total = 5;
  const weapon = createWeapon("ranged", "Boltgun");
  weapon.system.damage.ap.base = -3;
  // The dialog adds the weapon's own AP after the scripts
  const shot = offer(script(legion("Hydra’s Teeth")), { weapon, target, fields: { difficulty: 7 } });
  assert.deepEqual([shot.fields.difficulty, shot.fields.damage, shot.fields.ed.value], [3, 4, 2]); // Defence 1, and +2 for a Multi-Attack
  const bolt = offer(script(legion("Hyper-Growth Bolts"), "Hyper-Growth Bolts (1 Ruin)"), { weapon, target });
  assert.deepEqual([bolt.fields.ed.value, bolt.fields.ap.value - 3], [4, -1]);
});

test("an additional *4 AR does not stack with armour", () => {
  for (const [worn, armour, total] of [[3, 4, 10], [5, 5, 11], [0, 4, 10]]) {
    const actor = createActor("Champion");
    Object.assign(actor.system.combat.resilience, { armour: worn, total: 6 + worn });
    run(script(legion("Exalted Possession"), "Additional *4 AR").script, { actor });
    const { resilience } = actor.system.combat;
    assert.deepEqual([resilience.armour, resilience.total, resilience.invulnerable], [armour, total, true]);
  }
});

test("The Voice of Lorgar widens auras that help allies, however often the sheet is prepared", () => {
  const aura = (owner) => {
    const effect = structuredClone(item(owner).effects[0]);
    return { ...effect, _source: structuredClone(effect) };
  };
  const [ally, enemy] = [aura("Eternal Vendetta"), aura("Lord of Terror")];
  const actor = { items: { contents: [{ effects: { contents: [ally, enemy] } }] } };
  for (let i = 0; i < 2; i++) run(script(legion("The Voice of Lorgar"), "Auras +3m").script, { actor });
  assert.deepEqual([ally, enemy].map((e) => e.system.transferData.area.radius), ["9", "6"]);
});

test("the Sightless Helm removes penalties and keeps a lower DN", () => {
  const helm = script(legion("Sightless Helm"), "No DN Penalties");
  const target = createActor("Target");
  target.system.combat.defence.total = 4;
  assert.equal(offer(helm, { weapon: ranged(), target, fields: { difficulty: 8 } }).fields.difficulty, 4);
  assert.equal(offer(helm, { weapon: ranged(), target, fields: { difficulty: 2 } }).fields.difficulty, 2);
  assert.equal(offer(helm, { weapon: ranged({ name: "blast", rating: 4 }), target, fields: { difficulty: 5 } }).fields.difficulty, 3);
});

test("rules that limit ED or AP count what the weapon itself has", () => {
  const target = createActor("Target");
  const attack = (ed, ap, kind = "ranged") => {
    const weapon = createWeapon(kind, "Weapon");
    weapon.system.damage.ed.base = ed;
    weapon.system.damage.ap.base = ap;
    return weapon;
  };
  // The rule, its label, the weapon, and the ED and AP that the finished dialog shows
  const find = (name) => [...items, ...threats.flatMap((t) => t.items ?? [])].find((i) => i.name.endsWith(name) && i.effects?.length);
  for (const [name, label, weapon, ed, ap] of [
    ["Diaphanous Panoply", undefined, attack(5, -1), 3, -1],
    ["Paradox of Duality", undefined, attack(5, 0), 2, 0], // Tier 3
    ["Paradox of Duality", undefined, attack(2, 0), 1, 0],
    ["Counterfire Defence System", undefined, attack(4, 0), 1, 0],
    ["Void Armour", undefined, attack(1, -2), 1, -1],
    ["Void Armour", undefined, attack(1, 0), 1, 0],
    ["Mystical Unforging", "Mystical Unforging", attack(1, -4), 1, 0],
    ["Penumbral Curse", "Penumbral Curse", attack(1, -2, "melee"), 1, -1],
    ["Omen of Potency", "AP -4", attack(1, -1, "melee"), 1, -4],
    ["Omen of Potency", "AP -4", attack(1, -5, "melee"), 1, -5],
  ]) {
    const { fields } = offer(script(find(name), label), { weapon, target });
    assert.deepEqual([fields.ed.value + weapon.system.damage.ed.base, fields.ap.value + weapon.system.damage.ap.base], [ed, ap], name);
  }
});

// ---------------------------------------------------------------- Tyranids

test("Space Marine Implants add a die to Resolve tests by themselves, and to no other test", () => {
  const astartes = threats.filter((t) => t.items.some((i) => i.type === "talent" && i.name === "Space Marine Implants"));
  assert.equal(astartes.length, 56);
  for (const { name, items: owned, system } of astartes) {
    const implants = script(owned.find((i) => i.name === "Space Marine Implants"), "Space Marine Implants");
    const fear = offer(implants, { fields: { pool: 4 }, context: { resolve: true, fear: true, flags: {} } });
    assert.ok(fear.ticked, name);
    assert.equal(fear.fields.pool, 5, name);
    for (const context of [{ conviction: true }, { determination: true }, {}]) assert.ok(offer(implants, { context: { ...context, flags: {} } }).hidden, name);
    assert.equal(system.combat.resolve.bonus, 0, `${name}: a hidden bonus`);
  }
});

test("an ally may use a leader's Resolve, with the +1 that implants give", () => {
  const lent = item("Demagogue", "Dark Apostle").effects.flatMap((e) => e.system.scriptData).find((s) => /Resolve/.test(s.label));
  const someone = (resolve, implants) => ({ system: { combat: { resolve: { total: resolve } } }, itemTypes: { talent: implants ? [{ name: "Space Marine Implants" }] : [] }, getScripts: () => [] });
  const effect = { sourceActor: someone(6, true) };
  const lender = (ally) => ({ effect, script: { label: lent.label }, actor: { ...ally, getScripts: () => [{ label: lent.label, effect }] } });
  const pool = (ally) => offer(lent, { actor: ally, flags: {}, fields: { pool: ally.system.combat.resolve.total }, context: { resolve: true, flags: {} } }, lender(ally)).fields.pool;
  assert.equal(pool(someone(3, false)), 7);
  assert.equal(pool(someone(3, true)), 6); // and 1 more from the ally's own implants
  assert.equal(pool(someone(9, false)), 9);
});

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
    const speedy = script(item("Red Skull Kommandos", "Boss Snikrot"));
    const effect = { name: "Red Skull Kommandos", system: { scriptData: [speedy] } };
    actor.allApplicableEffects = () => [effect];
    run(speedy.script, { actor, effect, script: speedy });
    assert.equal(actor.system.combat.speed, speed);
  }
});

// ---------------------------------------------------------------- Astra Militarum: Regimental Doctrines

test("regiment keywords and doctrines link to each other", () => {
  const regiments = items.filter((i) => i.type === "keyword" && i.system.group === "REGIMENT");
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

test("the choice of a regiment offers the regiments, and no other keyword", async () => {
  const [pack, dialog] = [game.packs.get, ItemDialog.create];
  let offered;
  // Foundry's index has the group only if the script asks for it
  game.packs.get = () => ({ index: items, getIndex: async ({ fields = [] } = {}) => items.map((i) => ({ name: i.name, type: i.type, system: fields.includes("system.group") ? { group: i.system.group } : undefined })) });
  ItemDialog.create = async (choices) => { offered = choices.map((i) => i.name); return []; };
  try { await runAsync(script(item("[REGIMENT]", "Castellan"), "Choose a Regiment").script, { actor: createActor("Trooper") }); }
  finally { game.packs.get = pack; ItemDialog.create = dialog; }
  assert.deepEqual(offered.sort(), ["ARMAGEDDON", "CADIAN", "CATACHAN", "ELYSIAN", "KRIEG", "MORDIAN", "TALLARN", "VALHALLAN", "VOSTROYAN"]);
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
  assert.equal(offer(shooters, { weapon: rapid, fields: { range: "medium" } }).fields.ed.value, 2);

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

// ---------------------------------------------------------------- Rules printed on wargear

// What the attacker's and the target's scripts do to the damage. "roll" is what the ED showed
const damaging = (target, roll = []) => ({
  wounds: 0, shock: 0, mortal: 0, ap: 0, actor: target, allowDetermination: true, test: { context: { flags: {} }, result: {} },
  damageRoll: { result: { dice: roll.map((result) => ({ result })) } }, modifiers: { ap: [], mortal: [], wounds: [], shock: [], damage: [], resilience: [] },
});

test("Dual Pistols and the like reduce the penalty of a Multi-Attack only", () => {
  for (const [name, owner, less] of [["Hot-Shot Laspistols (paired)", "Aquilon Gunfighter", 2], ["Dissecting Claws", "Fiend of Slaanesh", 2], ["Slaughter & Carnage (Strike)", "Skarbrand, The Exiled One", 3], ["Slaughter & Carnage (Sweep)", "Skarbrand, The Exiled One", 2]]) {
    const option = script(item(name, owner));
    assert.ok(offer(option, { context: { flags: {}, multi: 1 } }).hidden, name);
    const traitList = Object.fromEntries(item(name, owner).system.traits.map((trait) => [trait.name, trait]));
    const { ticked, fields } = offer(option, { flags: {}, weapon: { traitList }, fields: { difficulty: 7 }, context: { flags: {}, multi: 3 } });
    assert.deepEqual([ticked, fields.difficulty], [true, 7 - less], name);
  }
});

test("rules on a weapon stay with that weapon", () => {
  // Rules for all of the owner's tests, for those that are hit, and changes to the weapon's own data
  const others = ["Flesh Hooks", "Traktor Blasta", "Pietrov's Mk 45 [Valhallan]", "Eightfold-Cursed Crozius [Word Bearers]", "Foetid"];
  for (const owner of [...threats, ...items]) for (const i of owner.items ?? [owner]) {
    if (i.type !== "weapon") continue;
    for (const effect of i.effects ?? []) {
      const { type, documentType } = effect.system.transferData;
      assert.ok(documentType === "Item" || ["target", "damage", "area", "other"].includes(type) || others.includes(effect.name), `${owner.name}: ${i.name}, ${effect.name}`);
    }
  }
});

test("Life Leech heals when the target is slain, and not before", async () => {
  const healed = async (wounds, mob = 0) => {
    const target = createActor("Target", { side: 2 }); // 4 of 10 Wounds suffered
    target.system.mob.value = mob;
    const keeper = createActor("Keeper");
    clearLog();
    await runAsync(script(item("Sinistrous Hand", "Keeper of Secrets")).script, { actor: keeper, effect: { specifier: "1d3+2" }, script: { getChatData: () => ({}) } }, { ...damaging(target), wounds });
    return log.some((line) => line.startsWith("Keeper heals"));
  };
  assert.deepEqual([await healed(0), await healed(6), await healed(7), await healed(1, 10)], [false, false, true, true]);
});

test("AP cannot reduce Ghostplate below 2, whatever adds AP later", () => {
  for (const [ap, more, reduced] of [[0, 0, 0], [1, 0, 1], [2, 0, 2], [4, 0, 2], [1, 3, 2]]) {
    const target = createActor("Scourge");
    target.system.combat.resilience.armour = 4;
    const args = { ...damaging(target), ap };
    run(script(item("Ghostplate", "Scourge")).script, { actor: target, effect: { name: "Ghostplate", specifier: "2" } }, args);
    args.modifiers.ap.push({ label: "Rending", value: more });
    assert.equal(args.modifiers.ap.reduce((sum, mod) => sum + mod.value, ap), reduced, `AP -${ap} and ${more} more`);
  }
});

test("a dice Salvo adds its roll for Full Auto, and again for Dakka! at Short range", async () => {
  for (const [salvo, range, dakka, dice] of [["", "medium", true, 0], ["fullAuto", "medium", true, 3], ["", "short", true, 3], ["fullAuto", "short", true, 6], ["fullAuto", "short", false, 3]]) {
    // The attacker has the talent. The weapon can belong to the vehicle he drives
    const actor = { items: { getName: () => (dakka ? {} : undefined) } };
    const vehicle = { items: { getName: () => undefined } };
    for (const owner of [actor, vehicle]) {
      const args = { actor, testData: { salvo, range, pool: 8 } };
      await runAsync(script(item("Deffgun", "Loota Boy")).script, { actor: owner, effect: { specifier: "1d3" }, script: { message() {} } }, args);
      assert.equal(args.testData.pool, 8 + dice, `${salvo} ${range} ${dakka} ${owner === vehicle ? "on a vehicle" : ""}`);
    }
  }
});

test("Effluvior adds Strength, as its (S) prints", () => {
  const { ticked, fields } = offer(script(item("Effluvior")), { actor: createActor("Bearer"), weapon: ranged() });
  assert.deepEqual([ticked, fields.damage], [true, 5]);
});

test("Mandrakes gain Resilience only while in an area of shadow", () => {
  const [effect, ...more] = item("Umbral Entities", "Mandrake").effects.filter((e) => e.disabled);
  assert.ok(effect && !more.length);
  assert.match(effect.name, /Shadow/);
});

test("Umbral Entities follows the light, and ends when a scene without lights turns to day", () => {
  const shadow = { name: "In Area of Shadow", disabled: true, update: ({ disabled }) => (shadow.disabled = disabled) };
  const mandrake = { document: { getCenterPoint: () => ({}), _source: {} }, actor: { items: { contents: [{ effects: { contents: [shadow] } }] } } };
  const lamps = new Set();
  const lamp = {}, globalLightSource = {};
  let lit = false, global = false, magical = false;
  globalThis.canvas = {
    ready: true,
    environment: { darknessLevel: 0, globalLightSource },
    scene: { id: "scene", lights: lamps },
    tokens: { placeables: [mandrake] },
    effects: {
      testInsideDarkness: () => magical,
      testInsideLight: (point, { condition = () => true } = {}) => (global && condition(globalLightSource)) || (lit && condition(lamp)),
      getDarknessLevel: () => canvas.environment.darknessLevel,
    },
  };
  game.users = { activeGM: { isSelf: true } };
  foundry.utils = { ...foundry.utils, debounce: (callback) => callback };
  const hooks = {};
  globalThis.Hooks = { on: (hook, callback) => (hooks[hook] = callback), once: (hook, callback) => callback() };
  new Function(readFileSync(join(root, "scripts", "umbral-entities.js"), "utf8"))();

  const check = (label, darkness, inLight, expected) => {
    canvas.environment.darknessLevel = darkness;
    lit = inLight;
    hooks.lightingRefresh();
    assert.equal(!shadow.disabled, expected, label);
  };
  check("day", 0, false, false);
  check("night", 1, false, true);
  check("into a light", 1, true, false);
  check("out of it", 1, false, true);
  check("dawn", 0, false, false);
  shadow.disabled = false;
  check("the button, in a scene that does not use lighting", 0, false, true);
  lamps.add("lamp");
  check("beside a lamp by day", 0, true, false);
  check("away from the lamp by day", 0, false, false);
  // Ruled on 1 January 2027: shadow starts at darkness 0.5, and Global Illumination is not a light source
  global = true;
  check("dusk", 0.45, false, false);
  check("dark enough", 0.5, false, true);
  check("within a lamp", 0.5, true, false);
  check("night", 1, false, true);
  magical = true;
  check("a darkness source by day", 0, false, true);
  check("a darkness source within a lamp", 0.5, true, true);
});

test("Multi-Threat Eliminator is only offered for a Multi-Attack", () => {
  const { hideScript } = script(item("Multi-Threat Eliminator", "Hexmark Destroyer")).options;
  for (const [multi, hidden] of [[undefined, true], [1, true], [3, false]]) {
    assert.equal(run(hideScript, {}, { weapon: { isRanged: true }, context: { multi } }), hidden);
  }
});
