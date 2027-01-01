// Compares each Threat's statistics with what W&G calculates from its attributes and armour.
//
//   npm run stats
//
// Lists the bonuses hidden in the actor data, and the Threats that do not roll the number of
// Determination dice their own text prints.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { code, threats } from "../tests/packs.mjs";

export const STATISTICS = { defence: "Defence", resilience: "Resilience", determination: "Determination", resolve: "Resolve", conviction: "Conviction", passiveAwareness: "Passive Awareness" };
const SIZES = { small: 1, tiny: 2 };
const total = (part) => (part?.base ?? 0) + (part?.rating ?? 0) + (part?.bonus ?? 0);

// The dice that a ticked option adds in the Determination dialog, such as "Warp Field"
const dice = (effect) => effect.system.scriptData
  .filter((s) => s.trigger === "dialog" && s.options?.hideScript === "[Script.NotDetermination]")
  .map((s) => code(s.script).match(/^args\.fields\.pool (\+|-)= (\d+);$/))
  .reduce((sum, match) => sum + (match ? Number(match[1] + match[2]) : 0), 0);

const works = (e, item) => !e.disabled && e.system.transferData.type === "document" && (!e.system.transferData.equipTransfer || item.system.equipped);

// How many times a Threat adds the game's Tier to its Determination, such as Snakebite, or an option that ticks
// itself, such as Kabal of the Black Heart. "calculate" leaves it out, because the Tier is a setting of the world
const TIER = 'game.settings.get("wrath-and-glory", "tier");';
export const tierDice = (threat) => threat.items
  .flatMap((i) => (i.effects ?? []).filter((e) => works(e, i)))
  .flatMap((e) => e.system.scriptData)
  .filter((s) => (s.trigger === "prepareBaseData" && code(s.script) === `this.actor.system.combat.determination.bonus += ${TIER}`)
    || (s.trigger === "dialog" && s.options?.hideScript === "[Script.NotDetermination]" && s.options.activateScript === "[Script.IsDetermination0]" && code(s.script) === `args.fields.pool += ${TIER}`))
  .length;

// As in the system's CombatModel, with the visible effects that change a statistic. "determination" is
// the number of dice rolled, so it includes those options
export function calculate(threat, { hidden = true, effects = true } = {}) {
  const { attributes, skills, combat } = threat.system;
  const attribute = Object.fromEntries(Object.entries(attributes).map(([key, part]) => [key, total(part)]));
  const bonus = (key) => (hidden ? (combat[key]?.bonus ?? 0) : 0) + (added[`system.combat.${key}.bonus`] ?? 0);

  const active = effects ? threat.items.flatMap((i) => (i.effects ?? []).filter((e) => works(e, i))) : [];
  const added = {};
  let from = combat.determination?.attribute || "toughness";
  for (const change of active.flatMap((e) => e.system.changes ?? [])) {
    if (change.key === "system.combat.determination.attribute") from = change.value;
    else if (change.type === "add") added[change.key] = (added[change.key] ?? 0) + Number(change.value);
  }

  const armour = threat.items.filter((i) => i.type === "armour" && i.system.equipped);
  const isShield = (i) => i.system.traits?.some((t) => t.name === "shield");
  const shields = armour.filter(isShield).reduce((sum, i) => sum + i.system.rating, 0);
  const rating = Math.max(0, ...armour.filter((i) => !isShield(i)).map((i) => i.system.rating)) + shields;

  const result = {
    defence: Math.max(attribute.initiative - 1 + bonus("defence") + shields, 1) + (SIZES[combat.size] ?? 0),
    resilience: Math.max(attribute.toughness + 1 + bonus("resilience") + rating, 1),
    determination: Math.max(attribute[from] + bonus("determination") + active.reduce((sum, e) => sum + dice(e), 0), 1),
    resolve: Math.max(attribute.willpower - 1, 1) + bonus("resolve"),
    conviction: Math.max(attribute.willpower + bonus("conviction"), 1),
    passiveAwareness: Math.max(Math.ceil((attribute.intellect + total(skills.awareness)) / 2) + bonus("passiveAwareness"), 1),
  };
  const uses = (statistic) => active.some((e) => e.system.scriptData.some((s) => s.label === `Uses ${statistic}`));
  if (uses("Resolve")) result.determination = result.resolve;
  if (uses("Stealth")) result.determination = attribute.agility + total(skills.stealth);
  return result;
}

// As in the system's VehicleCombatModel, with this Threat as pilot and gunner. The weapons are as printed: the
// Strength of whoever fires them never counts
export function calculateVehicle({ system, items }, crew) {
  const { combat, mnvr } = system;
  const added = (key) => items.flatMap((i) => (i.effects ?? []).filter((e) => works(e, i))).flatMap((e) => e.system.changes ?? [])
    .filter((c) => c.key === key && c.type === "add").reduce((sum, c) => sum + Number(c.value), 0);
  const trained = (skill, attribute) => total(crew.system.skills[skill]) + total(crew.system.attributes[attribute]);
  const weapon = ({ system: { category, damage, ed, ap, attack, range, salvo } }) => ({
    pool: (category === "melee" ? trained("weaponSkill", "initiative") : trained("ballisticSkill", "agility")) + attack.bonus,
    damage: damage.base, ed: (ed ?? damage.ed).base, ap: (ap ?? damage.ap).base,
    salvo: salvo ?? 0, short: range.short, medium: range.medium, long: range.long, melee: range.melee,
  });
  return {
    defence: Math.min(total(crew.system.attributes.initiative), mnvr) + combat.defence.bonus + added("system.combat.defence.bonus"),
    resilience: combat.resilience.total + combat.resilience.bonus + added("system.combat.resilience.bonus"),
    wounds: combat.wounds.max + combat.wounds.bonus, speed: combat.speed + added("system.combat.speed"), fly: combat.fly, mnvr,
    weapons: Object.fromEntries(items.filter((i) => i.type === "weapon").map((i) => [i._id, weapon(i)])),
  };
}

export const printedDetermination = (threat) =>
  Number(threat.items.find((i) => i.system.abilityType === "determination")?.system.description.match(/roll (\d+)d6/i)?.[1]) || null;

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const row = (...cells) => console.log(cells.map((cell, i) => String(cell).padEnd([44, 20, 9, 8, 8][i])).join("").trimEnd());
  const people = threats.filter((t) => t.type === "threat");
  let count = 0;

  console.log("HIDDEN BONUSES\n");
  row("Threat", "Statistic", "Formula", "Hidden", "Sheet");
  for (const threat of people) {
    const formula = calculate(threat, { hidden: false, effects: false });
    const sheet = calculate(threat, { effects: false });
    for (const [key, name] of Object.entries(STATISTICS)) {
      const bonus = threat.system.combat[key]?.bonus;
      if (!bonus) continue;
      row(threat.name, name, formula[key], bonus > 0 ? `+${bonus}` : bonus, sheet[key]);
      count++;
    }
  }
  console.log(`\n${count} hidden bonuses\n\nDETERMINATION THAT DOES NOT MATCH THE PRINTED DICE\n`);
  row("Threat", "", "Sheet", "Printed");
  for (const threat of people) {
    const printed = printedDetermination(threat);
    const { determination } = calculate(threat);
    if (printed && printed !== determination) row(threat.name, "", determination, printed);
  }
}
