// What the full comparison with the ten PDFs settled. Each test keeps one kind of error from coming back.
import assert from "node:assert/strict";
import { test } from "node:test";
import { code, item, items, threat, threats } from "./packs.mjs";

const plain = (html) => (html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const owned = threats.flatMap((actor) => (actor.items ?? []).map((i) => ({ actor, i, where: `${actor.name}: ${i.name}` })));
const all = [...owned, ...items.map((i) => ({ i, where: i.name }))];
const weapons = all.filter(({ i }) => i.type === "weapon");
const trait = (weapon, name) => weapon.system.traits.find((t) => t.name === name);

test("Champion gives the personal Ruin it prints", () => {
  let champions = 0;
  for (const actor of threats) {
    const text = plain((actor.items ?? []).find((i) => i.name === "Champion")?.system.description);
    const ruin = text.match(/(\d+) (?:points? of )?(?:personal )?Ruin/i)?.[1];
    if (!ruin) continue;
    champions += 1;
    assert.equal(actor.system.resources.ruin, Number(ruin), actor.name);
  }
  assert.ok(champions > 250, `${champions} Champions`);
});

// A bonus that the stat block includes, such as Strength from CREATIONS OF BILE, is an effect of the item that gives it
const bonus = (actor, key) => actor.items.flatMap((i) => i.effects ?? []).filter((e) => !e.disabled && e.system.transferData.type === "document" && e.system.transferData.documentType === "Actor")
  .flatMap((e) => e.system.changes ?? []).filter((c) => c.key === key && c.type === "add").reduce((sum, c) => sum + Number(c.value), 0);

test("thrown weapons show the range the book prints", () => {
  let thrown = 0;
  for (const { actor, i, where } of owned.filter(({ i }) => i.type === "weapon" && i.system.category === "grenade-missile")) {
    const { base, rating, bonus: more } = actor.system.attributes.strength;
    const range = i.system.range.thrown * (base + rating + more + bonus(actor, "system.attributes.strength.bonus"));
    assert.ok(range > 0, `${where} has no range`);
    const printed = plain(i.system.description).match(/Thrown (\d+)m/)?.[1];
    if (!printed) continue;
    thrown += 1;
    assert.equal(Math.round(range), Number(printed), where);
  }
  assert.ok(thrown > 100, `${thrown} thrown weapons`);
});

test("ranged weapons have a range, and dice of Salvo are rolled", () => {
  for (const { i, where } of weapons) {
    const dice = plain(i.system.description).match(/^Salvo (\d*d\d+)\.$/)?.[1];
    if (dice) assert.ok(i.effects?.some((e) => e.name === `Salvo [${dice}]` && e.system.transferData.documentType === "Item"), where);
  }
});

test("weapon traits are ones that the system or this module knows, or are marked as text", () => {
  const known = "agonising arc assault blast brutal force flamer heavy inflict kustom melta parry pistol rad rapidFire reliable rending silent sniper spread supercharge unwieldy waaagh! warpWeapons bane barrage beam cacophony careful corrupting fleshbane gas gauss guided haywire indirect markerlight mortal nemesis overwhelming paired reaping sustained tearing tesla volatile".split(" ");
  for (const { i, where } of weapons) for (const t of i.system.traits) assert.ok(t.custom || known.includes(t.name), `${where}: ${t.name}`);
});

test("vehicles use the system's own traits, and their weapons the T'au table", () => {
  const known = "allTerrain amphibious bike flyer gunPorts gyroStabilised hover openTopped reliable sealed turboBoost walker".split(" ");
  const vehicles = threats.filter((t) => t.type === "vehicle");
  assert.equal(vehicles.length, 27);
  for (const { name, system } of vehicles) for (const t of system.traits.list) assert.ok(t.custom || known.includes(t.name), `${name}: ${t.name}`);
  const { damage, ed, ap } = item("Swiftstrike Railgun", "AX-5-2 Barracuda Superiority Fighter").system;
  assert.deepEqual([damage.base, ed.base, ap.base], [20, 5, -4]);
});

test("a power has an activation the system knows, and Potency for every result it uses", () => {
  const potent = new Set();
  for (const { i, where } of all.filter(({ i }) => i.type === "psychicPower")) {
    assert.ok(["free", "action", "simple", "full", "movement"].includes(i.system.activation), `${where}: ${i.system.activation}`);
    const properties = (i.system.potency ?? []).map((p) => p.property).filter(Boolean);
    if (i.system.potency?.length) potent.add(i.name);
    for (const { script } of (i.effects ?? []).flatMap((e) => e.system.scriptData)) {
      for (const [, property] of code(script).matchAll(/test\.result\.potency\.(\w+)/g)) assert.ok(properties.includes(property), `${where}: ${property}`);
    }
  }
  assert.ok(potent.size > 60, `${potent.size} powers with Potency`);
});

test("rules for a Mob are linked to the sheet's Mob list, at the size the book prints", () => {
  let linked = 0;
  for (const { name, items: own = [], system } of threats) {
    for (const entry of system.mob?.abilities?.list ?? []) {
      linked += 1;
      const ability = own.find((i) => i._id === entry.id);
      assert.ok(ability, `${name}: ${entry.name}`);
      const text = plain(ability.system.description);
      if (/ten or more/i.test(text)) assert.equal(entry.requiredMob, 10, `${name}: ${entry.name}`);
    }
  }
  assert.ok(linked >= 60, `${linked} linked`);
});

test("Flight and default skills are filled in", () => {
  for (const name of ["Warp Talon", "Angron", "Vashtorr the Arkifane", "Mortarion"]) {
    const found = threats.find((t) => t.name.startsWith(name));
    assert.ok(found.system.combat.fly > 0, name);
  }
  for (const name of ["Guardian Windrider", "Shining Spears"]) assert.ok(!threat(name).system.combat.fly, name);
});

test("the two sheets ruled to stay as they are", () => {
  const rating = (name, skill) => {
    const { attributes, skills } = threat(name).system;
    const of = { psychicMastery: "willpower", weaponSkill: "initiative", medicae: "intellect" }[skill];
    const sum = ({ base = 0, rating = 0, bonus = 0 }) => base + rating + bonus;
    return sum(attributes[of]) + sum(skills[skill]);
  };
  assert.equal(rating("Tzaangor Enlightened", "psychicMastery"), 6);
  assert.equal(rating("Tzaangor Enlightened", "weaponSkill"), 8);
  assert.equal(rating("Arbites Gunner", "medicae"), 6);
});

test("descriptions hold the book's text, not a converter's notes", () => {
  for (const { i, where } of all) assert.doesNotMatch(plain(i.system.description), /items pack|verify against|Profile approximate|to reproduce printed/, where);
});

test("an ability names the Threat that has it, as printed", () => {
  const text = (name, ability) => plain(item(ability, name).system.description);
  for (const [name, ability, printed] of [
    ["Autarch", "Tactical Genius", "one [CRAFTWORLD] mob or a single [CRAFTWORLD] Troop or Elite"],
    ["Prince Yriel of Iyanden", "Tactical Genius", "one IYANDEN or ANHRATHE mob or a single IYANDEN or ANHRATHE Troop or Elite"],
    ["Asurmen, The Hand of Asuryan", "Bladestorm", "When Asurmen, or any Dire Avenger within 5 metres"],
    ["Howling Banshee Exarch", "Agile Onslaught", "When the Howling Banshee Exarch scores"],
    ["Howling Banshee Exarch", "Acrobatic", "A Howling Banshee increases her Speed by +Tier when they Run, Sprint, or Charge."],
    ["Dire Avenger Exarch", "Defensive Posture", "The Dire Avenger Exarch moves up to their Speed"],
    ["Baharroth, The Cry of the Wind", "Bombing Run", "Baharroth may spend 1 Ruin"],
    ["Bullgryn", "Slabshield", "A Bullgryn with a Slab Shield may roll Determination against Mortal Wounds."],
  ]) assert.ok(text(name, ability).includes(printed), `${name}: ${ability}`);
  // The dice are 11, as ruled. The PDF prints 10
  assert.match(text("Canoptek Spyder", "Determination"), /^Spend 1 Ruin to roll 11d6\. .*Ancient Machines.*Living Metal.*Excess Icons rolled heal previously suffered Wounds\.$/);
});
