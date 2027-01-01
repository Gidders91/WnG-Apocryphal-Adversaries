// Common rules, and abilities that let the GM choose from a list: each is an item in the compendium. A Threat that has
// the rule carries a copy, and a Threat that chooses from a list has links to it
import { test } from "node:test";
import assert from "node:assert/strict";
import { threats, items, folders, item, code, MODULE } from "./packs.mjs";
import { createActor } from "./world.mjs";

const tree = folders("items");
const inFolder = (path) => items.filter((i) => tree.find((f) => f._id === i.folder)?.path === path);
const link = (i, label = i.name) => `@UUID[Compendium.${MODULE}.apocryphal-adversaries-items.Item.${i._id}]{${label}}`;
const text = (i) => i.system?.description ?? "";
const read = (i) => text(i).replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/<[^>]+>/g, " ").replace(/’/g, "'").replace(/\s+/g, " ").trim();
const rules = (t) => t.items.filter((i) => ["ability", "talent"].includes(i.type));
const linksTo = (t, i) => t.items.some((owned) => text(owned).includes(`Item.${i._id}]`));
const ours = (i) => i.effects.filter((e) => e.flags?.[MODULE]?.automation);
const shape = (i) => ours(i).map((e) => [e.name, e.description, e.system.transferData, e.system.changes, e.system.scriptData.map((s) => [s.trigger, s.label, code(s.script), s.options])]);
const sorted = (names) => [...names].sort();
const list = (heading, group) => `<p>${heading}: ${group.map((i) => link(i)).join(", ")}</p>`;

const ORDERS = {
  Regimental: ["First Rank, Fire! Second Rank, Fire!", "Take Aim!", "Fix Bayonets!", "Take Cover!", "Move! Move! Move!", "Suppression Fire!"],
  Prefectus: ["Forwards, for the Emperor!", "Duty and Honour!", "Get Back in the Fight!", "At All Costs!", "Show Them Steel, Show Them Contempt!", "Remain Vigilant!"],
  Mechanised: ["Pound Them to Dust!", "Full Throttle!", "Gunners, Kill on Sight!", "Blitz Them!", "Shock and Awe!", "Pinning Fire!"],
};
const RITUALS = ["Imbued Manifestation", "Malevolent Charge", "Kindred Sorcerers", "Warp Sight", "Echoes from the Warp", "Pact from Beyond", "Cabbalistic Focus", "Psychic Maelstrom", "Wrath of the Immaterium"];
const PACTS = ["Bladed Maelstrom", "Fires of the Abyss", "Capering Imps", "Diabolic Savant", "Glimpse of Eternity", "Malefic Maelstrom"];
const SONS = "Heretic Astartes / Thousand Sons";
const from = (path, names) => names.map((name) => inFolder(path).find((i) => i.name === name) ?? assert.fail(`${path} has no ${name}`));
const orders = Object.fromEntries(Object.entries(ORDERS).map(([group, names]) => [group, from(`Astra Militarum / Orders / ${group} Orders`, names)]));
const [rituals, infernal] = [from(`${SONS} / Cabbalistic Rituals`, RITUALS), from(`${SONS} / Infernal Pacts`, PACTS)];

// ---------------------------------------------------------------- Common rules

const COMMON = tree.filter((f) => / \/ (Abilities|Biomorphs|Orders \/ .+|Cabbalistic Rituals|The Blood Tithe|Invocations of the Ethereals|WAAAGH! Discipline|Beasthead Discipline|Big Mek Kontrapshunz)$/.test(f.path)).flatMap((f) => inFolder(f.path));
// The Legions, Warbands, Clans, Dynasties and Philosophies are for Threats of your own. No printed Threat has the rule on its sheet
const FOR_YOUR_OWN = ["Alpha Legion", "Creations of Bile", "Iron Warriors", "Night Lords", "Red Corsairs", "Word Bearers", "Brazen Beasts", "Crimson Slaughter", "The Flawless Host", "The Purge", "The Scourged"];
// The two Roars of Mork are different powers, told apart by their keywords
const copyOf = (rule) => (i) => i.name === rule.name && i.type === rule.type && (i.type !== "psychicPower" || i.system.keywords === rule.system.keywords);

test("the common rules of each faction are items in its own folder", () => {
  const print = {
    "Astra Militarum": ["Bring It Down!", "Human Waves", "Voice of Command", "Vox-Caster"],
    Asuryani: ["Ancient Doom", "Battle Focus", "The Witch Path"],
    "Daemonic Legions": ["Daemonic Terror", "Daemonic Aura", "Daemonic Manifestation"],
    Drukhari: ["Deathless Vendetta", "Blade Artist", "Hekatarii Combat Drugs", "Power Through Pain", "Prey on the Weak"],
    "Heretic Astartes": ["Daemon Engine", "Dark Pacts", "Death to the False Emperor", "Malicious Volleys", "Mark of Khorne", "Mark of Nurgle", "Mark of Slaanesh", "Mark of Tzeentch", "Space Marine Implants"],
    "Heretic Astartes / Death Guard": ["DEATH GUARD", "Nurgle’s Gift [Contagion]", "Disgustingly Resilient", "Plague Weapons", "Remorseless"],
    "Heretic Astartes / Emperor's Children": ["Emperor's Children [Legion]", "Sonic Weapons"],
    [SONS]: ["All is Dust", "Arcane Automata", "Cabbalistic Rituals", "Thousand Sons [Legion]"],
    "Heretic Astartes / World Eaters": ["The Blood Tithe", "World Eaters [Legion]"],
    Necrons: ["Ancient Machines", "Reanimation Protocols", "Gauss Weaponry", "Living Metal"],
    Orks: ["'Ere We Go!", "Dakka! Dakka! Dakka!", "Mob Rule"],
    "T’au Empire": ["Battlesuit", "Invocations of the Ethereals", "Jump Jets", "Pack Hunters", "Turret Support", "Ta’lissera Bonding Ritual"],
    Tyranids: ["Endless Tide", "Hail of Living Ammunition", "Instinctive Behaviour (Feed)", "Instinctive Behaviour (Lurk)", "Shadow in the Warp", "Synapse Creature"],
  };
  for (const legion of ["Alpha Legion", "Black Legion", "Creations of Bile", "Iron Warriors", "Night Lords", "Red Corsairs", "Word Bearers"]) print[`Heretic Astartes / ${legion}`] = [legion];
  print["Heretic Astartes / Renegade Warbands"] = ["Brazen Beasts", "Crimson Slaughter", "The Flawless Host", "The Purge", "The Scourged"];
  for (const [faction, names] of Object.entries(print)) assert.deepEqual(sorted(inFolder(`${faction} / Abilities`).map((i) => i.name)), sorted(names), faction);
  assert.equal(inFolder("Tyranids / Biomorphs").length, 7);
});

test("a copy on a sheet is the same as its item in the compendium, in text and in effects", () => {
  // Where a stat block prints the rule in its own words, the sheet keeps them
  const own = { "Voice of Command": 18, "Vox-Caster": 1, "Daemonic Terror": 42, "Daemonic Manifestation": 26, "Reanimation Protocols": 11, "Cabbalistic Rituals": 7, "Daemonic Aura": 4, "Jump Jets": 4, Battlesuit: 2, "The Blood Tithe": 1, "Black Legion": 2, "Bring It Down!": 1, "Human Waves": 1, "Pack Hunters": 1, "Prey on the Weak": 1 };
  const found = {};
  let copies = 0;
  for (const rule of COMMON) {
    const on = threats.flatMap((t) => t.items.filter(copyOf(rule)).map((i) => [t.name, i]));
    assert.equal(!on.length, FOR_YOUR_OWN.includes(rule.name), `${rule.name} is on ${on.length} sheets`);
    for (const [owner, copy] of on) {
      if (text(copy) !== text(rule)) {
        found[rule.name] = (found[rule.name] ?? 0) + 1;
        continue;
      }
      copies++;
      assert.deepEqual([copy.img, copy.system], [rule.img, rule.system], `${owner}: ${rule.name}`);
      // "The Will of the Hive Mind" widens the Hive Tyrant's own aura to 35m
      if (owner === "Hive Tyrant" && rule.name === "Synapse Creature") assert.equal(copy.effects[0].system.transferData.area.radius, "35");
      else assert.deepEqual(shape(copy), shape(rule), `${owner}: ${rule.name}`);
    }
  }
  assert.deepEqual(found, own);
  assert.ok(copies > 1000, String(copies));
});

test("a link to a common rule leads to the sheet's own copy, or to the compendium", () => {
  const names = new Set(COMMON.map((i) => i.name));
  const where = new Map(threats.flatMap((t) => t.items.map((i) => [i._id, [t, i]])));
  for (const [t, i] of [...threats.flatMap((t) => t.items.map((i) => [t, i])), ...items.map((i) => [null, i])])
    for (const [, id] of text(i).matchAll(/apocryphal-adversaries-threats\.Actor\.\w+\.Item\.(\w+)\]/g)) {
      const [owner, target] = where.get(id);
      assert.ok(owner === t || !names.has(target.name), `${t?.name ?? "(compendium)"} / ${i.name}: ${target.name} of ${owner.name}`);
    }
});

// ---------------------------------------------------------------- Orders

test("an officer carries each Order of the groups that the officer may give", () => {
  const officers = threats.filter((t) => rules(t).some((i) => /^(Voice of Command|Taskmaster)$/.test(i.name) || (i.name === "Sniper" && /orders/.test(read(i)))));
  assert.equal(officers.length, 20);
  for (const t of threats) {
    const says = officers.includes(t) ? rules(t).filter((i) => /^(Voice of Command|Taskmaster)$/.test(i.name)).map(read).join(" ") || "Regimental Orders" : "";
    for (const [group, names] of Object.entries(ORDERS)) {
      const carried = t.items.filter((i) => names.includes(i.name)).map((i) => i.name);
      assert.deepEqual(carried, says.includes(`${group} Orders`) ? names : [], `${t.name}: ${group}`);
    }
    assert.ok(!says || /(Regimental|Prefectus|Mechanised) Orders/.test(says), t.name);
  }
  // The rod is an option, so its Orders wait in the compendium
  assert.ok(text(item("Command Rod (option)", "Tempestor Prime")).endsWith(list("Prefectus Orders", orders.Prefectus)));
  for (const [group, of] of Object.entries(orders)) assert.ok(text(item("Voice of Command")).includes(list(`${group} Orders`, of)), group);
});

test("an Order that does more than grant a move or an attack has one effect, for a chosen ally of the ASTRA MILITARUM", () => {
  const all = Object.values(orders).flat();
  const effective = all.filter((i) => ours(i).length);
  assert.deepEqual(sorted(effective.map((i) => i.name)), sorted(["First Rank, Fire! Second Rank, Fire!", "Take Aim!", "Fix Bayonets!", "Take Cover!", "At All Costs!", "Show Them Steel, Show Them Contempt!", "Gunners, Kill on Sight!", "Pinning Fire!", "Move! Move! Move!", "Remain Vigilant!", "Pound Them to Dust!", "Suppression Fire!"]));
  for (const i of effective) {
    const [effect, ...more] = ours(i);
    assert.deepEqual([more, effect.name, effect.system.transferData.type], [[], i.name, "target"]);
    const refused = (actor) => new Function(effect.system.transferData.filter).call({ actor, effect: { sourceActor: createActor("Officer", { keywords: ["ASTRA MILITARUM"] }) } });
    assert.equal(refused(createActor("Guardsman", { keywords: ["ASTRA MILITARUM"] })), false, i.name);
    assert.equal(refused(createActor("Sister", { keywords: ["ADEPTA SORORITAS"] })), true, i.name);
  }
  // Nobody gives an Order twice: the talents that name Voice of Command have no effects of their own
  for (const i of threats.flatMap((t) => t.items).filter((i) => /^(Voice of Command|Taskmaster|Squad Leader|It's Up to Us, Lads|Command Rod \(option\))$/.test(i.name))) assert.deepEqual(ours(i), [], i.name);
  assert.deepEqual([item("Shock and Awe!").system.test.dn, item("Shock and Awe!").system.test.specification], [3, "terror"]);
});

test("Laurels of Command links to the Orders that it allows", () => {
  for (const name of ["Fix Bayonets!", "Take Cover!", "At All Costs!", "Show Them Steel, Show Them Contempt!", "Remain Vigilant!", "Shock and Awe!"])
    assert.ok(text(item("Laurels of Command")).includes(link(item(name), name.slice(0, -1))), name);
});

// ---------------------------------------------------------------- Thousand Sons

test("whoever performs Cabbalistic Rituals has the nine Ritual Effects", () => {
  const owners = threats.filter((t) => t.items.some((i) => i.name === "Cabbalistic Rituals"));
  assert.equal(owners.length, 7);
  for (const t of owners) {
    assert.ok(text(t.items.find((i) => i.name === "Cabbalistic Rituals")).endsWith(`on the following Ritual Effects.</p>${list("Ritual Effects", rituals)}`), t.name);
    assert.deepEqual(t.items.filter((i) => RITUALS.includes(i.name)).map((i) => i.name), RITUALS, t.name);
  }
  for (const i of rituals) assert.match(read(i), / Use this Ritual Effect by spending \d Ritual Points /, i.name);
  // These two are another target and another power, so they stay text
  assert.deepEqual(rituals.filter((i) => !ours(i).length).map((i) => i.name), ["Warp Sight", "Psychic Maelstrom"]);
});

test("the Infernal Master chooses two of six Infernal Pacts, so they are links", () => {
  const known = item("Infernal Pacts", "Infernal Master");
  assert.ok(text(known).endsWith(`one of the Pacts he knows.</p>${list("Infernal Pacts", infernal)}`));
  assert.deepEqual(known.effects, []);
  for (const i of infernal) assert.deepEqual([i.type, i.system.abilityType, i.system.cost, read(i).startsWith("When this is Invoked, ")], ["ability", "ruin", 0, true], i.name);
  assert.deepEqual(infernal.flatMap(ours).map((e) => e.name), ["Bladed Maelstrom [1d3]", "Fires of the Abyss [1d3]", "Capering Imps", "Diabolic Savant", "Glimpse of Eternity", "Malefic Maelstrom"]);
});

// ---------------------------------------------------------------- World Eaters

const tithe = from("Heretic Astartes / World Eaters / The Blood Tithe", ["Spiteful Nullification", "Warp Blades", "Rage-Fuelled Invigoration", "Martial Excellence", "Savage Guidance", "Wrathful Devotion", "Total Carnage"]);

test("whoever has The Blood Tithe has the seven effects that its points buy", () => {
  const names = tithe.map((i) => i.name);
  const owners = threats.filter((t) => t.items.some((i) => i.name === "The Blood Tithe"));
  assert.equal(owners.length, 8);
  for (const t of owners) assert.deepEqual(t.items.filter((i) => names.includes(i.name)).map((i) => i.name), names, t.name);
  const rule = item("The Blood Tithe");
  assert.ok(text(rule).endsWith(`Effects apply to the entire battlefield.</p>${list("Effects", tithe)}`));
  assert.ok(text(item("The Blood Tithe", "Angron")).startsWith(`<p>See ${link(rule)}. If Angron has been slain, `));
  assert.deepEqual(tithe.map((i) => Number(read(i).match(/^(\d) Blood Tithe Points\. During this round, /)?.[1])), [2, 4, 3, 5, 5, 4, 6]);
});

test("each effect of The Blood Tithe reaches those it names, and ends with the round", () => {
  const actor = (...keywords) => createActor("Someone", { keywords });
  for (const i of tithe) {
    const [effect, ...more] = ours(i);
    assert.deepEqual([more, effect.name, effect.system.transferData.type], [[], i.name, "target"]);
    assert.ok(effect.system.scriptData.some((s) => s.trigger === "endRound" && /this\.effect\.delete/.test(code(s.script))), i.name);
    const refused = (who) => new Function(effect.system.transferData.filter).call({ actor: who, effect: { sourceActor: actor("WORLD EATERS") } });
    const psykers = i.name === "Spiteful Nullification";
    assert.deepEqual([refused(actor("WORLD EATERS")), refused(actor("PSYKER"))], [psykers, !psykers], i.name);
  }
});

// ---------------------------------------------------------------- Ethereals

const invocations = from("T’au Empire / Invocations of the Ethereals", ["Storm of Fire", "Sense of Stone", "Power of Tides", "Unifying Mantra", "Zephyr’s Grace"]);

test("an Ethereal has the five Invocations, each with its own Persuasion test", () => {
  const names = invocations.map((i) => i.name);
  const owners = threats.filter((t) => t.items.some((i) => i.name === "Invocations of the Ethereals"));
  assert.deepEqual(sorted(owners.map((t) => t.name)), ["Aun’Shi", "Aun’Va", "Ethereal Caste Advisor"]);
  for (const t of owners) assert.deepEqual(t.items.filter((i) => names.includes(i.name) || /^Invocation:/.test(i.name)).map((i) => i.name), names, t.name);
  const rule = item("Invocations of the Ethereals");
  assert.ok(text(rule).endsWith(`the Ethereal suffers no Shock.</p>${list("Invocations", invocations)}`));
  assert.deepEqual([rule.effects, rule.system.test.type], [[], ""]);
  for (const i of invocations) {
    assert.deepEqual(i.system.test, { self: true, dn: 3, type: "skill", specification: "persuasion" }, i.name);
    assert.equal(i.system.abilityType, "action", i.name);
    assert.match(read(i), / Effect: If this Prayer is successful, then while the Prayer remains in effect, /, i.name);
    assert.deepEqual(ours(i).map((e) => [e.name, e.system.transferData.type, e.system.transferData.documentType]), [["Suffer Shock", "document", "Item"], [i.name, "target", "Actor"]]);
  }
});

// ---------------------------------------------------------------- Dark Pacts

test("whoever is told to see Dark Pacts has them on the sheet, and can open them", () => {
  const pacts = item("Dark Pacts");
  for (const boon of ["Blood for the Blood God", "Graceful Killer", "Implacable", "Protected by Fate"]) assert.ok(read(pacts).includes(`${boon}: The Threat makes`), boon);
  assert.equal(ours(pacts).length, 5);
  const told = threats.filter((t) => t.items.some((i) => /see Dark Pacts/i.test(read(i))));
  assert.equal(told.length, 60);
  for (const t of told) assert.ok(text(t.items.find((i) => i.name === "Champion")).includes(`see ${link(pacts)}`), t.name);
  // Huron's stat block does not send the reader there, but the rule is for every HERETIC ASTARTES Threat
  const have = threats.filter((t) => t.items.some((i) => i.name === "Dark Pacts")).map((t) => t.name);
  assert.deepEqual(sorted(have), sorted([...told.map((t) => t.name), "Huron Blackheart"]));
  for (const i of threats.flatMap((t) => t.items).filter((i) => i.name === "Champion")) assert.deepEqual(ours(i), []);
  for (const [name, owner] of [["Command the Damned", "Legionary Aspiring Champion"], ["Exalted Pact", "Exalted Champion"]]) assert.ok(text(item(name, owner)).includes(link(pacts, "Dark Pact")), owner);
});

// ---------------------------------------------------------------- Lists to choose from

test("battlesuits link to each Support System that they may take", () => {
  const systems = inFolder("T’au Empire / Battlesuit Support Systems");
  const suits = threats.filter((t) => t.items.some((i) => i.name === "Support Systems" && /following Support Systems/.test(read(i))));
  assert.equal(suits.length, 7);
  for (const t of suits) {
    const i = t.items.find((i) => i.name === "Support Systems");
    const named = systems.filter((s) => read(i).includes(s.name));
    assert.ok(named.length >= 5, t.name);
    for (const s of named) assert.ok(text(i).includes(link(s)), `${t.name} / ${s.name}`);
  }
});

test("Host of Plagues links to the seven Contagions", () => {
  const contagions = items.filter((i) => i.name.endsWith("[Contagion]") && i.name !== "Nurgle’s Gift [Contagion]"); // every DEATH GUARD has the Gift
  assert.equal(contagions.length, 7);
  for (const i of contagions) assert.ok(text(item("Host of Plagues", "Mortarion")).includes(`Item.${i._id}]`), i.name);
});

test("a psyker who knows powers of a discipline in the compendium has them on the sheet, or a link to each", () => {
  const disciplines = tree.filter((f) => /Discipline/.test(f.name)).map((f) => ({ ...f, title: f.name.replace(/ \(.*/, ""), powers: inFolder(f.path) }));
  assert.ok(disciplines.length > 10);
  for (const t of threats) {
    if (t.items.some((i) => i.type === "psychicPower")) continue;
    const said = rules(t).map(read).join(" ");
    for (const { title, powers } of disciplines) {
      const called = title.startsWith("Discipline of") ? title : `${title.replace(" Discipline", "")} (discipline|psychic power|powers)`;
      if (!new RegExp(called, "i").test(said)) continue;
      assert.ok(powers.length && powers.every((p) => linksTo(t, p)), `${t.name}: ${title}`);
    }
  }
});

test("no text points at a list that stood beside it in the book", () => {
  for (const [name, i] of threats.flatMap((t) => t.items.map((i) => [t.name, i]))) assert.doesNotMatch(read(i), /on the following page/, `${name} / ${i.name}`);
});

test("an ability's name leaves out its action type, which the sheet shows as a heading", () => {
  const types = /^(battlecry|action|ruin|wrath|complication|reaction|determination|annihilation)\s*:/i;
  const all = [...threats.flatMap((t) => t.items.map((i) => [t.name, i])), ...items.map((i) => ["compendium", i])];
  assert.deepEqual(all.filter(([, i]) => types.test(i.name) || i.effects.some((e) => types.test(e.name))).map(([owner, i]) => `${owner}: ${i.name}`), []);
  const type = (name, owner) => item(name, owner).system.abilityType;
  assert.equal(type("Command the Damned", "Legionary Aspiring Champion"), "ruin");
  assert.equal(type("Let the Galaxy Burn", "Legionary Aspiring Champion"), "wrath");
  assert.equal(type("From the Shadows", "\"Sly\" Marbo"), "battlecry");
  assert.equal(type("One Man Army", "\"Sly\" Marbo"), "reaction");
  // These had the type in their name only, or another one than print
  assert.equal(type("Surly Glare", "Warboss"), "reaction");
  assert.equal(type("Extermination Protocols", "Skorpekh Destroyer"), "ruin");
  assert.equal(type("A Death Befitting an Officer", "Knight-Commander Pask"), "annihilation");
});
