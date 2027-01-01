// The rulings about what a Threat's sheet and token show.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { STATISTICS, calculate, printedDetermination } from "../tools/stats.mjs";
import { code, folders, item, items, pictures, root, threat, threats } from "./packs.mjs";

const strength = (actor) => {
  const { base, rating, bonus } = actor.system.attributes.strength;
  return base + rating + bonus;
};
const weapons = threats.flatMap((actor) => (actor.items ?? []).filter((i) => i.type === "weapon").map((weapon) => ({ actor, weapon })));
const melee = weapons.filter(({ weapon }) => weapon.system.category === "melee");

test("tokens are scale 1, and their size follows the Threat's", () => {
  const squares = { tiny: 1, small: 1, average: 1, large: 2, huge: 3, gargantuan: 4 };
  for (const { name, system, prototypeToken: token } of threats) {
    const size = squares[system.combat.size];
    assert.deepEqual([token.width, token.height, token.depth], [size, size, size], name);
    assert.deepEqual([token.texture.scaleX, token.texture.scaleY], [1, 1], name);
  }
});

// Foundry's own icons are not in this folder: tests/live.js checks those
test("every picture from a module exists", () => {
  const users = new Map([...threats, ...items].flatMap((entry) => pictures(entry).map((path) => [path, entry.name])));
  const missing = [...users].filter(([path]) => {
    const [folder, module] = path.split("/");
    return folder === "modules" && existsSync(join(root, "..", module)) && !existsSync(join(root, "..", "..", path));
  });
  assert.deepEqual(missing, []);
});

// Ruled on 1 January 2027: a keyword carries its faction's symbol, as far as wng-core has one
test("the keywords of a sheet show the symbol of its faction", () => {
  const symbols = { Asuryani: "aeldari", Drukhari: "aeldari", "Daemonic Legions": "chaos", "Heretic Astartes": "chaos", "Agents of the Imperium": "imperium", "Astra Militarum": "imperium", Orks: "orks" };
  // The aquila for the Imperium, the Astra Militarum's own symbol for what belongs to it, as wng-core divides them
  const militarum = /^(ASTRA MILITARUM|MILITARUM TEMPESTUS|MILITARUM AUXILIA|\[REGIMENT\]|CADIAN|CATACHAN|KRIEG|TALLARN|VALHALLAN|ATTILAN|KASRKIN|VETERAN|OFFICER|COMMAND SQUAD)$/;
  const picture = (symbol, name) =>
    symbol !== "imperium" ? `factions/${symbol}.svg` : militarum.test(name) ? "factions/astra-militarum.svg" : "ui/aquila-white.webp";
  const path = new Map(folders("threats").map((f) => [f._id, f.path]));
  let seen = 0;
  for (const { name, folder, items: carried } of threats) {
    const symbol = Object.entries(symbols).find(([faction]) => path.get(folder).startsWith(faction))?.[1];
    for (const keyword of symbol ? carried.filter((i) => i.type === "keyword") : []) {
      assert.equal(keyword.img, `modules/wng-core/assets/${picture(symbol, keyword.name)}`, `${name}: ${keyword.name}`);
      seen++;
    }
  }
  assert.ok(seen > 1700, `${seen} keywords`);
  for (const i of items.filter((i) => i.type === "keyword" && i.system.group === "REGIMENT")) assert.match(i.img, /astra-militarum\.svg$/, i.name);
});

// A power whose text names a trait carries it, so that the sheet shows it and a Blast can be placed
test("a psychic power that deals damage carries the traits that its text names", () => {
  const traits = (name) => (item(name).system.traits ?? []).map((t) => [t.name, t.rating].filter(Boolean).join(" ")).sort();
  assert.deepEqual(traits("Doombolt"), ["agonising", "corrupting"]);
  assert.deepEqual(traits("Comet's Call"), ["blast 8", "mortal 1"]);
  assert.deepEqual(traits("Cosmic Crush"), ["blast 4", "grav", "mortal 1"]);
  assert.deepEqual(traits("Stellar Tempest"), ["blast 10", "mortal 1"]);
  assert.deepEqual(traits("Scorch"), ["blast 8"]);
  const powers = [...items, ...threats.flatMap((t) => t.items)].filter((i) => i.type === "psychicPower" && i.system.damage?.enabled && i.system.damage.base);
  for (const { name, system } of powers) {
    const printed = system.description.match(/AP of (-\d)|AP (-\d)/);
    if (printed) assert.equal(system.damage.ap.base, Number(printed[1] ?? printed[2]), `${name} prints its AP`);
    for (const [, trait] of system.description.matchAll(/\b(Agoni[sz]ing|Corrupting|Grav|Mortal|Blast) (?:\(\d+\) )?/g)) {
      const key = trait.toLowerCase().replace("agonizing", "agonising");
      assert.ok(system.traits?.some((t) => t.name === key), `${name}: ${trait}`);
    }
  }
});

test("melee damage shows the printed total", () => {
  const shown = (name, weapon) => item(weapon, name).system.damage.base + strength(threat(name));
  assert.equal(shown("Slugga Boy", "Choppa"), 8);
  assert.equal(shown("Big Mek in Mega Armour", "Power Klaw"), 18);
  for (const { actor, weapon } of melee) assert.ok(weapon.system.damage.base >= 0, `${actor.name}: ${weapon.name}`);
});

test("melee weapons that do not add Strength say so", () => {
  const fixed = melee.filter(({ weapon }) => weapon.system.damage.attribute === "");
  assert.equal(fixed.length, 25);
  for (const { actor, weapon } of fixed) assert.match(weapon.system.description, /Strength is not added/, `${actor.name}: ${weapon.name}`);
  for (const { actor, weapon } of melee) if (actor.type === "vehicle") assert.equal(weapon.system.damage.attribute, "", weapon.name);
  assert.equal(item("Repression Baton", "Arbites Vigilant").system.damage.base, 3);
});

test("dice of Extra Damage are rolled", () => {
  for (const { actor, weapon } of weapons) {
    const dice = weapon.system.description?.match(/Extra Damage (?:is )?\+(\d?d\d)/)?.[1];
    if (dice) assert.equal(weapon.system.ed.dice, dice, `${actor.name}: ${weapon.name}`);
  }
});

test("Threats roll the Determination dice their own text gives", () => {
  // Where the book's dice were ruled a slip, the text has the right number: see docs/automation-notes.md
  for (const actor of threats.filter((t) => t.type === "threat")) {
    const printed = printedDetermination(actor);
    if (printed) assert.equal(calculate(actor).determination, printed, actor.name);
    assert.equal(actor.system.combat.determination.bonus, 0, `${actor.name}: a hidden bonus`);
  }
});

test("a bonus comes from the ability that prints it", () => {
  const expected = [
    ["MV-36 Guardian Drone", "resilience", 9, 11],
    ["Mandrake", "defence", 6, 8],
    ["Hrud Verminkin", "defence", 3, 4],
    ["Weirdboy", "resolve", 5, 3],
    ["Wrack", "resilience", 6, 8],
    ["Acothyst", "resilience", 6, 8],
    ["Astropath", "conviction", 6, 8],
    ["DX-4 Technical Drone", "passiveAwareness", 2, 4],
    ["Neurothrope", "determination", 6, 12],
  ];
  for (const [name, statistic, without, shown] of expected) {
    const actor = threat(name);
    assert.ok(!actor.system.combat[statistic].bonus, `${name}: a hidden bonus`);
    assert.equal(calculate(actor, { effects: false })[statistic], without, name);
    assert.equal(calculate(actor)[statistic], shown, name);
  }
});

test("Determination dice beyond Toughness have a source", () => {
  const added = (name) => threat(name).items.flatMap((i) => i.effects ?? []).flatMap((e) => e.system.scriptData).map((s) => s.label);
  assert.ok(!threats.some((t) => t.items.some((i) => (i.effects ?? []).some((e) => e.system.scriptData.some((s) => s.label === "Printed Dice")))));
  for (const [name, label, dice] of [
    ["Blightlord Terminator", "Cataphractii Field Generator", 9],
    ["Deathshroud Terminator", "Cataphractii Field Generator", 9],
    ["Reaver", "Agile (Wychsuit)", 6],
    ["Eshin Deathmaster", "Agility in Place of Toughness", 7],
    ["Eshin Gloom-Runners", "Agility in Place of Toughness", 6],
    ["Arbites R-VR Cyber-Mastiff", "Agility in Place of Toughness", 4],
    ["Navis Gheistskull", "Agility in Place of Toughness", 2],
  ]) {
    assert.ok(added(name).includes(label), name);
    assert.equal(calculate(threat(name)).determination, dice, name);
  }
  for (const [name, dice] of [["Clawed Fiend", 8], ["Vashtorr the Arkifane", 11], ["Stormboy", 7], ["Old Zogwort", 9]]) assert.equal(calculate(threat(name)).determination, dice, name);
});

test("sheets that were wrong show what the PDF prints", () => {
  const value = ({ base, rating, bonus }) => base + rating + bonus;
  const attribute = (name, key) => value(threat(name).system.attributes[key]);
  assert.deepEqual([attribute("Chaos Terminator", "strength"), attribute("Plague Surgeon", "intellect"), attribute("Demolition Veteran", "intellect"), attribute("Hellion", "intellect")], [9, 7, 4, 3]);
  for (const weapon of ["Chainaxe", "Power Sword"]) assert.equal(item(weapon, "Chaos Terminator").system.damage.base + 9, 14, weapon);
  for (const name of ["Haruspex", "Exocrine"]) {
    const { defence, conviction, resolve } = calculate(threat(name));
    assert.deepEqual([defence, conviction, resolve], [3, 6, 5], name);
  }
  for (const [name, speed] of [["Eightbound", 9], ["Exalted Eightbound", 9], ["Grox", 6], ["Scarab Occult Terminator", 6], ["Poxwalker", 4]]) assert.equal(threat(name).system.combat.speed, speed, name);
  assert.equal(calculate(threat("Navis Gheistskull")).resilience, 2);
  assert.equal(attribute("Mandrake", "agility") + value(threat("Mandrake").system.skills.stealth), 12);
  assert.equal(threat("Clawed Fiend").system.combat.wounds.max, 10); // the book prints 1, the maintainer chose 10
});

test("there are no hidden bonuses", () => {
  for (const { name, type, system } of threats) if (type === "threat") for (const key of Object.keys(STATISTICS)) assert.ok(!system.combat[key]?.bonus, `${name}: ${key}`);
});

test("AR printed with a * is ticked as invulnerable", () => {
  const names = ["Eldrad Ulthran", "Farseer", "Iyanna Arienal, Angel of Iyanden", "Spiritseer", "Dark Apostle", "Traitor Enforcer", "Slann Starmaster", "MV-4 Shield Drone", "MV84 Shielded Missile Drone", "MV-52 Advanced Shield Drone", "Disc of Tzeentch"];
  for (const actor of threats.filter((t) => names.includes(t.name))) {
    assert.ok(actor.items.some((i) => i.type === "armour" && i.system.equipped && i.system.invulnerable), actor.name);
  }
});

const worn = (name) => threat(name).items.filter((i) => i.type === "armour" && i.system.equipped);
const has = (armour, trait) => armour.system.traits.some((t) => t.name === trait);

test("Threats with a force field have the Power Field trait, and no script that does the same", () => {
  const fields = threats.filter((t) => t.items?.some((i) => i.type === "armour" && i.system.equipped && has(i, "powerField")));
  assert.equal(fields.length, 50);
  for (const actor of fields) {
    // Thousand Sons may do it without armour, but none of them wears a field
    const scripts = actor.items.flatMap((i) => i.effects ?? []).filter((e) => e.system.transferData.type === "document").flatMap((e) => e.system.scriptData);
    assert.ok(!scripts.some((s) => s.script === "[Script.MortalDeterminat]" || /mortalDetermination = true/.test(code(s.script))), actor.name);
  }
  for (const armour of threats.flatMap((t) => t.items ?? []).filter((i) => i.type === "armour" && /^(Refractor Field|Force Shield|Rosarius|Rune Armour|Shadow Field|Aura of Dark Glory|Shield Generator|Voidsheen Cloak)$/.test(i.name))) {
    assert.ok(has(armour, "powerField") && armour.system.invulnerable, armour.name);
  }
});

test("each armour a stat block prints is an item of its own", () => {
  const pairs = threats.flatMap((t) => (t.items ?? []).filter((i) => i.type === "armour" && i.name.includes("&")).map(() => t.name));
  assert.deepEqual(pairs, ["Arbites Proctor"]); // prints one AR for "Arbites Carapace & Flak Greatcoat"
  for (const [name, armour, shield, defence, resilience] of [
    ["Autarch", "Autarch Armour", "Force Shield", 8, 12],
    ["Prince Yriel of Iyanden", "Autarch Armour", "Force Shield", 8, 13],
    ["Anathema Psykana Knight-Centura", "Vratine Armour", "Voidsheen Cloak", 6, 11],
    ["Navis Endurant", "Navis Armoured Voidsuit", "Endurant Shield", 4, 11],
  ]) {
    assert.deepEqual(worn(name).map((i) => i.name), [armour, shield]);
    assert.ok(has(worn(name)[1], "shield"), name);
    const shown = calculate(threat(name));
    assert.deepEqual([shown.defence, shown.resilience], [defence, resilience], name);
  }
});

test("the Dark Apostle wears Power Armour and the Sigil of Corruption", () => {
  assert.deepEqual(worn("Dark Apostle").map((i) => [i.name, i.system.rating, i.system.invulnerable]), [["Power Armour", 5, false], ["Sigil of Corruption", 4, true]]);
  assert.equal(calculate(threat("Dark Apostle")).resilience, 13);
});

test("what an ability does to one recipient is one effect", () => {
  for (const owner of [...threats, ...items]) {
    for (const from of owner.items ?? [owner]) {
      // Effects applied to targets, and effects that start switched off, are choices
      const always = (from.effects ?? []).filter((e) => !e.disabled && ["document", "aura"].includes(e.system.transferData.type));
      const recipients = always.map((e) => JSON.stringify(e.system.transferData));
      assert.equal(new Set(recipients).size, recipients.length, `${owner.name}: ${from.name}`);
    }
  }
});

test("armour and size alone explain the Threats whose bonus is gone", () => {
  for (const [name, defence, resilience] of [
    ["C’Tan Shard of the Nightbringer", 7, 16],
    ["C’Tan Shard of the Void Dragon", 7, 17],
    ["Aun’Va", 3, 9],
    ["Vashtorr the Arkifane", 5, 19],
    ["Sslyth", 4, 11],
    ["Ripper", 5, 5],
  ]) {
    const shown = calculate(threat(name));
    assert.deepEqual([shown.defence, shown.resilience], [defence, resilience], name);
  }
  assert.ok(item("Hover Throne", "Aun’Va").system.invulnerable);
});

test("a shield adds its AR to Defence as well", () => {
  for (const [name, defence, resilience] of [["Bullgryn", 5, 15], ["Saurus Oldblood", 6, 16], ["Saurus Warriors", 3, 12], ["Traitor Trench Sweeper", 4, 9], ["Arbites Subductor", 5, 11]]) {
    const shown = calculate(threat(name));
    assert.deepEqual([shown.defence, shown.resilience], [defence, resilience], name);
  }
});

test("a Shadow Field that fails leaves the second values printed", () => {
  for (const [name, before, after] of [["Archon", [12, 9], [8, 3]], ["Asdrubael Vect", [13, 9], [9, 4]], ["Duke Sliscus", [12, 9], [8, 3]], ["Baron Sathonyx", [13, 9], [8, 4]]]) {
    const actor = structuredClone(threat(name));
    const shown = () => [calculate(actor).resilience, calculate(actor).determination];
    assert.deepEqual(shown(), before, name);
    actor.items.find((i) => i.type === "armour" && i.name === "Shadow Field").system.equipped = false;
    assert.deepEqual(shown(), after, name);
  }
});

test("Resolve, Conviction and Passive Awareness are not above the printed value", () => {
  const { resolve, conviction } = calculate(threat("Zealot Veteran"));
  assert.deepEqual({ resolve, conviction }, { resolve: 3, conviction: 4 });
  for (const name of ["Darkstrider", "Longstrike"]) assert.equal(calculate(threat(name)).passiveAwareness, 4, name);
  // Slips in the book, put right: see "Printed numbers that do not add up" in docs/automation-notes.md
  for (const [name, conviction, resolve] of [["Avatar of Kaela Mensha Khaine", 9, 8], ["Mandrake", 3, 2], ["Mawloc", 7, 6], ["Wych", 3, 2], ["Helbrute", 5, 4]]) {
    const shown = calculate(threat(name));
    assert.deepEqual([shown.conviction, shown.resolve], [conviction, resolve], name);
  }
  assert.equal(calculate(threat("Tyrant Guard")).passiveAwareness, 6);
});
