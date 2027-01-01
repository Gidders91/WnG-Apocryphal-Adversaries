// What holds for every aura, every Mortal Wound and every Icon, whatever rule it belongs to.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { calculate } from "../tools/stats.mjs";
import { code, folders, item, items, run, runAsync, script, threat, threats } from "./packs.mjs";
import { DIALOGS, changes, everyEffect, setUp } from "./run-scripts.mjs";
import { clearLog, createActor, createWorld, installFoundry, log, token } from "./world.mjs";

beforeEach(() => {
  installFoundry(createWorld("melee"));
  clearLog();
});

const settle = () => new Promise((resolve) => setImmediate(resolve));
const auras = () => [...everyEffect()].filter(({ effect }) => effect.system.transferData.type === "aura");
const dialog = (actor, more = {}) => ({ actor, flags: {}, fields: { pool: 5, difficulty: 3, ap: { value: 0 }, ed: { value: 0 } }, context: { flags: {} }, ...more });

// ---------------------------------------------------------------- Auras

test("the same aura from two sources counts once in a dialog", () => {
  // The library merges options with the same label and code, and runs the result once for each source
  for (const { rule, effect, item: from } of auras()) {
    if (from.name === "NIGHT LORDS") continue; // printed as cumulative, see entries.test.mjs
    for (const option of effect.system.scriptData.filter((s) => s.trigger === "dialog")) {
      for (const kind of DIALOGS) {
        const { context, args, state } = setUp(option, effect, from, kind);
        if (option.options?.hideScript && run(option.options.hideScript, context, args)) continue;
        run(option.script, context, args);
        const once = state();
        run(option.script, context, args);
        assert.deepEqual(changes(once, state()), [], `${rule} / ${option.label}, ${kind}`);
      }
    }
  }
});

test("the same aura from two sources counts once everywhere else", async () => {
  for (const { rule, effect, item: from } of auras()) {
    assert.ok(!effect.system.changes?.length, `${rule}: "changes" on an aura would add up`);
    for (const other of effect.system.scriptData.filter((s) => s.trigger !== "dialog" && !/this\.effect\.delete/.test(code(s.script)))) {
      for (const kind of ["melee", "ranged"]) {
        const { world, context, args, state } = setUp(other, effect, from, kind);
        const first = { name: effect.name, sourceActor: world.source, system: { scriptData: effect.system.scriptData }, flags: {}, statuses: new Set() };
        context.actor.allApplicableEffects = function* () { yield first; yield context.effect; };
        clearLog();
        const before = state();
        await runAsync(other.script, context, args);
        await settle();
        assert.deepEqual([...changes(before, state()), ...log], [], `${rule} / ${other.label} [${other.trigger}]`);
      }
    }
  }
});

test("of several leaders nearby the best one lends Resolve, and one that is gone does not count", () => {
  const lent = item("Senior Officer", "Castellan").effects.flatMap((e) => e.system.scriptData).find((s) => s.label === "Use the Leader's Resolve");
  const someone = (resolve) => ({ system: { combat: { resolve: { total: resolve } } }, itemTypes: { talent: [] }, getScripts: () => [] });
  const near = (...leaders) => {
    const actor = someone(1);
    actor.getScripts = () => leaders.map((sourceActor) => ({ label: lent.label, effect: { sourceActor } }));
    const context = { actor, effect: { sourceActor: leaders[0] }, script: { label: lent.label } };
    const args = dialog(actor, { fields: { pool: 1 }, context: { resolve: true, flags: {} } });
    if (run(lent.options.hideScript, context, args)) return "hidden";
    for (const leader of leaders) run(lent.script, context, args, leader);
    return args.fields.pool;
  };
  assert.equal(near(someone(5)), 5);
  assert.equal(near(someone(5), someone(5)), 5);
  assert.equal(near(someone(3), someone(7)), 7);
  assert.equal(near(undefined, someone(5)), 5);
  assert.equal(near(undefined), "hidden");
});

test("a Contagion is ticked when any of its carriers is in range, not only the first", () => {
  const gift = script(item("Nurgle’s Gift [Contagion]", threats.find((t) => t.items.some((i) => i.name === "Nurgle’s Gift [Contagion]")).name), "Nurgle's Gift");
  for (const [distances, ticked] of [[[9, 1], true], [[1, 9], true], [[9, 9], false]]) {
    const victim = createActor("Victim");
    const carriers = distances.map((metres) => ({ metres, itemTypes: { talent: [] }, getActiveTokens: () => [{ document: { metres } }] }));
    const effects = carriers.map((sourceActor) => ({ name: "Nurgle’s Gift [Contagion]", sourceActor }));
    victim.allApplicableEffects = () => effects;
    canvas.grid.measurePath = ([from]) => ({ distance: from.metres });
    const args = dialog(victim, { context: { determination: true, flags: {} } });
    assert.equal(Boolean(run(gift.options.activateScript, { actor: victim, effect: effects[0], script: gift }, args)), ticked, String(distances));
  }
});

test("cover and the penalty for being Wounded are ignored once, however many rules ignore them", () => {
  const covered = { target: { statuses: new Set(["halfCover"]) } };
  for (const id of ["IgnoreCover", "IgnoreWounded"]) {
    const args = dialog({}, covered);
    for (const label of ["Own Talent", "Someone's Aura"]) run(`[Script.${id.padEnd(16, "0")}]`, { script: { label } }, args);
    assert.equal(args.fields.difficulty, 2, id);
  }
});

// ---------------------------------------------------------------- Mortal Wounds and Icons

test("Mortal Wounds outside an attack remove members of a Mob", async () => {
  for (const { rule, effect, item: from } of everyEffect()) {
    for (const each of effect.system.scriptData) {
      if (!/applyDamage\(0, \{ mortal/.test(code(each.script) + code(each.options?.submissionScript))) continue;
      const { world, context, args } = setUp(each, effect, from, "melee");
      for (const actor of [world.source, world.attacker, world.target]) actor.system.mob.value = 5;
      clearLog();
      for (const body of [each.script, each.options?.submissionScript]) if (body) await runAsync(body, context, args);
      await settle();
      assert.deepEqual(log.filter((line) => /takes 0 damage .*"mortal"/.test(line)), [], `${rule} / ${each.label}`);
    }
  }
});

test("an Exalted Icon counts as 2 Icons", async () => {
  // Every roll in the stand-in world is a single 6
  const rolled = async (name, owner, pattern) => {
    const found = everyEffectOf(name, owner);
    const { context, args } = setUp(found.script, found.effect, found.item, "melee");
    clearLog();
    await runAsync(found.script.script, context, args);
    return log.map((line) => line.match(pattern)?.[1]).find(Boolean);
  };
  for (const [name, owner] of [["Harbinger of Destruction", "Cryptek Plasmancer"], ["Gaze of Hate"], ["Pestilent Miasma"], ["Suppurating Plate"]]) {
    assert.equal(await rolled(name, owner, /takes 0 damage .*"mortal":(\d+)/), "2", name);
  }
  assert.equal(await rolled("Scorpion's Bite", "Karandras, The Shadow Hunter", /takes 0 damage .*"mortal":(\d+)/), "6");
  assert.equal(await rolled("Curse of the Leper", undefined, /takes 0 damage .*"shock":(\d+)/), "2");
});

function everyEffectOf(name, owner) {
  const from = owner ? threat(owner).items.find((i) => i.name.replace("’", "'") === name) : items.find((i) => i.name === name);
  assert.ok(from, `no item called ${name}`);
  const effect = from.effects.find((e) => e.system.scriptData.some((s) => /Roll|Mortal|Closest/.test(s.label)));
  return { item: from, effect, script: effect.system.scriptData.find((s) => /Roll|Mortal|Closest/.test(s.label)) };
}

test("Automated Armour Defences: a 4 or 5 is an Icon, and a 6 is an Exalted Icon only", async () => {
  const defences = items.find((i) => /^Automated Armour Defences/.test(i.name));
  const each = script(defences, "Roll Dice Equal to the Tier");
  for (const [dice, expected] of [[[4, 5, 1], [2]], [[6], [3]], [[4, 6], [1, 3]]]) {
    const { context, args } = setUp(each, defences.effects[0], defences, "ranged");
    const own = Roll.prototype.evaluate;
    Roll.prototype.evaluate = async function () {
      await own.call(this);
      if (/d6$/.test(this.formula)) this.dice = [{ results: dice.map((result) => ({ result })) }];
      return this;
    };
    clearLog();
    try {
      await runAsync(each.script, context, args);
    } finally {
      Roll.prototype.evaluate = own;
    }
    assert.deepEqual(log.map((line) => Number(line.match(/takes 0 damage .*"mortal":(\d+)/)?.[1])).filter(Boolean), expected, String(dice));
  }
});

// ---------------------------------------------------------------- Single rules

test("Second Strike of Drazhar and the Klaivex needs two Dual Blades", () => {
  for (const name of ["Drazhar, the Master of Blades", "Klaivex"]) {
    const owner = threat(name);
    const strike = script(item("Second Strike", name));
    for (const weapon of owner.items.filter((i) => /Demiklaive/.test(i.name))) {
      const args = dialog({}, { weapon: { name: weapon.name, isMelee: true, traitList: {} }, context: { multi: 2, flags: {} } });
      const ticked = !run(strike.options.hideScript, {}, args) && Boolean(run(strike.options.activateScript, {}, args));
      assert.equal(ticked, /2 Dual Blades/.test(weapon.name), `${name}, ${weapon.name}`);
      run(strike.script, { script: strike }, args);
      assert.equal(args.fields.difficulty, 1);
    }
  }
});

// ---------------------------------------------------------------- The DN of an attack

// An attack on "targets" enemies: what the penalty is, and what a dialog option takes off it
function multiAttack({ kind, targets, reaping, tier }) {
  const attack = { taken: (options) => {
    let args;
    const before = 50;
    for (const { option, effect, from } of options) {
      const set = setUp(option, effect, from, kind);
      if (!args) {
        ({ args } = set);
        args.context.multi = targets;
        args.fields.difficulty = before;
        if (reaping) args.weapon.system.traits.list.push({ name: "reaping" });
      }
      game.settings.get = (scope, key) => (key === "tier" ? tier : 0);
      if (!run(option.options.hideScript, set.context, args)) run(option.script, set.context, args);
    }
    return before - args.fields.difficulty;
  } };
  return { ...attack, penalty: (targets - 1) * (reaping ? 1 : 2), text: `${kind}, ${targets} targets, Tier ${tier}${reaping ? ", Reaping" : ""}` };
}
const attacks = ["melee", "ranged"].flatMap((kind) => [2, 3].flatMap((targets) => [true, false].flatMap((reaping) => [1, 2, 3, 4].map((tier) => multiAttack({ kind, targets, reaping, tier })))));

// The options that lower the DN of a Multi-Attack, and do nothing on an attack on one target
const lowersPenalty = ({ option, effect, from }) => ["melee", "ranged"].some((kind) => {
  const single = setUp(option, effect, from, kind);
  single.args.context.multi = 1;
  return run(option.options.hideScript, single.context, single.args) && multiAttack({ kind, targets: 3, tier: 4 }).taken([{ option, effect, from }]) > 0;
});
const penaltyRules = [...threats, { name: "compendium", items }].flatMap(({ name, items: owned }) => owned.flatMap((from) => (from.effects ?? []).flatMap((effect) => effect.system.scriptData
  .filter((option) => option.trigger === "dialog" && /multi/.test(code(option.options?.hideScript)) && /difficulty/.test(code(option.script)))
  .map((option) => ({ option, effect, from, owner: name }))))).filter(lowersPenalty);

test("no rule takes more off the DN of a Multi-Attack than its penalty, as ruled", () => {
  assert.ok(penaltyRules.length > 60, String(penaltyRules.length));
  for (const rule of penaltyRules) for (const { taken, penalty, text } of attacks) {
    assert.ok(taken([rule]) <= penalty, `${rule.owner}, ${rule.from.name}, ${text}: ${taken([rule])} off a penalty of ${penalty}`);
  }
});

test("nor do several of them together", () => {
  const owners = Map.groupBy(penaltyRules, ({ owner }) => owner);
  owners.delete("compendium");
  for (const [owner, rules] of owners) if (rules.length > 1) for (const { taken, penalty, text } of attacks) {
    assert.ok(taken(rules) <= penalty, `${owner}, ${text}: ${taken(rules)} off a penalty of ${penalty}`);
  }
});

test("a Multi-Attack still gets all of a rule that fits in its penalty", () => {
  const off = (owner, name, attack) => multiAttack({ kind: "melee", ...attack }).taken(penaltyRules.filter((rule) => rule.owner === owner && rule.from.name === name));
  assert.equal(off("Wych", "Dual Wield", { targets: 2, tier: 1 }), 2);
  assert.equal(off("Wych", "Dual Wield", { targets: 2, tier: 1, reaping: true }), 1);
  assert.equal(off("Wych", "Dual Wield", { targets: 3, tier: 1, reaping: true }), 2);
  assert.equal(off("Abaddon the Despoiler", "Paragon of Hatred", { targets: 3, tier: 3 }), 3);
  assert.equal(off("Skarbrand, The Exiled One", "Slaughter & Carnage (Strike)", { targets: 2, tier: 3 }), 2);
  assert.equal(off("Karandras, The Shadow Hunter", "Second Strike", { targets: 2, tier: 1, reaping: true }), 1);
});

test("the DN of an attack never drops below 1, as ruled", async () => {
  const hooks = {};
  globalThis.Hooks = { once() {}, on: (hook, callback) => { hooks[hook] = callback; } };
  await import("../scripts/module.js");
  const prepared = async (test, difficulty) => {
    const notes = [];
    const opened = { ...test, fields: { difficulty: 3 }, tooltips: { add: (...note) => notes.push(note) }, computeFields() { this.fields.difficulty = difficulty; } };
    hooks["wrath-and-glory:createRollDialog"](opened);
    await opened.computeFields();
    return [opened.fields.difficulty, notes.length];
  };
  for (const kind of ["weapon", "power", "ability"]) {
    assert.deepEqual(await prepared({ [kind]: {} }, -1), [1, 1], kind);
    assert.deepEqual(await prepared({ [kind]: {} }, 0), [1, 1], kind);
    assert.deepEqual(await prepared({ [kind]: {} }, 4), [4, 0], kind);
  }
  assert.deepEqual(await prepared({ power: {} }, null), [null, 0], "a power without a DN");
  assert.deepEqual(await prepared({}, -96), [-96, 0], "a Resolve test that passes by itself");
});

test("a keyword typed on a Threat or vehicle is this module's own, as ruled", async () => {
  const onReady = [];
  globalThis.Hooks = { once: (hook, callback) => { if (hook === "ready") onReady.push(callback); }, on() {} };
  await import("../scripts/module.js?keywords");
  const pack = {
    async getIndex() { return [{ _id: "a", name: "NIGHT LORDS", type: "keyword", system: { group: "LEGION" } }, { _id: "b", name: "Night Lords", type: "talent", system: {} }, { _id: "c", name: "CADIAN", type: "keyword", system: { group: "" } }]; },
    async getDocument(id) { return `ours ${id}`; },
  };
  const utility = { async getKeywordItem(name) { return `system ${name}`; } };
  globalThis.game = { wng: { utility }, packs: new Map([["wng-apocryphal-adversaries.apocryphal-adversaries-items", pack]]) };
  for (const callback of onReady) callback();
  const typed = (name, type, group = "LEGION") => utility.getKeywordItem(name, type && { group, parent: { actor: { type } } });
  assert.equal(await typed("Night Lords", "threat"), "ours a");
  assert.equal(await typed("night lords ", "vehicle"), "ours a");
  assert.equal(await typed("Night Lords", "agent"), "system Night Lords", "an Agent has the rule for player characters");
  assert.equal(await typed("Night Lords", "threat", "REGIMENT"), "system Night Lords", "another group");
  assert.equal(await typed("Red Hand", "threat"), "system Red Hand", "we do not have it");
  assert.equal(await typed("Night Lords"), "system Night Lords", "a click on a keyword in a text");
});

test("every Determination that may be re-rolled says so on the test card", () => {
  for (const { name, items: owned } of threats) {
    const determination = owned.find((i) => i.system.abilityType === "determination" && /re-?\s?roll/i.test(i.system.description));
    if (!determination) continue;
    const scripts = owned.flatMap((i) => i.effects ?? []).flatMap((e) => e.system.scriptData).filter((s) => s.trigger === "rollTest");
    assert.ok(scripts.some((s) => /args\.determination/.test(code(s.script)) && /re-roll/i.test(code(s.script))), name);
  }
});

test("a Traitor Corpseman heals with the Medicae test itself, as other medics do", async () => {
  const medicae = item("Medicae", "Traitor Corpseman");
  const [effect] = medicae.effects;
  const { context, args } = setUp(effect.system.scriptData[0], effect, medicae, "melee");
  assert.equal(effect.system.scriptData[0].trigger, "rollTest");
  clearLog();
  await runAsync(effect.system.scriptData[0].script, context, args);
  assert.ok(log.some((line) => /Target heals {"wounds":3}/.test(line)), log.join("; "));
  assert.match(Object.values(args.result.text)[0].description, /\+1 for each Exalted Icon shifted/);
});

test("Eyez of Mork looks for Dakka! on whoever fires, not on the vehicle", async () => {
  const eyez = item("Eyez of Mork", "Wurrboy");
  const each = script(eyez, "Salvo for Orks within 20m");
  const { context, args, world } = setUp(each, eyez.effects[0], eyez, "ranged");
  context.actor = createActor("Warbike", { type: "vehicle", keywords: ["ORK"] });
  world.attacker.items.getName = (name) => name === "Dakka! Dakka! Dakka!";
  args.actor = world.attacker;
  Object.assign(args.testData, { salvo: "", range: "short", pool: 5 });
  await runAsync(each.script, context, args);
  assert.ok(args.testData.pool > 5);
});

test("Speed Freeks have the Conviction and Resolve that the book prints, and add their +2 or +3 when they roll", () => {
  for (const [name, conviction, resolve] of [["Warbiker", 2, 1], ["Speedboss on Deffkilla Wartrike", 6, 5], ["Wazdakka Gutzmek", 5, 4]]) {
    const sheet = calculate(threat(name));
    assert.deepEqual([sheet.conviction, sheet.resolve], [conviction, resolve], name);
    const options = item("Speed Freek", name).effects.flatMap((e) => e.system.scriptData);
    for (const kind of ["conviction", "resolve"]) {
      const args = dialog({}, { context: { [kind]: true, flags: {} } });
      const offered = options.filter((s) => !run(s.options.hideScript, {}, args));
      assert.deepEqual(offered.map((s) => Boolean(s.options.activateScript && run(s.options.activateScript, {}, args))), [true, false], name);
      for (const s of offered) run(s.script, {}, args);
      assert.equal(args.fields.pool, 8, name);
    }
  }
});

test("Imotekh rolls 5d6 for Resurrection Protocols, as ruled", () => {
  assert.equal(item("Resurrection Protocols", "Imotekh the Stormlord").effects[0].name, "Reanimation [5d6]");
});

// ---------------------------------------------------------------- Daemon Ruin options (Daemonic Legions p.7-8)

const { _id: stormFolder } = folders("items").find((f) => f.path === "Daemonic Legions / Warp Storm");
const warpStorm = items.filter((i) => i.folder === stormFolder);
const storm = (name) => warpStorm.find((i) => i.name === name);
const fighter = (...keywords) => createActor("Fighter", { keywords });
// Who may receive the option's effect. The filter returns true for those who may not
const receives = (name, ...keywords) => {
  const [effect] = storm(name).effects;
  return effect.system.transferData.type === "target" && !run(effect.system.transferData.filter, { actor: fighter(...keywords), effect: { sourceActor: fighter("DAEMON") } });
};
async function rolling(result, action) {
  const own = Roll.prototype.evaluate;
  Roll.prototype.evaluate = async function () { await own.call(this); this.total = result; return this; };
  clearLog();
  try { await action(); } finally { Roll.prototype.evaluate = own; }
  return log.join("; ");
}

test("the 18 Warp Storm options cost what the book prints, and only those with nothing to apply have no effect", () => {
  const options = warpStorm;
  assert.equal(options.length, 18);
  for (const { name, system } of options) assert.equal(system.cost, Number(system.description.match(/\((\d) Ruin\)/)[1]), name);
  assert.deepEqual(options.filter((i) => !i.effects?.length).map((i) => i.name).sort(), ["Lightning Speed", "Mesmerising Dance", "Otherworldly Tread", "Overwhelming Rage", "Primeval Terror"]);
  for (const { name, effects = [], system } of options) {
    const round = /this round/i.test(system.description.split("</p>")[0]);
    for (const e of effects) assert.equal(e.system.scriptData.some((s) => s.trigger === "endRound" && /effect\.delete/.test(code(s.script))), round, name);
  }
});

test("each Warp Storm option reaches those the book names", () => {
  for (const name of ["Dark Invigoration", "Descending Shadow"]) assert.deepEqual([receives(name, "DAEMON"), receives(name, "IMPERIUM")], [true, false], name);
  for (const [name, god] of [["Fury of Khorne", "KHORNE"], ["Plague of Rust", "NURGLE"], ["Deluge of Fire", "TZEENTCH"], ["Rampant Mutation", "TZEENTCH"]]) {
    assert.deepEqual([receives(name, "DAEMON", god), receives(name, "DAEMON"), receives(name, god)], [true, false, false], name);
  }
  assert.deepEqual([receives("Sorcerous Winds", "DAEMON", "TZEENTCH", "PSYKER"), receives("Sorcerous Winds", "DAEMON", "TZEENTCH")], [true, false]);
  for (const name of ["Musk of the Warp", "Burning Terror", "Wave of Sickness", "Dark Hallucinations"]) assert.deepEqual([receives(name, "DAEMON"), receives(name, "HERETIC")], [false, true], name);
  assert.deepEqual([receives("Insidious Whispers", "PSYKER"), receives("Insidious Whispers", "IMPERIUM")], [true, false]);
  assert.deepEqual([receives("Swarming Insects", "DAEMON", "KHORNE"), receives("Swarming Insects", "IMPERIUM"), receives("Swarming Insects", "DAEMON", "NURGLE")], [true, true, false]);
});

test("Dark Invigoration heals Tier Wounds, or returns Tier members to a Mob", async () => {
  const heal = script(storm("Dark Invigoration"), "Regain Wounds");
  const apply = (actor) => rolling(3, () => runAsync(heal.script, { actor, script: { getChatData: () => ({}) }, effect: {} }));
  assert.match(await apply(fighter("DAEMON")), /heals {"wounds":3,"shock":0}/);
  const mob = fighter("DAEMON");
  mob.system.mob.value = 6;
  assert.match(await apply(mob), /update {"system.mob.value":9}/);
});

test("Descending Shadow counts as full cover against ranged attacks, and does not add to cover", () => {
  const each = script(storm("Descending Shadow"), "Descending Shadow");
  for (const [cover, difficulty] of [[[], 5], [["halfCover"], 4], [["fullCover"], 3]]) {
    const args = dialog({}, { weapon: { isRanged: true } });
    run(each.script, { actor: { statuses: new Set(cover) } }, args);
    assert.equal(args.fields.difficulty, difficulty, String(cover));
  }
  assert.ok(each.options.targeter && run(each.options.hideScript, {}, dialog({}, { weapon: { isMelee: true } })));
});

test("the numbers of the other Warp Storm options", async () => {
  const fields = (name, label, more, context = {}) => {
    const s = script(storm(name), label);
    const args = dialog({}, more);
    if (s.options.hideScript && run(s.options.hideScript, context, args)) return "hidden";
    if (!run(s.options.activateScript, context, args)) return "not ticked";
    run(s.script, context, args);
    return args.fields;
  };
  const melee = { weapon: { isMelee: true } };
  assert.equal(fields("Swarming Insects", "Swarming Insects", melee).difficulty, 1);
  assert.equal(fields("Swarming Insects", "Swarming Insects", { weapon: { isRanged: true } }), "hidden");
  assert.equal(fields("Plague of Rust", "Plague of Rust", { ...melee, target: { type: "vehicle" } }).ap.value, -1);
  assert.equal(fields("Plague of Rust", "Plague of Rust", { ...melee, target: { type: "threat" } }), "not ticked");
  assert.equal(fields("Sorcerous Winds", "Sorcerous Winds", { skill: "psychicMastery" }).pool, 8);
  assert.deepEqual(storm("Musk of the Warp").effects[0].system.changes.map((c) => [c.key, c.value]), [["system.combat.resolve.bonus", -1]]);
});

test("Burning Terror strikes on a 1 only, and Dark Hallucinations unless the Willpower test succeeds", async () => {
  const context = (actor) => ({ actor, effect: { name: "Warp Storm" }, script: { getChatData: () => ({}), message() {} } });
  const burning = script(storm("Burning Terror"), "Roll a d6").script;
  assert.match(await rolling(1, () => runAsync(burning, context(fighter()))), /"mortal":1.*gains onfire/);
  assert.doesNotMatch(await rolling(2, () => runAsync(burning, context(fighter()))), /mortal|onfire/);

  const visions = script(storm("Dark Hallucinations"), "DN 3 Willpower Test").script;
  for (const [result, expected] of [[{ isSuccess: true }, []], [{ isSuccess: false }, ["pinned"]], [{ isSuccess: true, isWrathComplication: true }, ["mortal"]], [{ isSuccess: false, isWrathComplication: true }, ["pinned", "mortal"]]]) {
    const actor = fighter();
    actor.setupAttributeTest = async () => ({ result });
    const said = await rolling(2, () => runAsync(visions, context(actor)));
    assert.deepEqual(["pinned", "mortal"].filter((word) => said.includes(word)), expected, JSON.stringify(result));
  }
});

// ---------------------------------------------------------------- Texts

// Every text on every document, without the scripts
function* texts() {
  const walk = function* (value, where, key = "") {
    if (typeof value === "string") yield [where, value];
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) if (!["scriptData", "items"].includes(k)) yield* walk(v, where, k);
  };
  for (const t of threats) {
    yield* walk(t, t.name);
    for (const i of t.items) yield* walk(i, `${t.name} / ${i.name}`);
  }
  for (const i of items) yield* walk(i, i.name);
}

test("no text sends the reader to a page", () => {
  const found = [...texts()].filter(([, text]) => /\b(pages?|pp?\.) ?(\d|XX)/i.test(text.replace(/@UUID\[[^\]]*\]/g, "")));
  assert.deepEqual(found.map(([where]) => where), []);
});

test("every link points at an entry of this module, or at one of the premium entries checked in Foundry", () => {
  const PREMIUM = ["wng-core.items.Item.aX9bq2t854Kb7L0i", "wng-core.items.Item.EkYPs1ktKn4EaGFq", "wng-core.items.Item.Et1v8hcZkaotmOlp", "wng-core.items.Item.aj0A4AgbByfcYXld", "wng-core.items.Item.gg3xa1rjhzklbrmg",
    "wng-core.journals.JournalEntry.FWVnJvg0Gy7IMzO7.JournalEntryPage.G4In0IxwP7SQC2MW#moving-stealthily", "wng-core.journals.JournalEntry.FWVnJvg0Gy7IMzO7.JournalEntryPage.AsHliw2YSKdGoy1l#scattering",
    "wng-cos.actors.Actor.5cBjfrlhkVIBqaD9", "wng-cos.actors.Actor.2KROcerG8IfYX2Fg", "wng-cos.actors.Actor.pbqhy2XFTA9vzqeP", "wng-cos.journals.JournalEntry.bpgBTpz6GKctFd6v.JournalEntryPage.XPUNjZCu9p5RxCQ9#wraithbone"];
  const known = new Set(PREMIUM.map((id) => `Compendium.${id}`));
  const pack = "Compendium.wng-apocryphal-adversaries.apocryphal-adversaries-";
  for (const i of items) known.add(`${pack}items.Item.${i._id}`);
  for (const t of threats) {
    known.add(`${pack}threats.Actor.${t._id}`);
    for (const i of t.items) known.add(`${pack}threats.Actor.${t._id}.Item.${i._id}`);
  }
  const links = [...texts()].flatMap(([where, text]) => [...text.matchAll(/@UUID\[([^\]]*)\](\{[^{}]+\})?/g)].map(([, id, label]) => [where, id, label]));
  assert.ok(links.length > 700);
  assert.deepEqual(links.filter(([, id, label]) => !known.has(id) || !label), []);
});

test("no Threat ignores Shock twice when it rolls Determination", () => {
  for (const { name, items: owned } of threats) for (const i of owned) {
    const labels = (i.effects ?? []).filter((e) => e.system.transferData.type !== "aura").flatMap((e) => e.system.scriptData).filter((s) => s.label === "Ignore Shock");
    assert.ok(labels.length < 2, `${name} / ${i.name}`);
  }
});
