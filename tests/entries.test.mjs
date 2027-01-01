// A rule, power or weapon with an entry of its own in a PDF is an item of its own in the compendium
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { folders, item, items, run, runAsync, script, threats } from "./packs.mjs";
import { clearLog, createActor, createFields, createWeapon, createWorld, installFoundry, log } from "./world.mjs";

beforeEach(() => {
  installFoundry(createWorld("ranged"));
  clearLog();
});

const tree = folders("items");
const inFolder = (path) => items.filter((i) => tree.find((f) => f._id === i.folder)?.path === path);
const changes = (i) => i.effects.flatMap((e) => e.system.changes ?? []).map((c) => [c.key, Number(c.value)]);
// What an option does to a dialog: hidden, offered, or ticked by itself
function offer(option, { fields, ...args } = {}, context = {}) {
  args = { actor: createActor("Bearer"), context: { flags: {} }, flags: {}, targetTokens: [], fields: createFields(fields), ...args };
  const { hideScript, activateScript } = option.options;
  if (hideScript && run(hideScript, context, args)) return "hidden";
  const ticked = Boolean(activateScript && run(activateScript, context, args));
  const before = structuredClone(args.fields);
  run(option.script, context, args);
  return { ticked, before, after: args.fields };
}
const adds = (offered, key) => (key === "ed" || key === "ap" ? offered.after[key].value - offered.before[key].value : offered.after[key] - offered.before[key]);
const shooting = { weapon: createWeapon("ranged") };
const fighting = { weapon: createWeapon("melee") };

// ---------------------------------------------------------------- Names and places

test("no name begins with a word and a colon", () => {
  const lists = threats.flatMap((t) => (t.system.mob?.abilities?.list ?? []).map((a) => a.name));
  for (const name of [...items, ...threats.flatMap((t) => t.items)].map((i) => i.name).concat(lists)) assert.doesNotMatch(name, /^[^:]{2,40}: /);
});

test("the Dynasties, Clans, Legions, Warbands and Philosophies are items", () => {
  const names = (path) => inFolder(path).map((i) => i.name).sort();
  assert.deepEqual(names("Necrons / Dynasties"), ["Mephrit", "Nephrekh", "Nihilakh", "Novokh", "Sautekh", "Szarekhan"]);
  assert.deepEqual(names("Orks / Clans"), ["Bad Moons", "Blood Axes", "Deathskulls", "Evil Sunz", "Freebooterz", "Goffs", "Snakebites"]);
  assert.deepEqual(names("T’au Empire / Philosophies of War"), ["Kauyon", "Mont’ka"]);
  assert.deepEqual(names("Heretic Astartes / Renegade Warbands / Abilities"), ["Brazen Beasts", "Crimson Slaughter", "The Flawless Host", "The Purge", "The Scourged"]);
  for (const i of inFolder("T’au Empire / Philosophies of War")) assert.deepEqual([i.system.abilityType, i.system.cost], ["ruin", 1]);
});

const WEAPONS = {
  "Astra Militarum / Vehicle Weapons": {
    "Castigator Gatling Cannon": "11 +3ED / AP -1 / 12-24-36 / 12 / mounted, rapidFire 4, sustained",
    "Oppressor Cannon": "20 +4ED / AP -3 / 45-90-135 / 0 / blast 10, mounted",
    "Pulveriser Cannon": "16 +3ED / AP -2 / 12-24-36 / 0 / blast 6, mounted",
    "Twin Battle Cannon": "16 +6ED / AP -3 / 36-72-108 / 0 / blast 10, mounted",
  },
  "Asuryani / Vehicle Weapons": {
    "Hornet Pulse Laser": "15 +2ED / AP -2 / 18-36-54 / 2 / mounted, rapidFire 1",
    "Nightfire Missile Array": "10 +4ED / AP -1 / 24-48-72 / 6 / barrage, blast 10, inflict Pinned, mounted",
    "Phoenix Missile Array": "13 +6ED / AP -3 / 24-48-72 / 6 / barrage, blast 6, mounted",
    "Phoenix Pulse Laser": "18 +3ED / AP -3 / 24-48-72 / 3 / mounted, rapidFire 2",
  },
  "Drukhari / Vehicle Weapons": {
    "Dark Scythe": "16 +2ED / AP -4 / 12-24-36 / 3 / brutal, mounted",
    "Implosion Missile": "13 +6ED / AP -3 / 24-48-72 / 0 / blast 4, brutal, mortal 1d3, mounted",
    "Monoscythe Missile": "13 +5ED / AP 0 / 24-48-72 / 0 / blast 10, mounted",
    "Necrotoxin Missile": "5 +8ED / AP 0 / 24-48-72 / 0 / blast 12, fleshbane, inflict Pinned, mounted",
    "Shatterfield Missile": "15 +6ED / AP -2 / 24-48-72 / 0 / blast 6, inflict Staggered, mounted, tearing",
    "Void Lance": "18 +5ED / AP -4 / 18-36-54 / 1 / brutal, lance, mounted",
    "Void Mine": "18 +6ED / AP -4 / 12-24-36 / 0 / blast 10, brutal, lance, mounted",
  },
  "Heretic Astartes / Death Guard / Weapons": {
    "Balesword": "5 +4ED / AP -3 / melee / 0 / inflict Poisoned 4, parry",
    "Blight Grenade": "10 +4ED / AP 0 / x4 / 0 / blast 6, inflict Poisoned 4",
    "Plague Spewer": "12 +2ED / AP -1 / 4-8-12 / 2 / flamer, heavy 6, inflict Poisoned 4",
  },
  "Heretic Astartes / Emperor's Children / Weapons": {
    "Blastmaster (Single Frequency)": "16 +2ED / AP -2 / 24-48-72 / 1 / blast 6, cacophony, heavy 6",
    "Blastmaster (Varied Frequency)": "10 +1ED / AP -1 / 18-36-54 / 1 / blast 10, cacophony, heavy 6",
    "Doom Siren": "12 +1ED / AP -2 / 4-8-12 / 1 / assault, blast 6, cacophony",
    "Sonic Blaster": "10 +1ED / AP 0 / 12-24-36 / 3 / assault, cacophony",
  },
  "Heretic Astartes / Heavy Weapons": {
    "Havoc Autocannon": "16 +2ED / AP -2 / 24-48-72 / 3 / heavy 6",
    "Heavy Bolter": "12 +2ED / AP -1 / 18-36-54 / 3 / brutal, heavy 4, rapidFire 4",
    "Heavy Flamer": "12 +2ED / AP -1 / 4-8-12 / 2 / flamer, heavy 6",
    "Lascannon": "18 +3ED / AP -3 / 24-48-72 / 1 / heavy 8, reliable",
    "Missile Launcher (Frag)": "12 +5ED / AP 0 / 24-48-72 / 0 / blast 10, heavy 6",
    "Missile Launcher (Krak)": "16 +6ED / AP -2 / 24-48-72 / 0 / blast 4, heavy 6",
    "Mk I Heavy Plasma Gun": "15 +2ED / AP -3 / 18-36-54 / 2 / barrage, blast 2, heavy 8, supercharge, volatile 1",
    "Reaper Chaincannon": "12 +1ED / AP -1 / 12-24-36 / 8 / heavy 6, rapidFire 3, sustained",
  },
  "Heretic Astartes / Special Weapons": {
    "Flamer": "10 +1ED / AP 0 / 4-8-12 / 1 / assault, flamer",
    "Meltagun": "16 +2ED / AP -4 / 6-12-18 / 1 / assault, melta",
    "Mk I Plasma Gun": "15 +4ED / AP -3 / 12-24-36 / 2 / rapidFire 2, volatile 1d6",
  },
  "Necrons / Vehicle Weapons": {
    "Death Ray": "18 +4ED / AP -3 / 12-24-36 / 0 / mounted",
    "Gauss Cannon": "14 +2ED / AP -3 / 12-24-36 / 3 / gauss, heavy 5",
    "Gauss Flux Arc": "12 +2ED / AP -2 / 15-30-45 / 6 / gauss, mounted, rapidFire 3",
    "Particle Whip": "26 +3ED / AP -3 / 18-36-54 / 0 / blast 10, mounted, reliable",
    "Tesla Cannon": "14 +2ED / AP 0 / 15-30-45 / 3 / mounted, tesla",
    "Tesla Destructor": "15 +3ED / AP 0 / 18-36-54 / 5 / mounted, tesla",
  },
  "T’au Empire / Ranged Weapons": {
    "Accelerator Burst Cannon": "13 +2ED / AP -1 / 9-18-27 / 8 / assault, mounted, rapidFire 4",
    "Airbursting Fragmentation Projector": "10 +4ED / AP 0 / 9-18-27 / 0 / blast 6, heavy 6, indirect",
    "Burst Cannon": "12 +1ED / AP 0 / 9-18-27 / 6 / assault, heavy 4, rapidFire 3",
    "Cyclic Ion Blaster": "15 +1ED / AP -2 / 9-18-27 / 4 / assault, heavy 6, supercharge",
    "Cyclic Ion Raker": "15 +2ED / AP -2 / 18-36-54 / 6 / mounted, supercharge",
    "EMP Grenade": "7 +2ED / AP 0 / x4 / 0 / blast 2, special",
    "Fireblade Pulse Rifle": "12 +2ED / AP -2 / 18-36-54 / 2 / rapidFire 2, reliable",
    "Fusion Blaster": "16 +2ED / AP -4 / 9-18-27 / 1 / assault, melta",
    "Fusion Collider": "18 +2ED / AP -4 / 12-24-36 / 3 / melta, mounted",
    "Fusion Grenade": "13 +4ED / AP -1 / x4 / 0 / blast 2",
    "Heavy Burst Cannon": "13 +2ED / AP -2 / 18-36-54 / 12 / mounted, rapidFire 6",
    "Heavy Rail Rifle": "18 +6ED / AP -4 / 30-60-90 / 2 / mortal 1, mounted",
    "High Output Burst Cannon": "12 +1ED / AP -1 / 9-18-27 / 10 / assault, heavy 6, rapidFire 5",
    "High-yield Missile Pod": "14 +2ED / AP -2 / 15-30-45 / 4 / barrage, blast 2, mounted",
    "Ion Accelerator": "15 +3ED / AP -3 / 36-72-108 / 6 / mounted, supercharge",
    "Ion Cannon": "15 +2ED / AP -2 / 30-60-90 / 4 / barrage, blast 6, mounted, supercharge",
    "Ion Rifle": "15 +1ED / AP -2 / 15-30-45 / 3 / heavy 4, supercharge",
    "Long-Barrelled Burst Cannon": "12 +1ED / AP 0 / 18-36-54 / 4 / mounted, rapidFire 2",
    "Longshot Pulse Rifle": "12 +1ED / AP -2 / 24-48-72 / 1 / rapidFire 1, sniper 2",
    "Markerlight": "0 +0ED / AP 0 / 18-36-54 / 0 / markerlight",
    "Missile Pod": "14 +2ED / AP -1 / 18-36-54 / 2 / barrage, blast 2, heavy 6",
    "Neutron Blaster": "11 +2ED / AP -3 / 9-18-27 / 2 / assault, rad 1",
    "Photon Grenade": "0 +0ED / AP 0 / x4 / 0 / blast 6",
    "Piranha Burst Cannon": "13 +1ED / AP 0 / 9-18-27 / 6 / mounted, rapidFire 3",
    "Piranha Fusion Blaster": "16 +3ED / AP -4 / 9-18-27 / 1 / assault, melta",
    "Plasma Rifle": "16 +3ED / AP -3 / 12-24-36 / 1 / assault, heavy 4",
    "Pulse Blaster (Long)": "10 +1ED / AP 0 / 24-24-24 / 2 / assault, spread",
    "Pulse Blaster (Med)": "12 +1ED / AP -1 / 16-16-16 / 2 / assault, spread",
    "Pulse Blaster (Short)": "13 +1ED / AP -2 / 8-8-8 / 2 / assault, spread",
    "Pulse Carbine": "12 +1ED / AP 0 / 12-24-36 / 2 / assault",
    "Pulse Pistol": "12 +1ED / AP 0 / 6-12-18 / 1 / pistol",
    "Pulse Rifle": "12 +1ED / AP -1 / 18-36-54 / 2 / rapidFire 1",
    "Quad Ion Turret": "15 +1ED / AP -2 / 15-30-45 / 8 / mounted, supercharge",
    "Rail Rifle": "16 +3ED / AP -4 / 15-30-45 / 0 / heavy 4, mortal 1, sniper 1",
    "Railgun": "28 +6ED / AP -6 / 36-72-108 / 0 / mortal 3, mounted",
    "Seeker Missile": "18 +4ED / AP -3 / 36-72-108 / 0 / guided, indirect, mounted",
    "Seeker Missile Rack": "18 +4ED / AP -3 / 36-72-108 / 3 / guided, indirect, mounted",
    "Smart Missile System": "12 +2ED / AP 0 / 15-30-45 / 4 / barrage, blast 2, heavy 6, indirect",
    "Swiftstrike Burst Cannon": "13 +1ED / AP -1 / 18-36-54 / 12 / mounted, rapidFire 6",
    "Swiftstrike Railgun": "20 +5ED / AP -4 / 24-48-72 / 2 / mortal 1, mounted",
    "T’au Flamer": "10 +1ED / AP 0 / 6-12-18 / 3 / assault, flamer",
  },
};

test("the weapons of the tables show the printed numbers", () => {
  const traits = (i) => i.system.traits.map((t) => t.name + (t.rating ? ` ${t.rating}` : "")).sort().join(", ");
  const range = ({ category, range: r }) => ({ "grenade-missile": `x${r.thrown}`, melee: "melee" })[category] ?? `${r.short}-${r.medium}-${r.long}`;
  const line = (i) => `${i.system.damage.base} +${i.system.ed.base}ED / AP ${i.system.ap.base} / ${range(i.system)} / ${i.system.salvo} / ${traits(i)}`;
  for (const [path, weapons] of Object.entries(WEAPONS)) assert.deepEqual(Object.fromEntries(inFolder(path).map((i) => [i.name, line(i)]).sort(([a], [b]) => a.localeCompare(b))), weapons, path);
});

// ---------------------------------------------------------------- Dynasties

// What a target's script does to the modifiers of the damage
function struck(option, { mortal = 0, more = [], ap = 0 } = {}) {
  const args = { mortal, ap, actor: createActor("Victim"), modifiers: { mortal: [], ap: [] } };
  run(option.script, { effect: { name: "Rule" } }, args);
  args.modifiers.mortal.push(...more.map((value) => ({ label: "Attacker", value }))); // the attacker's scripts come later
  const sum = (list) => list.reduce((total, { value }) => total + value, 0);
  return { mortal: mortal + sum(args.modifiers.mortal), ap: ap + sum(args.modifiers.ap), args };
}

test("the Dynasties do what they print", () => {
  const [longer, close] = [script(item("Mephrit"), "Longer Ranges"), script(item("Mephrit"), "Target within Close Range")];
  const reach = (weapon) => { run(longer.script, {}, { item: weapon }); return weapon.system.range; };
  assert.deepEqual(reach(createWeapon("ranged")), { short: 14, medium: 28, long: 42 });
  assert.deepEqual(reach(createWeapon("ranged", "Pistol", ["pistol"])), { short: 12, medium: 24, long: 36 });
  assert.deepEqual(reach(createWeapon("melee")), { melee: 1 });
  assert.equal(offer(close, { ...shooting, fields: { range: "medium" } }).ticked, false);
  const near = offer(close, { ...shooting, fields: { range: "short" } });
  assert.deepEqual([near.ticked, adds(near, "ap")], [true, -1]);
  assert.equal(offer(close, fighting), "hidden");

  const roll = offer(script(item("Nephrekh")), { context: { determination: true, flags: {} } });
  assert.deepEqual([roll.ticked, adds(roll, "pool")], [true, 1]);
  assert.equal(offer(script(item("Nephrekh")), shooting), "hidden");

  const charge = offer(script(item("Novokh")), { ...fighting, fields: { charging: true } });
  assert.deepEqual([charge.ticked, adds(charge, "ap")], [true, -1]);
  assert.equal(offer(script(item("Novokh")), fighting).ticked, false);
  assert.equal(offer(script(item("Novokh")), { ...shooting, fields: { charging: true } }), "hidden");
});

test("Szarekhan takes one Mortal Wound off, whoever adds them, and never goes below 0", () => {
  const less = script(item("Szarekhan"), "One Mortal Wound Less");
  assert.equal(struck(less, { mortal: 3 }).mortal, 2);
  assert.equal(struck(less, { mortal: 1 }).mortal, 0);
  assert.equal(struck(less, { mortal: 0 }).mortal, 0);
  assert.equal(struck(less, { mortal: 0, more: [2] }).mortal, 1);
});

// ---------------------------------------------------------------- Clans

test("the Clans do what they print", () => {
  const moons = item("Bad Moons");
  const shoota = createWeapon("ranged");
  for (const s of moons.effects.flatMap((e) => e.system.scriptData)) run(s.script, { actor: createActor("Ork"), effect: { name: "Bad Moons" }, script: s }, { item: shoota });
  assert.deepEqual([shoota.system.range, Number(shoota.system.traits.has("rending")?.rating)], [{ short: 15, medium: 30, long: 45 }, 1]);

  const axes = script(item("Blood Axes"));
  for (const [cover, dn] of [[[], 2], [["halfCover"], 1], [["fullCover"], 0]]) {
    const ork = Object.assign(createActor("Ork"), { statuses: new Set(cover) });
    const far = offer(axes, { ...shooting, target: ork, fields: { distance: 18 } }, { actor: ork });
    assert.deepEqual([far.ticked, adds(far, "difficulty")], [true, dn], String(cover));
    assert.equal(offer(axes, { ...shooting, target: ork, fields: { distance: 17 } }, { actor: ork }).ticked, false);
  }

  assert.deepEqual(changes(item("Deathskulls")), [["system.combat.resilience.bonus", 1]]);
  assert.deepEqual(changes(item("Evil Sunz")), [["system.combat.speed", 2]]);
  assert.deepEqual(changes(item("Goffs")), [["system.attributes.strength.bonus", 1]]);
  const determination = { context: { determination: true, flags: {} } };
  assert.equal(adds(offer(script(item("Deathskulls")), determination), "pool"), 1);
  assert.equal(adds(offer(script(item("Snakebites"), "Snakebites"), determination), "pool"), 3); // Tier 3
  const squig = offer(script(item("Snakebites"), "Snakebites (Squigs)"), { ...fighting, fields: { charging: true } });
  assert.deepEqual([squig.ticked, adds(squig, "ed")], [true, 3]);
});

// ---------------------------------------------------------------- Legions and Warbands

test("the Legions do what they print", () => {
  const ours = createActor("Legionary");
  const alpha = script(item("Alpha Legion"));
  for (const [distance, ticked] of [[12, false], [13, true]]) {
    const seen = offer(alpha, { ...shooting, target: ours, fields: { distance } }, { actor: ours });
    assert.deepEqual([seen.ticked, adds(seen, "difficulty")], [ticked, 1]);
  }
  const aims = offer(script(item("DEATH GUARD")), shooting);
  assert.deepEqual([aims.ticked, aims.after.aim], [true, true]);
  assert.equal(offer(script(item("DEATH GUARD")), fighting), "hidden");

  const iron = item("Iron Warriors");
  const covered = Object.assign(createActor("Target"), { statuses: new Set(["fullCover"]) });
  assert.equal(adds(offer(script(iron, "Ignore Cover"), { ...shooting, target: covered }), "difficulty"), -2);
  assert.equal(offer(script(iron, "Ignore Cover"), { ...shooting, target: createActor("Target") }), "hidden");
  const worse = script(iron, "Count AP as One Lower");
  assert.deepEqual([0, 1, 2, 3].map((ap) => struck(worse, { ap }).ap), [0, 0, 1, 3]);

  const lords = script(item("Night Lords"), "Target Has Fear, Terror or Pinned");
  assert.equal(offer(lords, { ...shooting, target: createActor("Target") }).ticked, false);
  const afraid = offer(lords, { ...shooting, target: Object.assign(createActor("Target"), { statuses: new Set(["terror"]) }) });
  assert.deepEqual([afraid.ticked, adds(afraid, "pool")], [true, 2]);

  assert.equal(struck(script(item("Word Bearers"), "Determination against Mortal Wounds")).args.mortalDetermination, true);
  assert.deepEqual(changes(item("Creations of Bile")), [["system.attributes.strength.bonus", 1], ["system.combat.speed", 1]]);
  assert.deepEqual(changes(item("The Scourged")), [["system.combat.passiveAwareness.bonus", 2]]);
});

test("the Night Lords add up, to no more than the Tier", () => {
  const aura = item("Night Lords").effects.find((e) => e.system.transferData.type === "aura");
  assert.equal(aura.system.transferData.area.radius, "9");
  const args = { flags: {}, context: { resolve: true, flags: {} }, fields: createFields() };
  const dn = [1, 2, 3, 4].map(() => { run(aura.system.scriptData[0].script, {}, args); return args.fields.difficulty - 3; });
  assert.deepEqual(dn, [1, 2, 3, 3]);
});

test("the Night Lords reach friend and foe, but not each other", () => {
  const { filter } = item("Night Lords").effects.find((e) => e.system.transferData.type === "aura").system.transferData;
  const spared = (keywords, ally) => Boolean(run(filter, { actor: { hasKeyword: (k) => [k].flat().some((x) => keywords.includes(x)), sameSideAs: () => ally }, effect: {} }, {}));
  assert.deepEqual([spared([], false), spared(["HERETIC ASTARTES"], true), spared(["NIGHT LORDS"], true), spared(["NIGHT LORDS"], false)], [false, false, true, true]);
});

test("the rule of the Death Guard is on the DEATH GUARD keyword, and Legion is its group", () => {
  const rule = item("DEATH GUARD");
  assert.deepEqual([rule.type, rule.system.group], ["keyword", "LEGION"]);
  const guard = threats.flatMap((t) => t.items.filter((i) => i.type === "keyword" && i.name === "DEATH GUARD"));
  assert.equal(guard.length, 16);
  for (const keyword of guard) assert.deepEqual([keyword.system, script(keyword, "Counts as Aimed").trigger], [rule.system, "dialog"]);
  assert.ok(![...items, ...threats.flatMap((t) => t.items)].some((i) => i.name === "Death Guard [Legion]"), "the talent is gone");
});

test("the Nihilakh give 1 Ruin on every combatant's turn, however many of them there are", async () => {
  const gains = item("Nihilakh").effects.flatMap((e) => e.system.scriptData).find((s) => s.trigger === "updateCombat");
  const necron = (name, { nihilakh = true, isDefeated = false } = {}) => ({ isDefeated, actor: { uuid: name, appliedEffects: nihilakh ? [{ name: "Nihilakh" }] : [] } });
  const ruin = async (combatants, { combatant = {}, update = { turn: 1 }, options = { direction: 1 } } = {}) => {
    let total = 0;
    const counter = game.wng.RuinGloryCounter.changeCounter;
    game.wng.RuinGloryCounter.changeCounter = (by) => { total += by; };
    try {
      for (const { actor } of combatants.filter((c) => c.actor?.appliedEffects.length)) {
        await runAsync(gains.script, { actor, effect: { name: "Nihilakh" }, script: { notification() {} } }, { combat: { combatant, combatants }, update, options });
      }
    } finally { game.wng.RuinGloryCounter.changeCounter = counter; }
    return total;
  };
  const agent = necron("Agent", { nihilakh: false });
  assert.equal(await ruin([agent, necron("A")]), 1, "on anybody's turn");
  assert.equal(await ruin([agent, necron("A"), necron("B")]), 1, "once for two of them");
  assert.equal(await ruin([necron("A", { isDefeated: true }), necron("B")]), 1, "the second when the first has fallen");
  assert.equal(await ruin([necron("A", { isDefeated: true })]), 0, "none left");
  assert.equal(await ruin([{ isDefeated: false, actor: null }, necron("A")]), 1, "beside a token without an actor");
  assert.equal(await ruin([necron("A")], { combatant: null, update: { round: 2, turn: null } }), 0, "a new round, and nobody chosen yet");
  assert.equal(await ruin([necron("A")], { options: { direction: -1 } }), 0, "a step back");
  assert.equal(await ruin([necron("A")], { options: {} }), 0, "somebody joins the combat");
  assert.equal(await ruin([necron("A")], { update: { round: 1, turn: 0 }, options: {} }), 1, "the first turn of the optional turn order");
});

test("Crimson Slaughter gains 1 Ruin on a 5 or more", async () => {
  const slain = script(item("Crimson Slaughter"));
  const own = Roll.prototype.evaluate;
  for (const [result, gains] of [[4, 0], [5, 1], [6, 1]]) {
    let ruin = 0;
    const counter = game.wng.RuinGloryCounter.changeCounter;
    game.wng.RuinGloryCounter.changeCounter = (by) => { ruin += by; };
    Roll.prototype.evaluate = async function () { this.total = result; return this; };
    try { await runAsync(slain.script, { script: { message() {} } }); } finally { Roll.prototype.evaluate = own; game.wng.RuinGloryCounter.changeCounter = counter; }
    assert.equal(ruin, gains, String(result));
  }
});

// ---------------------------------------------------------------- T'au

test("a Photon Grenade blinds until the end of the victim's next turn, and then the Condition goes too", async () => {
  const last = async (grenade, trigger, has = []) => {
    clearLog();
    const actor = Object.assign(createActor("Victim"), { statuses: new Set(has) });
    const results = [];
    for (const s of grenade.effects.flatMap((e) => e.system.scriptData).filter((s) => s.trigger === trigger)) results.push(await runAsync(s.script, { actor, effect: { async delete() { log.push("effect ends"); } } }));
    return [log.join("; "), results.includes(false)];
  };
  const carriers = threats.filter((t) => t.items.some((i) => i.name === "Photon Grenade"));
  assert.equal(carriers.length, 6);
  for (const { name } of carriers) {
    const grenade = item("Photon Grenade", name);
    assert.deepEqual(await last(grenade, "immediate"), ["Victim gains blinded", false], name);
    assert.deepEqual(await last(grenade, "immediate", ["blinded"]), ["", true], name);
    assert.deepEqual(await last(grenade, "endTurn"), ["effect ends", false], name);
    assert.deepEqual(await last(grenade, "deleteEffect"), ["Victim loses blinded", false], name);
  }
  // The grenade's own entry says Staggered as well
  assert.deepEqual(await last(item("Photon Grenade"), "immediate"), ["Victim gains blinded; Victim gains staggered", false]);
  assert.deepEqual(await last(item("Photon Grenade"), "deleteEffect"), ["Victim loses blinded; Victim loses staggered", false]);
});

test("an Ion Cannon is the one of the table, with Supercharge", () => {
  for (const owner of ["TX-7 Hammerhead Gunship", "AX-5-2 Barracuda Superiority Fighter"]) assert.ok(item("Ion Cannon", owner).system.traits.some((t) => t.name === "supercharge"), owner);
});

// ---------------------------------------------------------------- Orders, Ritual Effects and Infernal Pacts

const shape = (i) => i.effects.map((e) => [e.name, e.system.transferData.type]);
const casting = { power: { name: "Power" }, skill: "psychicMastery" };
// An applied effect, as a script sees it. "changed" holds what the script wrote to it, "ended" whether it deleted itself
const applied = (name, sourceActor, flags = {}) => ({
  id: name, name, sourceActor, ended: false,
  updateSource(change) { this.changed = change; },
  async setFlag(scope, key, value) { flags[key] = value; },
  getFlag: (scope, key) => flags[key],
  async delete() { this.ended = true; },
});
const chat = { getChatData: (data) => data, notification() {}, message() {} };

test("Move! Move! Move! adds 1d3 Speed until the turn changes", async () => {
  const order = item("Move! Move! Move!");
  assert.deepEqual(shape(order), [[order.name, "target"]]);
  const effect = applied(order.name);
  assert.notEqual(await runAsync(script(order, "Speed").script, { effect, script: chat, actor: createActor("Guard") }), false);
  assert.deepEqual(effect.changed["system.changes"].map((c) => [c.key, c.type, c.value]), [["system.combat.speed", "add", 3]]);
  const ends = script(order, "For This Action").script;
  await runAsync(ends, { effect }, { options: {} });
  assert.equal(effect.ended, false, "somebody joins the combat");
  await runAsync(ends, { effect }, { options: { direction: 1 } });
  assert.equal(effect.ended, true);
});

test("Remain Vigilant! asks for an Awareness test and adds the Tier to Passive Awareness", async () => {
  const order = item("Remain Vigilant!");
  const guard = createActor("Guard");
  const effect = applied(order.name);
  assert.notEqual(await runAsync(script(order, "Awareness Test").script, { effect, actor: guard }), false);
  assert.ok(log.includes('Guard tests "awareness"'));
  run(script(order, "Passive Awareness").script, { actor: guard });
  assert.equal(guard.system.combat.passiveAwareness.bonus, 3);
  assert.equal(script(order, "Until the Start of Its Next Turn").trigger, "startTurn");
  // An order may go to a vehicle, which has neither
  const tank = Object.assign(createActor("Tank", { type: "vehicle" }), { setupSkillTest() { assert.fail("a vehicle cannot test"); } });
  delete tank.system.combat.passiveAwareness;
  await runAsync(script(order, "Awareness Test").script, { effect, actor: tank });
  run(script(order, "Passive Awareness").script, { actor: tank });
});

test("Pound Them to Dust! adds the Tier to the Blast of ranged weapons, once", () => {
  const blast = script(item("Pound Them to Dust!"), "Blast");
  const after = (weapon) => { for (let prepared = 0; prepared < 2; prepared++) run(blast.script, {}, { item: weapon }); return weapon.system.traits.has("blast")?.rating; };
  assert.equal(after(createWeapon("ranged", "Battle Cannon", [{ name: "blast", rating: "8" }])), "11");
  assert.equal(after(createWeapon("ranged", "Malleus Rocket Launcher", [{ name: "blast", rating: "6+2d6" }])), "9+2d6");
  assert.equal(after(createWeapon("ranged", "Artillery Strike", [{ name: "blast", rating: "3d3+1" }])), "3+3d3+1");
  assert.equal(after(createWeapon("ranged", "Lasgun")), undefined);
  assert.equal(after(createWeapon("melee", "Hammer", [{ name: "blast", rating: "3" }])), "3");
});

test("Suppression Fire! is an attack against Resolve that deals no damage, and Pins", async () => {
  const order = item("Suppression Fire!");
  const option = script(order, "Suppression Fire!");
  const enemy = createActor("Enemy");
  const seen = offer(option, { ...shooting, target: enemy });
  assert.deepEqual([seen.ticked, adds(seen, "difficulty")], [true, 1]); // Resolve 4, Defence 3
  assert.equal(offer(option, { ...fighting, target: enemy }), "hidden");
  const tank = createActor("Tank", { type: "vehicle" });
  delete tank.system.combat.resolve;
  assert.equal(offer(option, { ...shooting, target: tank }), "hidden");
  assert.equal(offer(option, { ...shooting, target: enemy, context: { multi: 2, flags: {} } }), "hidden", "print says one enemy");

  const flags = {};
  run(option.options.submissionScript, {}, { context: { flags } });
  const attack = (isSuccess, marked = flags) => ({ context: { flags: marked }, testData: { damage: {} }, result: { isSuccess }, targetTokens: [{ actor: enemy }] });
  const [aimed, normal] = [attack(true), attack(true, {})];
  for (const test of [aimed, normal]) run(script(order, "No Damage").script, {}, test);
  assert.deepEqual([aimed.testData.damage, normal.testData.damage], [null, {}]);

  const after = async (args) => {
    clearLog();
    const effect = applied(order.name);
    const [once, { Dialog }] = [Hooks.once, foundry.applications.api];
    const wait = Dialog.wait;
    let shown;
    Hooks.once = (hook, then) => { shown = then; };
    Dialog.wait = async ({ buttons }) => buttons.map((b) => b.action).find((action) => action === "vulnerable");
    try {
      await runAsync(script(order, "Pinned, and Hindered or Vulnerable").script, { effect }, args);
      await shown?.();
    } finally { Hooks.once = once; Dialog.wait = wait; }
    return [effect.ended, log.filter((line) => /gains/.test(line))];
  };
  assert.deepEqual(await after(attack(true)), [true, ["Enemy gains pinned", "Enemy gains vulnerable"]]);
  assert.deepEqual(await after(attack(false)), [true, []]);
  assert.deepEqual(await after(attack(true, {})), [false, []], "an ordinary attack");
});

test("the Ritual Effects that add dice wait for the GM's tick, on powers only", () => {
  for (const [name, points, dice] of [["Kindred Sorcerers", 5, 2], ["Wrath of the Immaterium", 9, 5]]) {
    const option = script(item(name), `${name} (${points} Ritual Points)`);
    const seen = offer(option, casting);
    assert.deepEqual([seen.ticked, adds(seen, "pool")], [false, dice], name);
    assert.equal(offer(option, { skill: "psychicMastery" }), "hidden", `${name}: a test of the skill is not a power`);
  }
});

test("Pact from Beyond activates a power without a roll", () => {
  const pact = item("Pact from Beyond");
  const option = script(pact, "Pact from Beyond (7 Ritual Points)");
  assert.equal(offer(option, casting).ticked, false);
  assert.equal(offer(option, { skill: "psychicMastery" }), "hidden");
  const flags = {};
  run(option.options.submissionScript, {}, { context: { flags } });
  const before = { pool: 12, wrath: 1, difficulty: 7 };
  for (const [context, left] of [[{ flags }, { pool: 0, wrath: 0, difficulty: 0 }], [{ flags: {} }, before]]) {
    const testData = { ...before };
    run(script(pact, "No Roll").script, {}, { context, testData });
    assert.deepEqual(testData, left);
  }
});

test("Echoes from the Warp is a DN 3 test that gives 1 Ruin", async () => {
  const echoes = item("Echoes from the Warp");
  const { self, dn, type, specification } = echoes.system.test;
  assert.deepEqual([self, dn, type, specification], [true, 3, "skill", "psychicMastery"]);
  assert.equal(echoes.effects[0].system.transferData.documentType, "Item");
  let ruin = 0;
  const counter = game.wng.RuinGloryCounter.changeCounter;
  game.wng.RuinGloryCounter.changeCounter = (by) => { ruin += by; };
  try { for (const isSuccess of [true, false]) await runAsync(script(echoes).script, { script: chat }, { result: { isSuccess } }); }
  finally { game.wng.RuinGloryCounter.changeCounter = counter; }
  assert.equal(ruin, 1);
});

test("what a Ritual Effect or a Pact allows by hand is a line on the card", () => {
  const line = (name, args, context = {}) => {
    const result = { text: {}, isSuccess: true, ...args.result };
    for (const s of item(name).effects.flatMap((e) => e.system.scriptData).filter((s) => s.trigger === "rollTest")) run(s.script, { effect: { id: "e", name, getFlag: () => true }, ...context }, { context: { flags: {} }, testData: {}, ...args, result });
    return result.text.e?.description;
  };
  const power = { item: { type: "psychicPower" } };
  assert.equal(line("Imbued Manifestation", power), "4 Ritual Points: +6m range");
  assert.equal(line("Cabbalistic Focus", power), "8 Ritual Points: cannot be blocked or prevented by Deny the Witch");
  for (const name of ["Imbued Manifestation", "Cabbalistic Focus"]) {
    assert.equal(line(name, { ...power, result: { isSuccess: false } }), undefined, `${name}: not activated`);
    assert.equal(line(name, { testData: { skill: "psychicMastery" } }), undefined, `${name}: not a power`);
  }
  assert.equal(line("Glimpse of Eternity", {}), "May re-roll 1s");
  assert.equal(line("Diabolic Savant", power), "May re-roll failures");
  assert.equal(line("Diabolic Savant", { testData: { skill: "scholar" } }), undefined);
  assert.equal(line("Diabolic Savant", power, { effect: { id: "e", getFlag: () => undefined } }), undefined, "on his next turn, not on this one");
});

test("the Pacts on the Master himself end with his next turn", async () => {
  const [master, other] = [createActor("Master"), createActor("Other")];
  for (const name of ["Glimpse of Eternity", "Diabolic Savant", "Capering Imps"]) {
    const pact = item(name);
    assert.deepEqual(shape(pact), [[name, name === "Capering Imps" ? "area" : "target"]]);
    assert.equal(Boolean(pact.effects[0].system.transferData.selfOnly), name !== "Capering Imps", name);
    const effect = applied(name, master);
    const turns = [];
    for (const actor of [other, master, other]) {
      await runAsync(script(pact, "Until the End of the Source's Next Turn").script, { effect }, { combat: { combatant: { actor } } });
      turns.push(effect.ended);
    }
    assert.deepEqual(turns, [false, false, true], name);
  }
});

test("Capering Imps takes cover away from whoever was in the blast, wherever they go", () => {
  const imps = item("Capering Imps");
  const { area } = imps.effects[0].system.transferData;
  assert.deepEqual([area.radius, area.duration, area.keep], ["9", "instantaneous", true]);
  const option = script(imps, "Capering Imps");
  assert.equal(option.options.targeter, true);
  // The system counts cover in melee as well
  for (const attack of [shooting, fighting]) for (const [cover, less] of [["halfCover", -1], ["fullCover", -2]]) {
    const seen = offer(option, { ...attack, target: Object.assign(createActor("Enemy"), { statuses: new Set([cover]) }) });
    assert.deepEqual([seen.ticked, adds(seen, "difficulty")], [true, less]);
  }
  assert.equal(offer(option, { ...shooting, target: createActor("Enemy") }), "hidden");
});

test("Malefic Maelstrom adds 2 ED to the next ranged attack", async () => {
  const pact = item("Malefic Maelstrom");
  const option = script(pact, "Malefic Maelstrom");
  const seen = offer(option, shooting);
  assert.deepEqual([seen.ticked, adds(seen, "ed")], [true, 2]);
  assert.equal(offer(option, fighting), "hidden");
  const effect = applied(pact.name);
  const actor = { effects: new Map([[effect.id, effect]]) };
  await runAsync(script(pact, "After the Attack").script, { effect, actor }, fighting);
  assert.equal(effect.ended, false);
  await runAsync(script(pact, "After the Attack").script, { effect, actor }, shooting);
  assert.equal(effect.ended, true);
});

test("Malevolent Charge deals 1d3 more Mortal Wounds to whoever suffered some", () => {
  assert.deepEqual(shape(item("Malevolent Charge")), [["Malevolent Charge [1d3]", "target"]]);
  assert.equal(script(item("Malevolent Charge")).label, "Mortal Wounds");
});
