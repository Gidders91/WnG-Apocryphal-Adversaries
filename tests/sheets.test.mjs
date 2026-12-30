// The rulings about what a Threat's sheet and token show.
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculate } from "../tools/stats.mjs";
import { item, threat, threats } from "./packs.mjs";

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

test("melee damage shows the printed total", () => {
  const shown = (name, weapon) => item(weapon, name).system.damage.base + strength(threat(name));
  assert.equal(shown("Slugga Boy", "Choppa"), 8);
  assert.equal(shown("Big Mek in Mega Armour", "Power Klaw"), 18);
  for (const { actor, weapon } of melee) assert.ok(weapon.system.damage.base >= 0, `${actor.name}: ${weapon.name}`);
});

test("melee weapons that do not add Strength say so", () => {
  const fixed = melee.filter(({ weapon }) => weapon.system.damage.attribute === "");
  assert.equal(fixed.length, 26);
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

test("Determination that is not simply Toughness comes from a visible effect", () => {
  const expected = { "Eldrad Ulthran": 9, Farseer: 8, "Prince Yriel of Iyanden": 8, "Iyanna Arienal, Angel of Iyanden": 8, "Jain Zar, the Storm of Silence": 9, Wraithguard: 10, Wraithblades: 10, Wraithlord: 16 };
  for (const [name, dice] of Object.entries(expected)) {
    assert.equal(calculate(threat(name)).determination, dice, name);
    assert.equal(threat(name).system.combat.determination.bonus, 0, name);
  }
});

test("Resolve, Conviction and Passive Awareness are not above the printed value", () => {
  const { resolve, conviction } = calculate(threat("Zealot Veteran"));
  assert.deepEqual({ resolve, conviction }, { resolve: 3, conviction: 4 });
  for (const name of ["Darkstrider", "Longstrike"]) assert.equal(calculate(threat(name)).passiveAwareness, 4, name);
});
