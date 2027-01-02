// How the rules get along with the premium modules, with vehicles and with each other. See docs/clash-report.md
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, test } from "node:test";
import { MODULE, code, folders, item, items, root, run, runAsync, script, threat, threats } from "./packs.mjs";
import { everyEffect, setUp } from "./run-scripts.mjs";
import { clearLog, createActor, createFields, createTraits, createWorld, installFoundry, log, token } from "./world.mjs";

beforeEach(() => {
  installFoundry(createWorld("melee"));
  clearLog();
});

const settle = () => new Promise((resolve) => setImmediate(resolve));
const all = [...threats.flatMap((owner) => owner.items.map((i) => ({ owner, item: i }))), ...items.map((i) => ({ item: i }))];
const named = ({ owner, item: i }) => `${owner?.name ?? "Compendium"}: ${i.name}`;
const trait = (i, name) => (Array.isArray(i.system?.traits) ? i.system.traits.find((t) => t.name === name) : undefined);
const type = (effect) => effect.system.transferData.type;
const hurt = (item, more = {}) => ({ test: { item, actor: createActor("Attacker") }, actor: createActor("Victim"), wounds: 0, shock: 0, mortal: 0, ...more });

// ---------------------------------------------------------------- Inflict and Flamer

const CONDITIONS = { blinded: "blinded", bleeding: "bleeding", exhausted: "exhausted", fear: "fear", hindered: "hindered", "on fire": "onfire", pinned: "pinned", poisoned: "poisoned", prone: "prone", restrained: "restrained", staggered: "staggered", terror: "terror" };
const wanted = ({ owner, item: i }) => {
  const list = (trait(i, "inflict")?.rating ?? "").split(",").map((t) => t.trim()).filter(Boolean).map((t) => {
    const [, name, value] = t.match(/^(.*?)\s*(\d+)?$/);
    return [CONDITIONS[name.toLowerCase()], Number(value) || null];
  });
  const poisons = owner?.items.some((o) => o.name === "Plague Weapons") || i.name === "Vomitryx";
  if (trait(i, "flamer") && !poisons && !list.some(([id]) => id === "onfire")) list.push(["onfire", null]);
  return list;
};

test("every Inflict and every Flamer is an effect for each Condition, as in the premium modules", () => {
  const found = all.filter((entry) => trait(entry.item, "inflict") || trait(entry.item, "flamer"));
  assert.equal(found.length, 318);
  const harmless = [];
  for (const entry of found) {
    const own = (entry.item.effects ?? []).filter((e) => e.flags?.[MODULE]?.automation === "Inflict");
    assert.deepEqual(own.map((e) => e.statuses.join()), wanted(entry).map(([id]) => id), named(entry));
    for (const [index, [id, value]] of wanted(entry).entries()) {
      const effect = own[index];
      assert.match(effect.name, value ? new RegExp(`^[A-Z][a-z ]+ \\[${value}\\]$`) : /^[A-Z][A-Za-z ]+$/, named(entry));
      assert.equal(effect.img, `systems/wrath-and-glory/assets/icons/conditions/${id}.svg`);
      assert.ok(!effect.disabled && effect.transfer);
      if (type(effect) === "target") harmless.push(named(entry));
      else assert.equal(type(effect), "damage", named(entry));
    }
  }
  assert.deepEqual(harmless.sort(), [
    "Arbites Gunner: Webber", "Compendium: Plague Skull of Glothila", "Eshin Deathmaster: Gloom Canister", "Eshin Gloom-Runners: Gloom Canister", "Nork Deddog: Thunderous Headbutt",
  ]);
});

test("a Condition keeps its number, and one without a number is left to the system", async () => {
  // The system drops the number when it turns an effect into a Condition, so the filter adds the Condition just before
  for (const entry of all) {
    for (const effect of (entry.item.effects ?? []).filter((e) => e.flags?.[MODULE]?.automation === "Inflict")) {
      const value = Number(effect.name.match(/\[(\d+)\]/)?.[1]);
      if (!value) {
        assert.ok(!effect.system.transferData.filter, named(entry));
        continue;
      }
      clearLog();
      const result = run(effect.system.transferData.filter, {}, { ...createActor("Victim"), documentName: "Actor" });
      assert.equal(await result, true, "the effect itself is not kept");
      assert.deepEqual(log, [`Victim gains ${effect.statuses[0]} {"wrath-and-glory":{"value":${value}}}`]);
      assert.ok(!run(effect.system.transferData.filter, {}, { documentName: "Item" }), "it can be put on another item");
    }
  }
});

function weaponTraits() {
  const setup = [];
  const config = {};
  const onSetup = (hook, callback) => hook === "setup" && setup.push(callback);
  const before = [globalThis.Hooks, globalThis.game];
  globalThis.Hooks = { on: onSetup, once: onSetup };
  globalThis.game = { wng: { config: new Proxy(config, { get: (every, key) => (every[key] ??= {}) }) } };
  new Function(readFileSync(join(root, "scripts", "TGInitialisation.js"), "utf8"))();
  for (const callback of setup) callback();
  [globalThis.Hooks, globalThis.game] = before;
  return config.traitEffects;
}

test("the Inflict trait is left to the system, so premium weapons work as their authors built them", () => {
  assert.equal(weaponTraits().inflict, undefined);
});

test("a Flamer sets on fire once, also when it deals only Shock, and not for the Plague Weapons of NURGLE", async () => {
  const { script: burn } = weaponTraits().flamer.system.scriptData[0];
  const weapon = (effects = [], talents = [], name = "Flamer") => ({ name, effects, damageEffects: effects, actor: { itemTypes: { talent: talents.map((name) => ({ name })) } } });
  const own = [{ statuses: new Set(["onfire"]) }];
  for (const [what, held, damage, burns] of [
    ["Wounds", weapon(), { wounds: 2 }, true],
    ["Shock", weapon(), { shock: 1 }, true],
    ["nothing", weapon(), {}, false],
    ["an effect of its own", weapon(own), { wounds: 2 }, false],
    ["Plague Weapons", weapon([], ["Plague Weapons"]), { wounds: 2 }, false],
    ["the Liquifier Gun of wng-apocrypha", weapon([], [], "Liquifier Gun"), { wounds: 2 }, false],
  ]) {
    clearLog();
    await runAsync(burn, { item: held }, hurt(held, damage));
    assert.deepEqual(log, burns ? ["Victim gains onfire"] : [], what);
  }
});

// A weapon in the hands of somebody with a rule that gives it Inflict
async function strike(rule, { traits = [], effects = [], damage = { shock: 1 }, melee = true, context = {} } = {}) {
  const weapon = { type: "weapon", name: "Claws", damageEffects: effects, system: { isMelee: melee, isRanged: !melee, traits: createTraits(traits) } };
  const effect = { ...rule, disabled: false, sourceActor: null };
  const actor = createActor("Attacker");
  actor.allApplicableEffects = function* () { yield effect; };
  for (const s of rule.system.scriptData.filter((x) => x.trigger === "prepareOwnedItemBaseData")) run(s.script, { actor, effect, script: s, ...context }, { item: weapon });
  clearLog();
  for (const s of rule.system.scriptData.filter((x) => x.trigger === "applyDamage")) await runAsync(s.script, { actor, effect, script: s, ...context }, hurt(weapon, damage));
  return log.slice();
}

test("a rule that gives other weapons Inflict applies the Condition itself, and only once", async () => {
  const poisoned = (value) => [`Victim gains poisoned {"wrath-and-glory":{"value":${value}}}`];
  const ownPoison = { effects: [{ statuses: new Set(["poisoned"]) }], traits: [{ name: "inflict", rating: "Poisoned 3" }] };
  const sacs = item("Toxin Sacs", "Carnifex").effects[0];
  assert.deepEqual(await strike(sacs), poisoned(3));
  assert.deepEqual(await strike(sacs, { damage: {} }), []);
  assert.deepEqual(await strike(sacs, { melee: false }), []);
  assert.deepEqual(await strike(sacs, ownPoison), []);

  const gorgon = items.find((i) => i.name === "GORGON").effects[0]; // Tier 3
  assert.deepEqual(await strike(gorgon), poisoned(3));
  assert.deepEqual(await strike(gorgon, ownPoison), poisoned(6));
  assert.deepEqual(await strike(gorgon, { damage: {} }), []);

  assert.deepEqual(await strike(item("Icon of Flame (option)", "Rubric Marine").effects[0]), ["Victim gains onfire"]);

  const icon = item("Chaos Icon", "Legionary Icon Bearer").effects;
  for (const [mark, expected] of [["TZEENTCH", ["Victim gains onfire"]], ["NURGLE", poisoned(3)], ["KHORNE", []]]) {
    const bearer = createActor("Icon Bearer", { keywords: [mark] });
    for (const effect of icon) {
      const own = type(effect) === "document"; // the bearer's own effect has no source
      bearer.allApplicableEffects = function* () { yield held; };
      const held = { ...effect, sourceActor: own ? null : bearer };
      assert.deepEqual(await strike(effect, { context: { effect: held, actor: own ? bearer : Object.assign(createActor("Ally"), { allApplicableEffects: bearer.allApplicableEffects }) } }), expected, `${mark}, ${type(effect)}`);
    }
  }
});

test("whatever comes with an attack's Condition comes with Shock as well, as the Condition does", async () => {
  const claws = { type: "weapon", name: "Stinger", system: { isMelee: true, traits: createTraits([{ name: "inflict", rating: "Poisoned 4" }]) }, damageEffects: [] };
  for (const [name, owner, expected] of [
    ["Pounce", "Chaos Hound", "gains prone"], ["Bouncing Charge", "Attack Squig", "gains prone"],
    ["Pestilential", "Nurglings", "gets"], ["Plague Weapons", "Plague Marine", "gets"], ["Deadly Toxin", "Venomthrope", "gets"], ["Deathworld Toxins", '"Sly" Marbo', "gets"],
  ]) {
    const from = item(name, owner);
    const { rule, option } = from.effects.flatMap((e) => e.system.scriptData.map((s) => ({ rule: e, option: s }))).find(({ option: o }) => o.trigger === "applyDamage");
    const flags = Object.fromEntries([...code(option.script).matchAll(/context\.flags\.(\w+)/g)].map(([, flag]) => [flag, true]));
    for (const [damage, lands] of [[{ shock: 1 }, true], [{}, false]]) {
      clearLog();
      const args = hurt(claws, damage);
      args.test.context = { flags };
      await runAsync(option.script, { actor: args.test.actor, effect: { name: rule.name }, item: { effects: from.effects } }, args);
      assert.equal(log.some((line) => line.includes(expected)), lands, `${owner}: ${name}, ${JSON.stringify(damage)}`);
    }
  }
});

// ---------------------------------------------------------------- Auras

test("an aura works without being applied by hand, and one that includes its owner has an effect for the owner", () => {
  const waiting = all.filter(({ item: i }) => i.effects?.some((e) => type(e) === "aura" && e.system.transferData.area?.aura?.transferred));
  assert.deepEqual(waiting.map(named), []);

  const labels = (e) => e.system.scriptData.map((s) => `${s.label} [${s.trigger}] ${s.script}`);
  const both = all.filter(({ item: i }) => {
    const aura = i.effects?.find((e) => type(e) === "aura");
    return aura && i.effects.some((e) => type(e) === "document" && e.system.transferData.documentType === "Actor" && labels(aura).every((label) => labels(e).includes(label)));
  });
  assert.equal(both.filter(({ owner }) => owner).length, 24);
  assert.equal(both.filter(({ owner }) => !owner).length, 13);
  for (const [name, owner] of [["Synapse Creature", "Tyranid Warrior"], ["Kustom Force Field", "Big Mek"], ["The Norn Crown"], ["Shrouding Spores", "Venomthrope"]]) {
    assert.ok(both.some((entry) => entry.item.name.startsWith(name) && entry.owner?.name === owner), `${owner}: ${name}`);
  }
});

// Two effects on one actor. How often does the first one's script do its work?
const times = (scripted, effects) => {
  const actor = createActor("Ally");
  actor.allApplicableEffects = function* () { yield* effects; };
  const before = actor.system.combat.resilience.bonus;
  for (const effect of effects) for (const s of effect.system.scriptData.filter(scripted)) run(s.script, { actor, effect, script: s });
  return actor.system.combat.resilience.bonus - before;
};

test("the owner of an aura who stands in the same aura of another has it once", () => {
  const [aura, own] = ["aura", "document"].map((kind) => item("Refractor Field Generator").effects.find((e) => type(e) === kind));
  const field = (s) => s.trigger === "prePrepareDerivedData";
  assert.equal(times(field, [own]), 2);
  assert.equal(times(field, [own, aura]), 2);
  assert.equal(times(field, [aura, structuredClone(aura)]), 2);
});

test("Shrouding Spores are cover: the sheet keeps the printed Defence, and the attack gets +2 DN", () => {
  const effects = item("Shrouding Spores", "Venomthrope").effects;
  assert.deepEqual(effects.map(type).sort(), ["aura", "document"]);
  const dn = (statuses, list) => {
    const args = { weapon: {}, fields: { difficulty: 3 }, flags: {} };
    for (const effect of list) for (const s of effect.system.scriptData) run(s.script, { actor: { ...createActor("Venomthrope"), statuses: new Set(statuses) }, effect, script: s, args }, args);
    return args.fields.difficulty;
  };
  for (const effect of effects) {
    assert.deepEqual(effect.system.scriptData.map((s) => [s.trigger, s.options.targeter]), [["dialog", true]]);
    assert.equal(dn([], [effect]), 5);
    assert.equal(dn(["halfCover"], [effect]), 4, "it does not add to the cover it has");
    assert.equal(dn(["fullCover"], [effect]), 3);
  }
  assert.equal(dn([], [...effects, structuredClone(effects[0])]), 5, "once, however many Venomthropes");
});

test("auras with one name and different rules do not silence each other", () => {
  const field = item("Guardian Field", "MV-36 Guardian Drone").effects.find((e) => type(e) === "aura");
  const premium = { name: field.name, disabled: false, flags: {}, system: { scriptData: [{ trigger: "dialog", script: "args.fields.pool++;" }] } };
  assert.equal(times((s) => s.trigger === "prePrepareDerivedData", [premium, field]), 1);
  const byName = [...everyEffect()].flatMap(({ rule, effect }) => effect.system.scriptData.filter((s) => /once\n.*e\.name == this\.effect\.name/.test(code(s.script))).map((s) => `${rule} / ${s.label}`));
  assert.deepEqual(byName, []);
});

// ---------------------------------------------------------------- Ork Battlecries

test("DAKKA!, Get Stuck In! and Give it Sum Dakka! are one test against the target's Resolve", () => {
  for (const [owner, name] of [["Flash Git", "DAKKA!"], ["Kaptin Badrukk", "DAKKA!"], ["Beast Snagga Boy", "Get Stuck In!"], ["Slugga Boy", "Get Stuck In!"], ["Shoota Boy", "Give it Sum Dakka!"]]) {
    const cry = item(name, owner);
    const option = cry.effects.flatMap((e) => (type(e) === "document" && e.system.transferData.documentType === "Item" ? e.system.scriptData : [])).find((s) => s.trigger === "dialog");
    const target = createActor("Target");
    target.system.combat.resolve.total = 4;
    const dn = (more, against = target) => {
      const args = { target: against, fields: createFields({ difficulty: 0 }), context: { flags: {} }, ...more };
      if (run(option.options.hideScript, {}, args)) return "hidden";
      assert.ok(run(option.options.activateScript, {}, args), "ticked by itself");
      run(option.script, {}, args);
      return args.fields.difficulty;
    };
    assert.equal(dn(), 4, owner);
    target.itemTypes.talent = [{ name: "Space Marine Implants" }];
    assert.equal(dn(), 5, `${owner}: Implants`);
    assert.equal(dn({}, vehicle()), "hidden", `${owner}: a vehicle`);
    assert.equal(dn({}, null), "hidden", `${owner}: nobody`);
    for (const effect of cry.effects.filter((e) => type(e) === "target")) assert.ok(!effect.system.transferData.avoidTest, `${owner}: no second roll`);
  }
});

// ---------------------------------------------------------------- Immunities

const refuses = (from, id) => {
  const said = [];
  const scripts = from.effects.flatMap((e) => e.system.scriptData).filter((s) => s.trigger === "preUpdateDocument");
  const args = { type: "effect", options: { action: "create" }, document: { name: id, statuses: new Set([id]) } };
  return scripts.some((s) => run(s.script, { script: { notification: (text) => said.push(text) } }, args) === false) && said.length > 0;
};

test("a Condition that somebody is immune to is refused before it exists", () => {
  const removes = all.flatMap(({ owner, item: i }) => (i.effects ?? []).flatMap((e) => e.system.scriptData.filter((s) => s.trigger === "updateDocument" && /delete\(\)/.test(code(s.script))).map((s) => `${owner?.name}: ${i.name}, ${s.label}`)));
  assert.deepEqual(removes, []);
  for (const [name, owner, immune, not] of [
    ["Undying", "Slaugth Infiltrator", ["bleeding", "wounded"], "poisoned"], ["Undying", "Slaugth Overseer", ["bleeding", "wounded"], "poisoned"], ["Kan", "Killa Kan", ["bleeding", "exhausted", "poisoned"], "pinned"],
    ["The Emperor’s Chosen", undefined, ["bleeding", "exhausted"], "poisoned"], ["Wraith Construct", "Wraithguard", ["bleeding", "exhausted", "poisoned"], "pinned"],
    ["Monstrous Creature", "Carnifex", ["fear", "pinned", "staggered"], "poisoned"],
  ]) {
    const entry = all.find((x) => x.item.name.replace("'", "’") === name && x.item.effects?.length && (!owner || x.owner?.name === owner));
    assert.ok(entry, `${owner}: ${name}`);
    for (const id of immune) assert.ok(refuses(entry.item, id), `${owner}: ${id}`);
    assert.ok(!refuses(entry.item, not), `${owner}: ${not}`);
  }
  const [undying] = item("Undying", "Slaugth Infiltrator").effects.flatMap((e) => e.system.scriptData).filter((s) => s.trigger === "preUpdateDocument");
  const change = (type, action) => run(undying.script, { script: { notification() {} } }, { type, options: { action }, document: { name: "x", statuses: new Set(["bleeding"]) } });
  assert.equal(change("effect", "delete"), undefined, "a Condition may still be removed");
  assert.equal(run(undying.script, {}, { type: "item", options: { action: "create" }, document: { name: "x" } }), undefined, "an item has no statuses");
});

test("an immunity that arrives with a Dark Pact also ends what is already there", async () => {
  const pact = threats.flatMap((t) => t.items).flatMap((i) => i.effects ?? []).find((e) => e.name === "Dark Pact: Implacable");
  const actor = createActor("Champion");
  actor.statuses.add("hindered");
  clearLog();
  const ends = pact.system.scriptData.find((s) => s.trigger === "immediate" && /immun/i.test(s.label));
  assert.notEqual(await runAsync(ends.script, { actor, effect: pact }), false);
  assert.deepEqual(log, ["Champion loses hindered"]);
});

test("Space Marine Implants stop Bleeding, as the premium talent does", () => {
  const astartes = threats.filter((t) => t.items.some((i) => i.type === "talent" && i.name === "Space Marine Implants"));
  assert.equal(astartes.length, 56);
  for (const { name, items: owned } of astartes) assert.ok(refuses(owned.find((i) => i.name === "Space Marine Implants"), "bleeding"), name);
});

// ---------------------------------------------------------------- T'au

test("rules for the T'AU EMPIRE know every spelling of the keyword", () => {
  const spellings = ["T’AU EMPIRE", "T'AU EMPIRE", "T’AU", "T'AU"];
  let checked = 0;
  for (const { rule, effect } of everyEffect()) {
    const { filter } = effect.system.transferData;
    if (!/AU EMPIRE/.test(filter ?? "")) continue;
    checked++;
    const source = createActor("Ethereal", { keywords: ["T’AU EMPIRE"] });
    for (const keyword of spellings) assert.equal(Boolean(run(filter, { actor: createActor("Ally", { keywords: [keyword] }), effect: { sourceActor: source } })), false, `${rule}: ${keyword}`);
    assert.equal(run(filter, { actor: createActor("Ork", { keywords: ["ORK"] }), effect: { sourceActor: source } }), true, rule);
  }
  assert.ok(checked >= 9, `${checked} rules`);
});

// ---------------------------------------------------------------- Vehicles

// As in the system's VehicleCombatModel
function vehicle(keywords = []) {
  const made = createActor("Vehicle", { type: "vehicle", keywords });
  const { defence, resilience, wounds } = made.system.combat;
  made.system = { mnvr: 3, combat: { defence, resilience: { total: resilience.total, bonus: 0 }, wounds, size: "large", speed: 8, fly: 0 } };
  Object.defineProperty(made, "mob", { value: undefined });
  Object.defineProperty(made, "isMob", { value: false });
  return made;
}

test("no effect that can reach a vehicle fails on it or breaks its numbers", async () => {
  const faults = [];
  for (const { rule, effect, item: from } of everyEffect()) {
    const { selfOnly, filter = "" } = effect.system.transferData;
    if (!["target", "area", "aura", "damage"].includes(type(effect)) || selfOnly || /LESSER DAEMON/.test(filter)) continue;
    for (const option of effect.system.scriptData.filter((s) => !["dialog", "manual"].includes(s.trigger) && !/roll|shift|compute|Owned|preApply|applyDamage/i.test(s.trigger))) {
      const { world, context, args } = setUp(option, effect, from, "ranged");
      const actor = vehicle([...world.target.keywords]);
      context.actor = actor;
      if (args.actor) args.actor = actor;
      actor.allApplicableEffects = function* () { yield context.effect; };
      const ids = Object.assign([], { find: () => undefined, filter: () => [] });
      actor.effects = Object.assign(ids, { contents: [] });
      try {
        await runAsync(option.script, context, args);
        await settle();
        const { combat } = actor.system;
        if ([combat.defence.bonus, combat.resilience.bonus, combat.speed, combat.wounds.value, ...Object.values(combat).filter((v) => typeof v === "number")].some(Number.isNaN)) throw new Error("NaN");
      } catch (error) {
        faults.push(`${rule} / ${option.label} [${option.trigger}]: ${error.message}`);
      }
    }
  }
  assert.deepEqual(faults, []);
});

test("Technical repairs and healing work on a vehicle", async () => {
  for (const [name, owner] of [["Battlefield Repairs", "Tech-Priest Enginseer"], ["Field Repairs", "Earth Caste Worker Fio’la"]]) {
    const patient = vehicle();
    clearLog();
    const repair = item(name, owner).effects.flatMap((e) => e.system.scriptData).find((s) => s.trigger === "rollTest");
    await runAsync(repair.script, { effect: { id: "x", name }, script: { message: (text) => log.push(text), getChatData: () => ({}) } }, { result: { isSuccess: true, text: {} }, targetTokens: [token(patient)] });
    assert.ok(log.some((line) => line.includes('"system.combat.wounds.value":3')), `${owner}: ${log}`);
  }
});

test("the Neural Shredder deals its damage to a vehicle", async () => {
  const shredder = item("Neural Shredder", "Callidus Assassin").effects.flatMap((e) => e.system.scriptData).find((s) => s.trigger === "preApplyDamage");
  const against = (actor) => {
    const args = { actor, resilience: { total: 9 }, modifiers: { resilience: [] }, allowDetermination: true };
    run(shredder.script, { effect: { name: "Neural Shredder" } }, args);
    return [args.modifiers.resilience.map((m) => m.value), args.allowDetermination];
  };
  assert.deepEqual(against(createActor("Guardsman")), [[-5], false]);
  assert.deepEqual(against(vehicle()), [[], false]);
});

// ---------------------------------------------------------------- Potency

test("the Potency of the Ork powers reaches their effects", () => {
  for (const owner of ["Old Zogwort", "Weirdboy"]) {
    const powers = threat(owner).items.filter((i) => i.type === "psychicPower");
    const power = (name) => powers.find((i) => i.name === name);
    const choice = (name, text) => power(name).system.potency.find((p) => p.description.startsWith(text));
    assert.equal(choice("Da Krunch", "+1 Mortal Wound").property, "damage.bonus.mortal");

    const fists = power("Fists of Gork").effects[0];
    assert.equal(fists.system.changes.find((c) => c.key === "system.attributes.strength.bonus").value, "@test.result.str");
    assert.deepEqual([choice("Fists of Gork", "+1 Strength").initial, choice("Fists of Gork", "+1 Strength").property], [4, "str"]);
    const extra = choice("Fists of Gork", "+1ED");
    const ed = (result) => {
      const args = { weapon: { isMelee: true }, fields: createFields(), context: { flags: {} } };
      run(script(power("Fists of Gork"), "Fists of Gork").script, { effect: { sourceTest: { result } } }, args);
      return args.fields.ed.value;
    };
    assert.deepEqual([ed({ [extra.property]: Number(extra.initial) }), ed({ [extra.property]: Number(extra.initial) + 2 }), ed({})], [0, 2, 0]);

    const dialog = (name, field) => (result) => {
      const from = powers.find((i) => i.name === name && i.system.potency.some((p) => p.property));
      const args = { weapon: { isMelee: true }, fields: createFields(), context: { resolve: true, flags: {} } };
      const before = args.fields[field];
      run(script(from, name).script, { effect: { sourceTest: result && { result } }, script: { label: name } }, args);
      return args.fields[field] - before;
    };
    const warpath = dialog("Warpath", "pool");
    assert.deepEqual([warpath({ bon: 2 }), warpath({ bon: 4 }), warpath()], [2, 4, 2]);
    const roar = dialog("Roar of Mork", "difficulty");
    assert.deepEqual([roar({ dif: 2 }), roar({ dif: 3 }), roar()], [2, 3, 2]);
  }
});

// ---------------------------------------------------------------- Untouchable

test("only the highest Untouchable counts, whether the psyker or the target of the power is in range", () => {
  const auras = [["Untouchable", "Culexus Assassin", 4, "7"], ["Untouchable", "Anathema Psykana Prosecutor", 3, "5"], ["Untouchable", "Anathema Psykana Witchseeker", 3, "5"], ["Oblivion Knight", undefined, 4, "10"]].map(([name, owner, dn, radius]) => {
    const { item: from } = all.find((x) => x.item.name === name && x.item.effects?.some((e) => type(e) === "aura") && (!owner || x.owner?.name === owner));
    const aura = from.effects.find((e) => type(e) === "aura");
    assert.equal(aura.system.transferData.area.radius, radius, owner);
    assert.ok(!aura.system.transferData.filter, `${name}: whoever is near may be the target`);
    const scripts = aura.system.scriptData.filter((s) => s.trigger === "dialog");
    return { dn, own: scripts.find((s) => !s.options.targeter), target: scripts.find((s) => s.options.targeter) };
  });
  const cast = (options, { psyker = true, skill = "psychicMastery" } = {}) => {
    const args = { actor: createActor("Caster", { keywords: psyker ? ["PSYKER"] : [] }), skill, flags: {}, fields: createFields(), context: { flags: {} } };
    for (const option of options) {
      const context = { effect: { name: "Untouchable (Aura)" }, script: { label: option.label } };
      if (run(option.options.hideScript, context, args)) continue;
      assert.ok(run(option.options.activateScript, context, args));
      run(option.script, context, args);
    }
    return args.fields.difficulty - 3;
  };
  const [culexus, prosecutor, witchseeker, knight] = auras;
  for (const { dn, own, target } of auras) assert.deepEqual([cast([own]), cast([target]), cast([own, target])], [dn, dn, dn]);
  assert.equal(cast([prosecutor.own, culexus.own]), 4);
  assert.equal(cast([culexus.own, prosecutor.own]), 4);
  assert.equal(cast([prosecutor.own, witchseeker.target]), 3);
  assert.equal(cast([prosecutor.target, knight.target, witchseeker.own]), 4);
  assert.equal(cast([culexus.own, culexus.target], { skill: "ballisticSkill" }), 0);
  assert.equal(cast([culexus.own, culexus.target], { psyker: false }), 0);
});

// ---------------------------------------------------------------- Rules that name a Condition but offered no effect for it

const ours = (i) => (i.effects ?? []).filter((e) => e.flags?.[MODULE]?.automation && e.flags[MODULE].automation !== "Inflict");
const effectOf = (i, name = i.name) => ours(i).find((e) => e.name === name) ?? assert.fail(`${i.name} has no effect ${name}`);
const mortal = (n) => `Victim takes 0 damage {"mortal":${n}}`;

test("an effect that does its work at once does not stay on whoever it is applied to", () => {
  // The Warhammer Library keeps an effect unless every "immediate" script of it returns false
  for (const entry of all) {
    for (const effect of ours(entry.item)) {
      const immediate = effect.system.scriptData.filter((s) => s.trigger === "immediate");
      if (immediate.length < 2 || immediate.length < effect.system.scriptData.length || effect.system.changes?.length) continue;
      const ends = immediate.map((s) => /return false;$/.test(code(s.script).trim()));
      assert.ok(ends.every((e) => e === ends[0]), `${named(entry)}: ${effect.name}`);
    }
  }
});

// Rolls come from the list, in order. "log" gets what happens to the victim, without messages and rolls
async function apply(effect, { rolls = [], passes = false, victim = createActor("Victim"), has = [], trigger = "immediate" } = {}) {
  const RealRoll = globalThis.Roll;
  globalThis.Roll = class {
    constructor(formula) { this.formula = String(formula); }
    async evaluate() {
      assert.ok(rolls.length, `${effect.name} rolls ${this.formula} as well`);
      this.total = rolls.shift();
      this.dice = [{ results: [{ result: this.total, value: this.total === 6 ? 2 : this.total > 3 ? 1 : 0 }], total: this.total }];
      return this;
    }
    async roll() { return this.evaluate(); }
    async toMessage() {}
  };
  for (const id of has) victim.statuses.add(id);
  let late = null;
  const arrive = async () => { const id = late; late = null; if (id) await victim.addCondition(id); };
  const add = victim.addCondition;
  victim.addCondition = async (id, ...more) => { await arrive(); if (!victim.statuses.has(id)) await add(id, ...more); victim.statuses.add(id); };
  const remove = victim.removeCondition;
  victim.removeCondition = async (id) => { if (victim.statuses.has(id)) await remove(id); victim.statuses.delete(id); };
  const suffer = victim.applyDamage;
  victim.applyDamage = async (...a) => { await arrive(); return suffer(...a); };
  const asked = [];
  for (const kind of ["setupAttributeTest", "setupGenericTest"]) victim[kind] = async (what, { fields }) => {
    asked.push(`${what} DN ${fields.difficulty}`);
    // The system adds Terror without waiting for it, so it arrives with the next change to the victim
    if (what === "terror" && !passes && !victim.statuses.has("terror")) late = "terror";
    return { result: { isSuccess: passes } };
  };
  clearLog();
  const returned = [];
  try {
    const source = createActor("Source", { side: 2 });
    const [, specifier] = effect.name.match(/\[(.*)\]$/) ?? [];
    const self = { name: effect.name, specifier, sourceActor: source, async delete() { log.push("ends"); } };
    for (const s of effect.system.scriptData.filter((s) => s.trigger === trigger)) {
      returned.push(await runAsync(s.script, { actor: victim, effect: self, script: { message() {}, notification() {}, getChatData: () => ({}) } }));
    }
  } finally { globalThis.Roll = RealRoll; }
  await arrive();
  assert.deepEqual(rolls, [], `${effect.name} does not roll everything`);
  return { asked, log: log.filter((l) => /^(Victim|ends)/.test(l)), stays: !returned.every((v) => v === false) }; // as the Warhammer Library decides it
}

const skips = (effect, victim, source = createActor("Source", { side: 2 })) => Boolean(effect.system.transferData.filter && run(effect.system.transferData.filter, { actor: victim, effect: { sourceActor: source } }));

test("Da Krunch knocks prone, and staggers whoever was already prone", async () => {
  for (const owner of ["Old Zogwort", "Weirdboy"]) {
    const krunch = effectOf(item("Da Krunch", owner));
    assert.equal(type(krunch), "target");
    assert.deepEqual((await apply(krunch)).log, ["Victim gains prone"]);
    assert.deepEqual(await apply(krunch, { has: ["prone"] }), { asked: [], log: ["Victim gains staggered"], stays: false });
  }
});

test("two of the Infernal Pacts deal Mortal Wounds and a Condition", async () => {
  const [[maelstrom], [fires]] = ["Bladed Maelstrom", "Fires of the Abyss"].map((name) => ours(item(name)));
  assert.equal(maelstrom.system.transferData.area.radius, "9");
  assert.ok(skips(maelstrom, createActor("Friend", { side: 2 })) && !skips(maelstrom, createActor("Victim")));
  assert.equal(type(fires), "target");
  assert.deepEqual((await apply(maelstrom, { rolls: [2] })).log, ['Victim gains pinned {"wrath-and-glory":{"value":3}}', mortal(2)]);
  assert.deepEqual((await apply(fires, { rolls: [3] })).log, ["Victim gains onfire", mortal(3)]);
});

const POWERS = ["Antimatter Meteor", "Cosmic Fire", "Seismic Assault", "Sky of Falling Stars", "Time’s Arrow", "Transdimensional Thunderbolt"];

test("each of the six powers of the C'Tan is an ability that costs 1 Ruin and deals its Mortal Wounds as damage", () => {
  const print = [["1d3", "20"], ["1d3+3", null], ["1d3+2", "10"], ["1d3+2", "6"], ["1d3+5", null], ["1d3+5", null]];
  const home = folders("items").find((f) => f.path === "Necrons / Powers of the C’Tan")._id;
  // and the one power that each Shard has for itself
  const unique = ["Cosmic Insanity", "Gaze of Death", "Voltaic Storm"];
  assert.deepEqual(items.filter((i) => i.folder === home).map((i) => i.name).sort(), [...POWERS, ...unique].sort());
  for (const [name, shard, mortal] of [["Cosmic Insanity", "Deceiver", "1"], ["Gaze of Death", "Nightbringer", "1d3"], ["Voltaic Storm", "Void Dragon", "1d3 + 3"]]) {
    const { system } = item(name);
    assert.deepEqual([system.abilityType, system.cost, system.damage.enabled, system.damage.otherDamage.mortal], ["ruin", 1, true, mortal], name);
    assert.deepEqual(item(name, `C’Tan Shard of the ${shard}`).system, system, name);
  }
  for (const [index, [mortal, blast]] of print.entries()) {
    const { type, system } = item(POWERS[index]);
    assert.deepEqual([type, system.abilityType, system.cost], ["ability", "ruin", 1], POWERS[index]);
    assert.deepEqual([system.damage.enabled, system.damage.base, system.damage.otherDamage], [true, 0, { mortal, wounds: "0", shock: "0" }], POWERS[index]);
    assert.deepEqual(system.traits, blast ? [{ name: "blast", rating: blast }] : [], POWERS[index]);
    assert.match(system.description, /^<p>[^<]+\.<\/p><p>As an action, spend 1 Ruin to use this [Pp]ower\. /);
  }
});

test("the Shards link to the six powers, which carry the cost and the rules", () => {
  for (const shard of ["Deceiver", "Nightbringer", "Void Dragon"]) {
    const powers = threats.find((t) => t.name.endsWith(`Shard of the ${shard}`)).items.find((i) => /^Powers of the C.Tan$/.test(i.name));
    const links = [...powers.system.description.matchAll(/<p>(\d): @UUID\[Compendium\.wng-apocryphal-adversaries\.apocryphal-adversaries-items\.Item\.(\w{16})\]\{([^}]+)\}<\/p>/g)];
    assert.deepEqual(links.map(([, number, id, name]) => [number, id, name]), POWERS.map((name, index) => [String(index + 1), item(name)._id, name]));
    assert.match(powers.system.description, /^<p>Each C’Tan Shard knows one power which is unique/);
    assert.deepEqual([ours(powers), powers.system.cost ?? 0, powers.system.damage.enabled ?? false], [[], 0, false]);
  }
});

test("the powers of the C'Tan add the Tier and their Conditions to the damage", async () => {
  const [meteor, fire, quake, stars, arrow, bolt] = POWERS.map((name) => item(name));
  const args = { modifiers: { mortal: [] } };
  run(script(meteor).script, {}, args);
  assert.equal(type(ours(meteor)[0]), "document");
  assert.equal(ours(meteor)[0].system.transferData.documentType, "Item");
  assert.deepEqual(args.modifiers.mortal, [{ label: "Tier", value: 3 }]);

  const gaze = { modifiers: { mortal: [] } };
  run(script(item("Gaze of Death")).script, {}, gaze);
  assert.deepEqual(gaze.modifiers.mortal, [{ label: "2 x Tier", value: 6 }]);
  for (const [kind, more] of [["threat", []], ["vehicle", [{ label: "Voltaic Storm", value: 3 }]]]) {
    const storm = { actor: createActor("Target", { type: kind }), modifiers: { mortal: [] } };
    run(script(item("Voltaic Storm")).script, { effect: { name: "Voltaic Storm" } }, storm);
    assert.deepEqual(storm.modifiers.mortal, more, kind);
  }

  const burns = effectOf(fire, "On Fire");
  assert.equal(type(burns), "damage");
  assert.deepEqual(await apply(burns), { asked: [], log: ["Victim gains onfire"], stays: false });

  // Restrained and Blinded last until the end of the victim's next turn, Prone does not end by itself
  for (const [power, id, gains] of [[quake, "restrained", ["Victim gains prone", "Victim gains restrained"]], [stars, "blinded", ["Victim gains blinded"]]]) {
    assert.equal(ours(power).length, 1);
    const effect = effectOf(power);
    assert.equal(type(effect), "damage");
    assert.deepEqual(await apply(effect), { asked: [], log: gains, stays: true });
    assert.deepEqual((await apply(effect, { has: [id, "prone"], trigger: "endTurn" })).log, ["ends"]);
    assert.deepEqual((await apply(effect, { has: [id, "prone"], trigger: "deleteEffect" })).log, [`Victim loses ${id}`]);
    // A longer one that the victim already has is not cut short
    assert.deepEqual(await apply(effect, { has: [id, "prone"] }), { asked: [], log: [], stays: false });
  }

  // Everyone else within 5m
  assert.equal(type(effectOf(bolt)), "target");
  assert.deepEqual(await apply(effectOf(bolt), { rolls: [4] }), { asked: [], log: [mortal(1)], stays: false });
  assert.deepEqual(await apply(effectOf(bolt), { rolls: [3] }), { asked: [], log: [], stays: false });

  // Time's Arrow only says what happens: the GM removes the target, or rolls the damage if a player spends Wrath
  assert.equal(type(effectOf(arrow)), "target");
  for (const [total, says] of [[10, /does not exceed/], [11, /ceases to exist/]]) {
    const said = [];
    const RealRoll = globalThis.Roll;
    globalThis.Roll = class { constructor(formula) { assert.equal(formula, "1d6 + 6"); } async evaluate() { return { total }; } };
    const victim = createActor("Victim");
    victim.system.combat.wounds.max = 10;
    try {
      assert.equal(await runAsync(script(arrow).script, { actor: victim, effect: {}, script: { message: (text) => said.push(text) } }), false);
    } finally { globalThis.Roll = RealRoll; }
    assert.equal(said.length, 1);
    assert.match(said[0], says);
  }
});

test("Burning Omen deals its Mortal Wounds, and an Agility test keeps the fire off", async () => {
  const omen = effectOf(item("Burning Omen", "Avatar of Kaela Mensha Khaine"), "Burning Omen [1d3]");
  assert.equal(omen.system.transferData.area.radius, "6");
  const avatar = createActor("Avatar", { side: 2 });
  assert.ok(skips(omen, avatar, avatar), "the slain Avatar is not a victim");
  assert.ok(!skips(omen, createActor("Friend", { side: 2 }), avatar), "all creatures, so friends as well");
  assert.deepEqual(await apply(omen, { rolls: [2] }), { asked: ["agility DN 3"], log: [mortal(2), "Victim gains onfire"], stays: false });
  assert.deepEqual((await apply(omen, { rolls: [2], passes: true })).log, [mortal(2)]);
  assert.deepEqual(await apply(omen, { rolls: [2], victim: createActor("Victim", { type: "vehicle" }) }), { asked: [], log: [mortal(2)], stays: false });
});

test("Agonise Machine Spirits restrains vehicles only", async () => {
  const agonise = effectOf(item("Agonise Machine Spirits", "Vashtorr the Arkifane"), "Restrained");
  assert.ok(skips(agonise, createActor("Victim")) && !skips(agonise, createActor("Victim", { type: "vehicle" })));
  assert.deepEqual((await apply(agonise)).log, ["Victim gains restrained"]);
});

test("Desecration of Worlds rolls 1d6 for whoever it is applied to", async () => {
  const desecration = effectOf(item("Desecration of Worlds"));
  assert.equal(type(desecration), "target");
  assert.deepEqual(await apply(desecration, { rolls: [6] }), { asked: [], log: [mortal(1), "Victim gains staggered"], stays: false });
  for (const face of [1, 5]) assert.deepEqual(await apply(desecration, { rolls: [face] }), { asked: [], log: [], stays: false });
});

test("Psychic Maelstrom throws whoever fails the Strength test", async () => {
  const maelstrom = effectOf(item("Psychic Maelstrom"));
  assert.equal(maelstrom.system.transferData.area.radius, "6");
  assert.ok(skips(maelstrom, createActor("Friend", { side: 2 })) && skips(maelstrom, createActor("Tank", { type: "vehicle" })) && !skips(maelstrom, createActor("Victim")));
  assert.deepEqual(await apply(maelstrom, { rolls: [3] }), { asked: ["strength DN 4"], log: ["Victim gains prone", mortal(3)], stays: false });
  assert.deepEqual((await apply(maelstrom, { passes: true })).log, []);
});

test("Phantasmagoria rolls 1d6 for whoever fails the Terror test", async () => {
  const visions = effectOf(item("Phantasmagoria"));
  assert.equal(visions.system.transferData.area.radius, "10");
  assert.ok(skips(visions, createActor("Friend", { side: 2 })) && skips(visions, createActor("Tank", { type: "vehicle" })) && !skips(visions, createActor("Victim")));
  const asked = ["terror DN 5"];
  assert.deepEqual(await apply(visions, { passes: true }), { asked, log: [], stays: false });
  for (const face of [1, 2]) assert.deepEqual(await apply(visions, { rolls: [face, 3] }), { asked, log: ["Victim gains terror", mortal(3)], stays: false });
  for (const face of [3, 4]) assert.deepEqual((await apply(visions, { rolls: [face] })).log, ["Victim gains terror", "Victim gains restrained"]);
  for (const face of [5, 6]) assert.deepEqual((await apply(visions, { rolls: [face] })).log, ["Victim gains terror", "Victim gains frenzied", "Victim loses terror"]);
  assert.deepEqual((await apply(visions, { rolls: [6], has: ["terror"] })).log, ["Victim gains frenzied"], "Terror from something else stays");
});

test("Roadkilla costs its owner 1 Ruin", async () => {
  const roadkilla = effectOf(item("Roadkilla"), "Roadkilla [1d3]");
  assert.ok(type(roadkilla) === "target" && roadkilla.system.transferData.testIndependent);
  assert.ok(roadkilla.system.scriptData.some((s) => /sourceActor/.test(code(s.script)) && /spend\("system\.resources\.ruin", 1\)/.test(code(s.script))));
  assert.deepEqual(await apply(roadkilla, { rolls: [2] }), { asked: [], log: ["Victim gains prone", mortal(2)], stays: false });
});
