// The printed content that the fork lacked, added on the maintainer's word (30 December 2026)
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { code, folders, item, items, run, runAsync, script, threat, threats } from "./packs.mjs";
import { clearLog, createActor, createWeapon, createWorld, installFoundry, log, token } from "./world.mjs";

beforeEach(() => {
  installFoundry(createWorld("melee"));
  clearLog();
});

const sum = ({ base = 0, rating = 0, bonus = 0 }) => base + rating + bonus;
const skill = (system, name) => sum(system.attributes[system.skills[name].attribute]) + sum(system.skills[name]);
const sheet = (name) => ({ name, system: structuredClone(threat(name).system) });
const quiet = { message() {}, getChatData: () => ({}) };

test("every printed trait, artefact, relic and upgrade is an item", () => {
  const folder = (name) => items.filter((i) => i.folder === items.find((o) => o.name === name).folder).length;
  assert.equal(folder("Alien Cunning"), 13);
  assert.equal(folder("The Norn Crown"), 18); // 17 artefacts. The Miasma Cannon has a second profile
  assert.equal(folder("Voracious Ammunition [Monster]"), 10);
  assert.equal(folder("The Humble Stave"), 29);
  assert.equal(folder("Drone Dock"), 4);
  assert.equal(folder("Star Engines"), 6);
  for (const name of ["Splintered Genius (Archon)", "Master Succubus (Succubus)", "Alchemical Maestro (Haemonculus)", "Soul Thirst (Archon)", "Ancient Evil (Archon)", "Armoured Tracks", "Mutation"]) assert.ok(item(name));
});

test("every item is in a folder of its faction, and the factions are those of the Threats", () => {
  const all = folders("items");
  const factions = Object.fromEntries(folders("threats").map((f) => [f.name, f.sort]));
  const top = all.filter((f) => !f.folder);
  for (const faction of top) {
    assert.equal(faction.sort, factions[faction.name], `${faction.name} stands where the Threats have it`);
    assert.ok(all.some((f) => f.folder === faction._id), `${faction.name} has folders`);
  }
  assert.deepEqual(items.filter((i) => !all.some((f) => f._id === i.folder && f.folder)).map((i) => i.name), [], "no item stands beside the folders");
  assert.equal(new Set(all.map((f) => f.path)).size, all.length, "no two folders have the same place and name");
  for (const { path } of all) {
    const names = path.split(" / ");
    assert.ok(names.length <= 3, path);
    // "Necrons / Necron Adversary Traits" says it twice
    const faction = names[0].replace(/s$| Empire$/, "");
    assert.ok(!names.slice(1).some((name) => name.includes("—") || name.startsWith(faction)), path);
  }
  const has = (path) => assert.ok(all.some((f) => f.path === path), path);
  for (const path of ["Heretic Astartes / Chaos Cults", "Heretic Astartes / Chaos Prayers", "Heretic Astartes / Death Guard / Relics of Decay", "Necrons / Cryptek Arcana", "Orks / Shiny Gubbinz", "Daemonic Legions / Khorne / Relics of Khorne", "The Seraphon / Celestial Discipline"]) has(path);
});

test("Warrior Elites finds the folder of the Regimental Doctrines", async () => {
  const [, name] = code(script(item("Warrior Elites", "Sergeant Lukas Bastonne")).script).match(/getName\("([^"]+)"\)/);
  const found = folders("items").filter((f) => f.name === name);
  assert.deepEqual(found.map((f) => f.path), ["Astra Militarum / Regimental Doctrines"]);
  assert.ok(items.some((i) => i.folder === found[0]._id && i.name === "Born Soldiers"));
});

test("the added stat blocks show the printed numbers", () => {
  const print = {
    "Kabalite Agent": { att: [4, 3, 6, 6, 4, 3, 2], wounds: 7, shock: 6, speed: 8, ruin: 1, skills: { awareness: 8, intimidation: 8, ballisticSkill: 8, weaponSkill: 8, tech: 6 } },
    Squigosaur: { att: [13, 13, 4, 4, 6, 1, 1], wounds: 21, shock: 10, speed: 10, ruin: 0, skills: { awareness: 9, weaponSkill: 11, stealth: 10 } },
    "Big Chompa": { att: [13, 14, 4, 4, 6, 1, 1], wounds: 22, shock: 10, speed: 10, ruin: 0, skills: { awareness: 9, weaponSkill: 11 } },
    "Spanner (Burna Boyz)": { att: [6, 7, 4, 3, 3, 2, 1], wounds: 11, shock: 5, speed: 5, ruin: 0, skills: { awareness: 5, intimidation: 6, tech: 7, ballisticSkill: 5, weaponSkill: 7, cunning: 6 } },
    "Spanner (Loota Boyz)": { att: [6, 7, 4, 3, 3, 2, 1], wounds: 11, shock: 5, speed: 5, ruin: 0, skills: { awareness: 5, tech: 7, ballisticSkill: 5 } },
    "Shroud Runner": { att: [2, 3, 6, 5, 4, 3, 1], wounds: 7, shock: 6, speed: 8, ruin: 0, skills: { pilot: 8, stealth: 8, awareness: 8 } },
  };
  for (const [name, { att, wounds, shock, speed, ruin, skills }] of Object.entries(print)) {
    const { system } = threat(name);
    assert.deepEqual(Object.values(system.attributes).map(sum), att, name);
    assert.deepEqual([system.combat.wounds.max, system.combat.shock.max, system.combat.speed, system.resources.ruin], [wounds, shock, speed, ruin], name);
    for (const [key, score] of Object.entries(skills)) assert.equal(skill(system, key), score, `${name}: ${key}`);
  }
  const { combat, mnvr } = threat("Warbike ov da Aporkalypse").system;
  // 2 of the printed 67 come from EVIL SUNZ
  assert.deepEqual([combat.speed + 2, mnvr, combat.resilience.total, combat.wounds.max, combat.size], [67, 5, 12, 17, "huge"]);
  for (const [name, weapon, total] of [["Kabalite Agent", "Many Blades", 6], ["Squigosaur", "Squigosaur Jaws", 16], ["Big Chompa", "Squigosaur Jaws", 16]]) {
    assert.equal(item(weapon, name).system.damage.base + sum(threat(name).system.attributes.strength), total, `${name}: ${weapon}`);
  }
  assert.deepEqual(item("Squigosaur Jaws", "Big Chompa").system.traits, [{ name: "mortal", rating: "4" }]);
});

test("Spanner weapons are on the Spannerz, not on the Boyz", () => {
  for (const name of ["Burna Boy", "Loota Boy"]) assert.ok(!threat(name).items.some((i) => i.name === "Kustom Mega-Blasta"), name);
  for (const name of ["Spanner (Burna Boyz)", "Spanner (Loota Boyz)"]) {
    assert.ok(threat(name).items.some((i) => i.name === "MEK" && i.type === "keyword"), name);
    assert.ok(item("Kustom Mega-Blasta", name) && item("Stikkbomb", name));
  }
});

test("dice of Salvo are rolled for all seven weapons that print them", () => {
  const rolled = threats.flatMap((t) => (t.items ?? []).filter((i) => i.effects?.some((e) => e.name.startsWith("Salvo ["))).map((i) => `${t.name}: ${i.name}`));
  assert.deepEqual(rolled.sort(), [
    "Loota Boy: Deffgun", "Skryre Gunner: Warpfire Thrower", "Skryre Gunner: Warpshot Gatling Gun", "Skryre Stormfiend: Warpfire Thrower",
    "Skryre Stormfiend: Warpshot Gatling Gun", "Warbike ov da Aporkalypse: Dakkakannons", "Wazdakka Gutzmek: Dakkakannons",
  ]);
});

test("Chameleonic Mutation trains Stealth only where the Tyranid has no score in it", () => {
  const trained = (name) => {
    const actor = sheet(name);
    run(script(item("Chameleonic Mutation [Kraken]"), "Stealth").script, { actor });
    return skill(actor.system, "stealth");
  };
  assert.equal(skill(threat("Tyrant Guard").system, "stealth"), 10); // Default 10
  assert.equal(trained("Tyrant Guard"), 14);
  assert.equal(trained("Lictor"), skill(threat("Lictor").system, "stealth"));
});

test("Tyranids that adapt once wounded do so only then", () => {
  for (const [name, field] of [["Adaptive Biology", (s) => s.combat.resilience.bonus], ["Hyper-Adaptive Biology [Gorgon]", (s) => s.attributes.toughness.bonus]]) {
    for (const [wounds, bonus] of [[0, 0], [1, 2]]) {
      const actor = createActor("Tyranid");
      actor.system.combat.wounds.value = wounds;
      run(script(item(name)).script, { actor });
      assert.equal(field(actor.system), bonus, `${name}, ${wounds} Wounds`);
    }
  }
});

test("Enhanced Resistance ignores AP -1 and -2, and no more", () => {
  for (const [ap, left] of [[0, 0], [1, 0], [2, 0], [3, 3]]) {
    const args = { ap, modifiers: { ap: [] } };
    run(script(item("Enhanced Resistance [Swarm]")).script, { effect: {} }, args);
    assert.equal(args.modifiers.ap.reduce((total, mod) => total + mod.value, ap), left, `AP -${ap}`);
  }
});

test("Slayer Sabres harm those they wound but do not slay, at the end of the Tyranid's turn", async () => {
  const sabres = item("Slayer Sabres [Leviathan]");
  const struck = async (wounds) => {
    const victim = createActor("Victim", { side: 2 }); // 4 of 10 Wounds suffered
    clearLog();
    await runAsync(script(sabres, "Wounded but Not Slain").script, { item: sabres }, { wounds, mortal: 0, actor: victim, modifiers: { wounds: [] } });
    return log.some((line) => line.startsWith("Victim gets"));
  };
  assert.deepEqual([await struck(0), await struck(3), await struck(7)], [false, true, false]);

  const tyranid = createActor("Tyranid");
  for (const [turn, harmed] of [[tyranid, false], [createActor("Next"), true]]) {
    const victim = createActor("Victim");
    clearLog();
    const context = { actor: victim, effect: { specifier: "1d3", sourceActor: tyranid, async delete() {} }, script: quiet };
    await runAsync(script(sabres, "At the End of the Tyranid's Turn").script, context, { combat: { combatant: { actor: turn } } });
    assert.equal(log.some((line) => line.startsWith("Victim takes")), harmed, turn.name);
  }
});

test("the Norn Crown and a Synapse Creature spare Tyranids the test for Instinctive Behaviour", async () => {
  const lurk = threats.flatMap((t) => t.items ?? []).find((i) => i.name === "Instinctive Behaviour (Lurk)");
  for (const [nearby, tested] of [["Something Else", true], ["Synapse Creature", false], ["The Norn Crown", false]]) {
    const actor = createActor("Termagant");
    actor.effects = [{ name: nearby }];
    clearLog();
    await runAsync(script(lurk, "Lurk").script, { actor, effect: { name: "Lurk" } });
    assert.equal(log.some((line) => /tests resolve/.test(line)), tested, nearby);
  }
});

test("Synaptic Enhancement gives both auras by their own names, and Synaptic Lynchpin widens the first", () => {
  const names = item("Synaptic Enhancement [Monster]").effects.map((e) => e.name);
  assert.deepEqual(names, ["Synaptic Enhancement [Monster]", "Synapse Creature", "Shadow in the Warp"]);
  const synapse = structuredClone(item("Synaptic Enhancement [Monster]").effects[1]);
  synapse._source = structuredClone(synapse);
  const actor = { items: { contents: [{ effects: { contents: [synapse] } }] } };
  for (let prepared = 0; prepared < 2; prepared++) run(script(item("Synaptic Lynchpin")).script, { actor });
  assert.equal(synapse.system.transferData.area.radius, "35");
});

test("Solid-Image Projection Unit stops the first damage of each turn", async () => {
  const actor = createActor("Commander");
  const { script: first } = script(item("Solid-Image Projection Unit"), "First Determination Each Turn");
  const hit = async (determination) => {
    const args = { wounds: 3, shock: 1, mortal: 0, updateObj: {}, report: { determination, breakdown: [] } };
    await runAsync(first, { actor }, args);
    const flag = args.updateObj["flags.world.solidImage"];
    if (flag) actor.getFlag = () => flag;
    return args.wounds;
  };
  assert.deepEqual([await hit(undefined), await hit({}), await hit({})], [3, 0, 3]);
  game.combat.turn += 1;
  assert.equal(await hit({}), 0);
});

test("the Spectral Shield counts LAS weapons by keyword or name", () => {
  for (const [name, words, stopped] of [["Lasgun", "", true], ["Long Las", "", true], ["Hornet Pulse Laser", "", true], ["Hot-Shot Volley Gun", "LAS, IMPERIUM", true], ["Plasma Gun", "PLASMA", false], ["Blaster", "", false]]) {
    const args = { ap: 2, modifiers: { ap: [] }, test: { weapon: { name, system: { keywords: words } } } };
    run(script(item("Spectral Shield")).script, { effect: {} }, args);
    assert.equal(args.modifiers.ap.length === 1, stopped, name);
  }
});

test("a Crystal Targeting Matrix adds half the crew's Psychic Mastery, and at least 1", () => {
  for (const [ratings, bonus] of [[[], 1], [[0], 1], [[5, 2], 3]]) {
    const weapon = createWeapon("ranged");
    const documents = ratings.map((rating) => ({ system: { skills: { psychicMastery: { rating } } } }));
    run(script(item("Crystal Targeting Matrix")).script, { actor: { type: "vehicle", system: { complement: { documents } } } }, { item: weapon });
    assert.equal(weapon.system.attack.bonus, bonus, String(ratings));
  }
});

test("a Crystal Targeting Matrix does nothing on a person, and accepts a pilot from a compendium", () => {
  const added = (actor) => {
    const weapon = createWeapon("ranged");
    run(script(item("Crystal Targeting Matrix")).script, { actor }, { item: weapon });
    return weapon.system.attack.bonus;
  };
  assert.equal(added({ type: "threat", system: { skills: { psychicMastery: { rating: 6 } } } }), 0);
  // The system keeps such a pilot as a Promise: fault 6 in docs/system-faults.txt
  assert.equal(added({ type: "vehicle", system: { complement: { documents: [Promise.resolve({})] } } }), 1);
});

// The system does not run the traits of a power (fault 18), so the power's own effect holds their scripts
test("a psychic power runs the scripts of its traits", async () => {
  const labels = (name) => item(name).effects.filter((e) => e.system.transferData.documentType === "Item").map((e) => [e.name, e.system.scriptData.map((s) => `${s.trigger} ${s.label}`)]);
  assert.deepEqual(labels("Doombolt"), [["Doombolt", ["dialog Willpower", "applyDamage Agonising", "applyDamage Corrupting"]]]);
  assert.deepEqual(labels("Cosmic Crush"), [["Cosmic Crush", ["dialog Grav", "applyDamage Staggered", "preApplyDamage Mortal (1)"]]]);
  assert.deepEqual(labels("Comet's Call"), [["Comet's Call", ["preApplyDamage Mortal (1)"]]]);
  assert.deepEqual(labels("Stellar Tempest"), [["Stellar Tempest", ["preApplyDamage Mortal (1)"]]]);

  const hit = async (name, label, { exhausted = false, corruption = { current: 2 } } = {}) => {
    const conditions = new Set(exhausted ? ["exhausted"] : []);
    const actor = { system: { corruption }, hasCondition: (c) => conditions.has(c), addCondition: async (c) => conditions.add(c) };
    const args = { actor, wounds: 4, shock: 0, mortal: 0, updateObj: {}, report: { breakdown: [] }, modifiers: { shock: [], mortal: [] }, damageRoll: { result: { dice: [6, 6, 5, 2].map((result) => ({ result })) } } };
    const { script: body } = item(name).effects.flatMap((e) => e.system.scriptData).find((s) => s.label === label);
    await runAsync(body, { effect: { name }, script: { label }, item: item(name) }, args);
    return { shock: args.modifiers.shock.map((m) => [m.label, m.value]), mortal: args.modifiers.mortal.map((m) => m.value), corruption: args.updateObj["system.corruption.current"], staggered: conditions.has("staggered") };
  };
  assert.deepEqual((await hit("Doombolt", "Agonising")).shock, [["Agonising", 4]]);
  assert.deepEqual((await hit("Doombolt", "Agonising", { exhausted: true })).shock, []);
  assert.equal((await hit("Doombolt", "Corrupting")).corruption, 4);
  assert.equal((await hit("Doombolt", "Corrupting", { corruption: null })).corruption, undefined, "a vehicle has no Corruption");
  assert.equal((await hit("Cosmic Crush", "Staggered")).staggered, true);
  for (const name of ["Comet's Call", "Cosmic Crush", "Stellar Tempest"]) assert.deepEqual((await hit(name, "Mortal (1)")).mortal, [2], name);

  const args = { fields: { ed: { value: 2 } }, target: { system: { combat: { resilience: { total: 9 } } } } };
  run(item("Cosmic Crush").effects[0].system.scriptData[0].script, {}, args);
  assert.equal(args.fields.ed.value, 7);
});

test("what a vehicle adds to an attack is on its weapons, because only the crew and the weapon take part in the test", () => {
  for (const vehicle of threats.filter((t) => t.type === "vehicle")) {
    for (const { system } of vehicle.items.flatMap((i) => i.effects ?? [])) {
      if (system.transferData.type !== "document" || system.transferData.documentType !== "Actor") continue;
      for (const s of system.scriptData) assert.ok(s.options?.targeter || !/^dialog$|roll|compute|preApply|applyDamage/i.test(s.trigger), `${vehicle.name}: ${s.label}`);
    }
  }
  for (const weapon of threat("TX-78 Skyray Gunship").items.filter((i) => i.type === "weapon")) {
    const { transferData, scriptData } = weapon.effects.find((e) => e.name === "Velocity Tracker").system;
    assert.equal(transferData.documentType, "Item", weapon.name);
    for (const flies of [true, false]) {
      const target = createActor("Target", { type: "vehicle", keywords: flies ? ["FLYER"] : [] });
      assert.equal(Boolean(run(scriptData[0].options.activateScript, {}, { target, weapon: { isRanged: true } })), flies, weapon.name);
    }
  }
});

test("Star Engines and Vectored Engines change the vehicle's own traits", () => {
  const list = [{ name: "turboBoost", rating: 6 }];
  const actor = { system: { traits: { list, has: (name) => list.find((t) => t.name === name) } } };
  assert.ok(item("Star Engines").effects[0].disabled);
  run(script(item("Star Engines")).script, { actor });
  for (let prepared = 0; prepared < 2; prepared++) run(script(item("Vectored Engines")).script, { actor });
  assert.deepEqual(list, [{ name: "turboBoost", rating: 8 }, { name: "allTerrain" }]);
});

test("Armoured Tracks help against attacks that roll 1 ED", () => {
  for (const [ed, bonus] of [[0, 0], [1, 2], [2, 0]]) {
    const args = { damageRoll: { result: { ed } }, modifiers: { resilience: [] } };
    run(script(item("Armoured Tracks", "Rogal Dorn Battle Tank")).script, { effect: {} }, args);
    assert.equal(args.modifiers.resilience.reduce((total, mod) => total + mod.value, 0), bonus, `${ed} ED`);
  }
});

test("the Kindled Blade reaches allies with the Bonding Ritual only", async () => {
  const blade = item("The Kindled Blade");
  const bearer = createActor("Fireblade");
  const people = [["Shas'la", 1, true], ["Kroot", 1, false], ["Enemy", 2, true]].map(([name, side, bonded]) => {
    const actor = createActor(name, { side });
    actor.items = bonded ? [{ name: "Ta’lissera Bonding Ritual" }] : [];
    return token(actor);
  });
  canvas.tokens.placeables = people;
  clearLog();
  await runAsync(script(blade, "Raise the Blade").script, { actor: bearer, item: blade });
  assert.deepEqual(log, ["Shas'la gets The Kindled Blade (Raised)"]);
});
