// Attach the effects described in src/automation/*.yml to the pack sources, and
// write every script they use to scripts/library.js.
//
//   npm run automate
//
// Safe to run again at any time: effects made by this tool carry a flag, and are
// replaced on each run. Effects added by hand in Foundry are never touched.
//
// A rule matches items by name ("Battlecry: ", "Ruin: " and similar prefixes are
// ignored). It can be narrowed with:
//   match       pattern for the full item name, instead of "rules"
//   text        pattern the printed rule text must contain
//   skip        pattern the printed rule text must not contain
//   types       item types
//   only        actor names
//   skipActors  actor names
import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import yaml from "js-yaml";

const root = fileURLToPath(new URL("..", import.meta.url));
const MODULE = "wng-apocryphal-adversaries";
const SYSTEM = "wrath-and-glory";
const ICONS = `systems/${SYSTEM}/assets/icons/conditions`;
const PREFIX = /^(battlecry|ruin|reaction|determination|wrath|annihilation|complication|mob ability|mob|action|adversary trait|exalted greater daemon|relic)\s*:\s*/;
const CONDITIONS = ["bleeding", "blinded", "exhausted", "fear", "frenzied", "hindered", "onfire", "pinned", "poisoned", "prone", "restrained", "staggered", "terror", "vulnerable"];
const AsyncFunction = (async () => {}).constructor;

const problems = [];
const list = (value) => (value === undefined ? [] : [value].flat());
const plain = (text) => String(text ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&rsquo;|[’‘]/g, "'").replace(/&amp;/g, "&").replace(/&minus;/g, "-").replace(/\s+/g, " ").trim();
const simple = (name) => plain(name).toLowerCase().replace(PREFIX, "");
const hash = (text) => createHash("sha256").update(text).digest("base64").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);

// ---------------------------------------------------------------- Definitions

const named = {};
const rules = {};
for (const file of (await readdir(join(root, "src", "automation"))).filter((f) => f.endsWith(".yml")).sort()) {
  const doc = yaml.load(await readFile(join(root, "src", "automation", file), "utf8"));
  for (const [name, code] of Object.entries(doc.scripts ?? {})) {
    if (named[name]) problems.push(`${file}: script ${name} is defined twice`);
    named[name] = code;
  }
  for (const [key, rule] of Object.entries(doc.rules ?? {})) {
    if (rules[key]) problems.push(`${file}: rule ${key} is defined twice`);
    rules[key] = { key, used: 0, ...rule, names: list(rule.rules).map(simple) };
  }
}

// ---------------------------------------------------------------- Script library
// Every script gets a readable 16 character id, and effects refer to it as [Script.id]

const library = {};
function addScript(id, code, where) {
  code = code.trim();
  try {
    new AsyncFunction("args", code);
  } catch (err) {
    problems.push(`${where}: ${err.message}`);
  }
  if (library[id] !== undefined && library[id] !== code) problems.push(`${where}: script id ${id} is already used by another script`);
  library[id] = code;
  return `[Script.${id}]`;
}

const padded = (name, suffix = "") => name.slice(0, 16 - suffix.length).padEnd(16 - suffix.length, "0") + suffix;

function script(code, where, suffix) {
  if (!code) return "";
  if (code.startsWith("[Script.")) return code; // one of the system's own scripts
  if (!code.startsWith("$")) return addScript(padded(where, suffix), code, where);
  const name = code.slice(1);
  if (!named[name]) problems.push(`${where}: no script called ${name}`);
  return addScript(padded(name), named[name] ?? "", name);
}

// ---------------------------------------------------------------- Effects

const titleCase = { onfire: "On Fire" };
function parseCondition(text) {
  const [, name, value] = String(text).trim().match(/^(.*?)\s*(\d+)?$/);
  const id = { pinning: "pinned", blind: "blinded", knockdown: "prone" }[name.toLowerCase()] ?? name.toLowerCase().replace(/\s+/g, "");
  if (!CONDITIONS.includes(id)) return null;
  const label = titleCase[id] ?? id[0].toUpperCase() + id.slice(1);
  return { id, value: Number(value) || null, name: value ? `${label} [${value}]` : label };
}

function transferData(transfer = "document") {
  const data = { type: "document", documentType: "Actor" };
  if (typeof transfer === "string") {
    if (transfer === "item") data.documentType = "Item";
    else if (transfer === "self") Object.assign(data, { type: "target", selfOnly: true });
    else data.type = transfer;
    return data;
  }
  if (transfer.aura || transfer.area) {
    data.type = transfer.aura ? "aura" : "area";
    data.area = { radius: String(transfer.aura ?? transfer.area) };
  }
  if (transfer.target) data.type = "target";
  if (transfer.equip) data.equipTransfer = true;
  if (transfer.filter) data.filter = transfer.filter;
  return data;
}

function buildEffect(def, item, key, index) {
  const conditions = list(def.condition ?? def.conditions).map(parseCondition);
  if (conditions.includes(null)) problems.push(`${key}: unknown condition in ${JSON.stringify(def.condition ?? def.conditions)}`);

  const scriptData = list(def.scripts).map((s, i) => {
    const at = `${index}${i}`;
    const options = { hideScript: script(s.hide, key, `${at}h`), activateScript: script(s.activate, key, `${at}a`), submissionScript: script(s.submission, key, `${at}s`) };
    if (s.targeter) options.targeter = true;
    for (const name of Object.keys(options)) if (!options[name]) delete options[name];
    return { label: s.label, trigger: s.trigger, script: script(s.script, key, `${at}m`), options };
  });

  // The system drops a condition's number when an effect applies it, so add the condition directly
  if (conditions.length) {
    const lines = conditions.map((c) => `await this.actor.addCondition("${c.id}"${c.value ? `, {"${SYSTEM}": {value: ${c.value}}}` : ""});`);
    scriptData.unshift({ label: "Add Condition", trigger: "immediate", script: [...lines, "return false;"].join("\n"), options: {} });
  }

  const transfer = transferData(def.transfer);
  // A one-off effect must not be applied again each time a token moves inside its area
  const oneOff = !def.changes && scriptData.every((s) => s.trigger === "immediate");
  if (oneOff && transfer.type === "area") transfer.area.duration = "instantaneous";
  if (oneOff && transfer.type === "aura") problems.push(`${key}: an aura needs a script other than "immediate", or it repeats`);
  if (def.avoid) transfer.avoidTest = def.avoid;

  const effect = {
    _id: hash(`${item._id}.${key}.${index}`),
    name: def.name ?? (conditions.length ? conditions.map((c) => c.name).join(" and ") : item.name),
    img: conditions.length ? `${ICONS}/${conditions[0].id}.svg` : item.img,
    type: "base",
    system: { transferData: transfer, scriptData },
    disabled: def.disabled ?? false,
    transfer: true,
    statuses: [],
    flags: { [MODULE]: { automation: key } },
  };
  if (def.changes) effect.system.changes = def.changes.map(([path, type, value]) => ({ key: path, type, value, phase: "initial", priority: null }));
  return effect;
}

// ---------------------------------------------------------------- Weapons
// Inflict and Flamer apply their condition, and dice Blast ratings are rolled

function weaponRules(item) {
  const traits = item.system.traits ?? [];
  const damage = (item.system.damage?.base ?? 0) || (item.system.ed?.base ?? 0);
  const made = [];
  for (const trait of traits.filter((t) => /^inflict/.test(t.name))) {
    const text = trait.rating ?? trait.display?.match(/\((.*)\)/)?.[1] ?? "";
    if (!parseCondition(text)) problems.push(`${item.name}: Inflict "${text}" is not a condition`);
    // A weapon that does no damage never reaches the "damage" step, so its condition is applied from the card
    else made.push(["Inflict", { condition: text, transfer: damage ? "damage" : "target" }]);
  }
  const burning = made.some(([, def]) => parseCondition(def.condition).id === "onfire");
  if (traits.some((t) => t.name === "flamer") && !burning) made.push(["Flamer", { condition: "on fire", transfer: "damage" }]);
  if (/\dd\d/.test(traits.find((t) => t.name === "blast")?.rating ?? "")) {
    made.push(["RollBlast", { name: "Roll Blast", transfer: "item", scripts: [{ trigger: "rollWeaponTest", label: "Roll Blast", script: "$RollBlast" }] }]);
  }
  return made.map(([key, def], index) => {
    const effect = buildEffect(def, item, key, index);
    // Tells the wngRules.js world script that this weapon already has its Inflict effect
    const condition = key === "Inflict" && parseCondition(def.condition);
    if (condition) effect.flags.world = { autoInflict: { id: condition.id, value: condition.value } };
    return effect;
  });
}

// ---------------------------------------------------------------- Apply

function merge(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === "object" && !Array.isArray(value)) target[key] = merge({ ...(target[key] ?? {}) }, value);
    else target[key] = value;
  }
  return target;
}

function matches(rule, item, actor, name, text) {
  if (rule.names.length && !rule.names.includes(name)) return false;
  if (rule.match && !new RegExp(rule.match, "i").test(plain(item.name))) return false;
  if (rule.types && !rule.types.includes(item.type)) return false;
  if (rule.only && !list(rule.only).includes(actor)) return false;
  if (rule.skipActors?.includes(actor)) return false;
  if (rule.text && !new RegExp(rule.text, "i").test(text)) return false;
  return !(rule.skip && new RegExp(rule.skip, "i").test(text));
}

function automate(item, actor, keyPrefix) {
  if (item.type === "keyword") return 0;
  const kept = (item.effects ?? []).filter((e) => !e.flags?.[MODULE]?.automation);
  const text = plain(`${item.system?.description ?? ""} ${item.system?.effect ?? ""}`);
  const name = simple(item.name);
  const made = item.type === "weapon" ? weaponRules(item) : [];

  for (const rule of Object.values(rules)) {
    if (!matches(rule, item, actor, name, text)) continue;
    rule.used++;
    if (rule.set) merge(item.system, structuredClone(rule.set));
    list(rule.effects).forEach((def, index) => made.push(buildEffect(def, item, rule.key, index)));
  }

  // Fear and Terror battlecries carry the Test their text asks for
  const fear = item.type === "ability" && text.match(/DN ?(\d+) (Fear|Terror) Test/i);
  if (fear) {
    item.system.test = { self: false, dn: Number(fear[1]), type: "resolve", specification: fear[2].toLowerCase() };
    fearTests++;
  }

  const before = item.effects ?? [];
  item.effects = [...kept, ...made.map((e) => ({ ...e, _key: `${keyPrefix}.${e._id}` }))];
  if (!before.length && !item.effects.length) return 0;
  return made.length;
}

let fearTests = 0;
let effects = 0;
let written = 0;
const module = JSON.parse(await readFile(join(root, "module.json"), "utf8"));
for (const pack of module.packs) {
  const dir = join(root, "src", "packs", pack.name);
  for (const file of (await readdir(dir)).filter((f) => f.endsWith(".yml") && !f.startsWith("_Folder_"))) {
    const path = join(dir, file);
    const source = await readFile(path, "utf8");
    const doc = yaml.load(source);
    if (pack.type === "Item") effects += automate(doc, null, `!items.effects!${doc._id}`);
    else for (const item of doc.items ?? []) effects += automate(item, doc.name, `!actors.items.effects!${doc._id}.${item._id}`);
    if (JSON.stringify(doc) === JSON.stringify(yaml.load(source))) continue;
    await writeFile(path, yaml.dump(doc, { lineWidth: -1, quotingType: '"', noRefs: true }));
    written++;
  }
}

const unused = Object.values(rules).filter((r) => !r.used).map((r) => r.key);
if (unused.length) problems.push(`rules that match nothing: ${unused.join(", ")}`);

const entries = Object.entries(library).sort(([a], [b]) => a.localeCompare(b, "en"));
await writeFile(
  join(root, "scripts", "library.js"),
  `// Made by "npm run automate" from src/automation. Edit the scripts there, not here.\nexport default ${JSON.stringify(Object.fromEntries(entries), null, 2)};\n`,
);

console.log(`${effects} effects from ${Object.keys(rules).length} rules and ${entries.length} scripts, ${fearTests} Fear or Terror tests; ${written} sources changed`);
if (process.argv.includes("--list")) for (const r of Object.values(rules)) console.log(`${String(r.used).padStart(4)}  ${r.key}`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n  - ${problems.join("\n  - ")}`);
  process.exit(1);
}
