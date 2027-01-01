// Attach the effects described in src/automation/*.yml to the pack sources, and
// write every script they use to scripts/library.js.
//
//   npm run automate
//
// Safe to run again at any time: effects made by this tool carry a flag, and are
// replaced on each run. Effects added by hand in Foundry are never touched.
//
// A file's "folders" is a pattern for the compendium folders its rules cover.
// Without it, as in shared.yml, they cover every faction.
//
// A rule matches items by name. It can be narrowed with:
//   match       pattern for the full item name, instead of "rules"
//   ability     action type of an ability: battlecry, ruin, wrath, reaction, determination, annihilation ...
//   text        pattern the printed rule text must contain
//   skip        pattern the printed rule text must not contain
//   types       item types. Keywords only match a rule that names them here
//   only        actor names
//   items       true for compendium items only, not the copies on actors
//   skipActors  actor names
//   unlessArmour  an armour trait. Skips actors who wear armour with it, because the system does the work
// "set" changes the item's own data, and "mortal" gives a psychic power its Mortal Wounds.
//
// A rule holds "effects", or one effect's fields directly. Scripts can be written
// out (trigger, label, script, hide, activate), or in one of these short forms:
//   { add: { pool: 2, ed: tier }, when: melee, if: charging }   a dialog modifier
//   { penalty: 2, when: melee }                                 up to 2 less DN on a Multi-Attack, see $TakeOffPenalty
//   { note: May re-roll 1s, when: attack }                      a line on the test card
//   { trait: [mortal, 1], when: melee }                         a trait for the actor's weapons
//   { crit: bleeding, when: melee }                             a condition on a Wrath Critical
//   { speed: 2, label: Charge }                                 a button on the Effects tab: +2 Speed until the turn ends.
//                                                               Not together with "changes"
//   { gain: mortal, when: melee, ruin: 1 }                      the ticked attack gains Mortal (1), "rending 3"
//                                                               or, like Inflict, a condition
// An effect with "inflicts: 1d3 + Tier" deals those Mortal Wounds to whoever it is applied to,
// "heals" does the opposite, and "immune: [poisoned]" removes conditions as they arrive.
// "when" hides it unless the test matches, "if" ticks it by itself, "ask: true"
// leaves it for the GM to tick, "ruin: 1" spends Ruin, and "until: true" on the
// effect ends it on its source's next turn. "transfer: { aura: 6, ally: NECRON }" or
// "enemy: PSYKER" limits who it affects ("&" is and, "," is or), and "button: false" keeps it off the sheet.
// "transfer: { area: 9, keep: true }" affects whoever is inside when the template is placed, wherever they go afterwards.
// {1} in a name is the first group in "text". "description" is the text the effect shows on its own sheet.
// The same aura from two sources counts once: the tool adds that check to every script of an aura, and turns
// an aura's "changes" into a script, because Foundry would add them up.
// Everything an ability does to the same recipient becomes one effect with several scripts, so only write
// a second effect for another recipient (its owner and an aura), or for a choice between effects.
import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import yaml from "js-yaml";

const root = fileURLToPath(new URL("..", import.meta.url));
const MODULE = "wng-apocryphal-adversaries";
const SYSTEM = "wrath-and-glory";
const ICONS = `systems/${SYSTEM}/assets/icons/conditions`;
const CONDITIONS = ["bleeding", "blinded", "exhausted", "fear", "frenzied", "hindered", "onfire", "pinned", "poisoned", "prone", "restrained", "staggered", "terror", "vulnerable"];
const AsyncFunction = (async () => {}).constructor;

const problems = [];
const list = (value) => (value === undefined ? [] : [value].flat());
const plain = (text) => String(text ?? "").replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&rsquo;|[’‘]/g, "'").replace(/&amp;/g, "&").replace(/&minus;/g, "-").replace(/\s+/g, " ").trim();
const simple = (name) => plain(name).toLowerCase();
const hash = (text) => createHash("sha256").update(text).digest("base64").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);

// ---------------------------------------------------------------- Definitions

const named = {};
const rules = {};
for (const file of (await readdir(join(root, "src", "automation"))).filter((f) => f.endsWith(".yml")).sort()) {
  const doc = yaml.load(await readFile(join(root, "src", "automation", file), "utf8"));
  for (const [name, code] of Object.entries(doc.scripts ?? {})) {
    if (named[name]) problems.push(`${file}: script ${name} is defined twice`);
    if (typeof code !== "string") problems.push(`${file}: ${name} is under "scripts", but it is not a script`);
    named[name] = code;
  }
  for (const [key, rule] of Object.entries(doc.rules ?? {})) {
    if (rules[key]) problems.push(`${file}: rule ${key} is defined twice`);
    const single = ["scripts", "changes", "condition", "conditions", "inflicts", "heals", "immune"].some((field) => rule[field]);
    rules[key] = { key, used: 0, folders: doc.folders && new RegExp(doc.folders), ...rule, effects: single ? rule : rule.effects, names: list(rule.rules).map(simple) };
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

// Long names keep a few hashed letters, so that two with the same start stay apart
const padded = (name, suffix = "") => {
  const room = 16 - suffix.length;
  return (name.length > room ? name.slice(0, room - 3) + hash(name).slice(0, 3) : name.padEnd(room, "0")) + suffix;
};

// "$Name" on a line of its own stands for that named script
const spelledOut = (code) => code.replace(/^([ \t]*)\$(\w+)$/gm, (line, space, name) => (named[name] ? spelledOut(named[name].trim()).replace(/^/gm, space) : line));

function script(code, where, suffix) {
  if (!code) return "";
  if (code.startsWith("[Script.")) return code; // one of the system's own scripts
  if (!/^\$\w+$/.test(code.trim())) return addScript(padded(where, suffix), spelledOut(code), where);
  const name = code.trim().slice(1);
  if (!named[name]) problems.push(`${where}: no script called ${name}`);
  return addScript(padded(name), spelledOut(named[name] ?? ""), name);
}

// ---------------------------------------------------------------- Short forms

const TIER = 'game.settings.get("wrath-and-glory", "tier")';
const FIELDS = { pool: "pool", dn: "difficulty", ed: "ed.value", ap: "ap.value", damage: "damage", wrath: "wrath" };
// "[LEGION]" and the like stand for a name the GM fills in, so any ally of that faction counts
const PLACEHOLDERS = { "[LEGION]": "HERETIC ASTARTES", "[MARK OF CHAOS]": "CHAOS", "[REGIMENT]": "ASTRA MILITARUM", "[SEPT]": "T’AU EMPIRE", "[CRAFTWORLD]": "ASURYANI", "[DYNASTY]": "NECRON" };
// The premium modules write "T'AU" as well as "T'AU EMPIRE", and either kind of apostrophe
const spellings = (keyword) => (keyword === "T’AU EMPIRE" ? [keyword, "T’AU"] : [keyword]).flatMap((k) => (k.includes("’") ? [k, k.replaceAll("’", "'")] : [k]));
const keywords = (text) => {
  const known = text.split(",").flatMap((k) => spellings(k.trim()));
  return JSON.stringify(known.length > 1 ? known : known[0]);
};

// Each returns [test in a dialog, the same test on a finished roll]
function when(name = "any") {
  const [kind, value] = [name.split(" ")[0], name.split(" ").slice(1).join(" ")];
  const tests = {
    any: ["true", "true"],
    attack: ["args.weapon", "args.weapon"],
    melee: ["args.weapon?.isMelee", "args.weapon?.isMelee"],
    ranged: ["args.weapon?.isRanged", "args.weapon?.isRanged"],
    psychic: ['args.skill == "psychicMastery"', 'args.testData.skill == "psychicMastery" || args.item?.type == "psychicPower"'],
    power: ["args.power", 'args.item?.type == "psychicPower"'],
    resolve: ["args.context.resolve", 'args.context.rollClass == "ResolveTest"'],
    conviction: ["args.context.conviction", '["CorruptionTest", "MutationTest"].includes(args.context.rollClass)'],
    determination: ["args.context.determination", "args.determination"],
    multi: ["args.context.multi > 1", "args.context.multi > 1"],
    skill: value ? [`args.skill == "${value}"`, `args.testData.skill == "${value}"`] : ["args.skill", "args.testData.skill"],
    attribute: [`args.attribute == "${value}" && !args.skill`, `args.testData.attribute == "${value}" && !args.testData.skill`],
  };
  if (!tests[kind]) problems.push(`unknown "when: ${name}"`);
  return tests[kind] ?? tests.any;
}

function condition(name) {
  const [kind, value] = [name.split(" ")[0], name.split(" ").slice(1).join(" ")];
  const tests = {
    charging: ["args.fields.charging", "args.result.charging"],
    short: ['args.fields.range == "short"', 'args.result.range == "short"'],
    wounded: ['args.actor.statuses.has("wounded")', 'args.actor.statuses.has("wounded")'],
    target: [`args.target?.hasKeyword(${keywords(value)})`, `args.targetTokens.some(t => t.actor?.hasKeyword(${keywords(value)}))`],
  };
  return tests[kind] ?? [name, name];
}

// Threats have no Rank, so theirs is the Tier
const amount = (value) => String(value).replace(/\btier\b/g, TIER).replace(/\brank\b/g, `(args.actor.system.advances?.rank || ${TIER})`).replace(/\bsalvo\b/g, "(Number(args.weapon.system.salvo) || 0)");

function longForm(s, name, key) {
  const label = s.label ?? name;
  if (s.penalty) {
    const attack = [s.when && when(s.when)[0], when("multi")[0]].filter(Boolean).join(" && ");
    s = { ...s, script: `let off = ${amount(s.penalty)};\n$TakeOffPenalty`, attack };
  }
  if (s.add || s.gain || s.penalty) {
    const flag = `args.context.flags.gain${key} = true;`;
    const lines = Object.entries(s.add ?? {}).map(([field, value]) => {
      if (!FIELDS[field]) problems.push(`${name}: cannot add to "${field}"`);
      return Number(value) < 0 ? `args.fields.${FIELDS[field]} -= ${-value};` : `args.fields.${FIELDS[field]} += ${amount(value)};`;
    });
    const dialog = {
      trigger: "dialog", label: s.ruin ? `${label} (${s.ruin} Ruin)` : label, targeter: s.targeter,
      script: s.script ?? lines.join("\n"),
      hide: s.attack ? `return !(${s.attack});` : s.when === "determination" ? "$NotDetermination" : s.when ? `return !(${when(s.when)[0]});` : "",
      activate: s.ask || s.ruin ? "" : s.when === "determination" && !s.if ? "$IsDetermination" : `return ${[s.when && s.if && when(s.when)[0], s.if && `(${condition(s.if)[0]})`].filter(Boolean).join(" && ") || "true"};`,
      submission: [s.gain && flag, s.ruin && (s.ruin === 1 && !s.gain ? "$SpendRuin" : named.SpendRuin.replaceAll("1", s.ruin))].filter(Boolean).join("\n"),
    };
    if (!s.gain) return dialog;
    const gained = `if (!args.test?.context.flags.gain${key}) return;\n`;
    const [, rending] = s.gain.match(/^rending (\d)$/) ?? [];
    if (s.gain === "mortal") return [dialog, { trigger: "preApplyDamage", label: "Mortal (1)", script: `${gained}${named.ExaltedMortal}` }];
    if (rending) return [dialog, { trigger: "preApplyDamage", label: `Rending (${rending})`, script: `${gained}if (args.test.result.shifted.length > 0) args.modifiers.ap.push({ label: this.effect.name, value: ${rending} });` }];
    const c = parseCondition(s.gain);
    return [dialog, { trigger: "applyDamage", label: c.name, script: `${gained}if (args.wounds + args.shock + args.mortal > 0) await args.actor.addCondition("${c.id}"${c.value ? `, {"${SYSTEM}": {value: ${c.value}}}` : ""});` }];
  }
  if (s.note) {
    const tests = [s.when && when(s.when)[1], s.if && condition(s.if)[1]].filter(Boolean);
    const add = `args.result.text[this.effect.id] = { label: this.effect.name, description: ${JSON.stringify(s.note)} };`;
    return { trigger: "rollTest", label, script: tests.length ? `if (${tests.map((t) => (tests.length > 1 && t.includes("||") ? `(${t})` : t)).join(" && ")}) ${add}` : add };
  }
  if (s.speed) return [
    { trigger: "manual", label: `${label} (+${s.speed === "tier" ? "Tier" : s.speed} Speed)`, script: `let on = this.effect.system.changes?.length;\nawait this.effect.update({ "system.changes": on ? [] : [{ key: "system.combat.speed", type: "add", value: ${amount(s.speed)}, phase: "initial", priority: null }] });` },
    { trigger: "endTurn", label: "Speed Back to Normal", script: 'if (this.effect.system.changes?.length) await this.effect.update({ "system.changes": [] });' },
  ];
  if (s.trait) {
    const [trait, rating] = s.trait;
    const kind = { melee: " || !args.item.system.isMelee", ranged: " || !args.item.system.isRanged" }[s.when] ?? "";
    const named = s.weapon ? ` || !/${s.weapon}/i.test(args.item.name)` : "";
    const data = JSON.stringify(rating === undefined ? { name: trait } : { name: trait, rating: String(rating) });
    const gives = {
      trigger: "prepareOwnedItemBaseData", label,
      script: `if (args.item.type != "weapon"${kind}${named}) return;\nlet traits = args.item.system.traits;\n${s.stack ? `traits.add([${data}]);` : `if (!traits.has("${trait}")) traits.list.push(${data});`}`,
    };
    if (trait !== "inflict") return gives;
    const c = parseCondition(rating);
    return [gives, { trigger: "applyDamage", label: c.name, script: `$InflictGiven\nawait inflict("${rating}", "${c.id}"${c.value ? `, ${c.value}` : ""});` }];
  }
  if (s.crit) {
    const lines = list(s.crit).map(parseCondition).map((c) => `    await token.actor?.addCondition("${c.id}"${c.value ? `, {"${SYSTEM}": {value: ${c.value}}}` : ""});`);
    return {
      trigger: "rollWeaponTest", label,
      script: `if (!args.result.isWrathCritical${s.when ? ` || !(${when(s.when)[1]})` : ""}) return;\nfor (let token of args.targetTokens) {\n${lines.join("\n")}\n}`,
    };
  }
  return s;
}

// ---------------------------------------------------------------- Auras that count once

const statistic = (path) => path.replace(/\.(bonus|base)$/, "").split(".").pop().replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());

// Vehicles lack some of these statistics
function changesAsScript(changes) {
  const lines = changes.map(([path, type, value]) => {
    if (type !== "add") problems.push(`an aura cannot "${type}" ${path}`);
    const parent = `this.actor.${path.replace(/\.\w+$/, "")}`;
    const guard = path === "system.combat.speed" ? "" : `if (${parent.replace(/\.(?=\w+$)/, "?.")}) `;
    return `${guard}this.actor.${path} ${value < 0 ? "-" : "+"}= ${Math.abs(value)};`;
  });
  return { trigger: "prePrepareDerivedData", label: changes.map(([path]) => statistic(path)).join(" and "), script: lines.join("\n") };
}

// Named scripts that already count once keep their own check, and a script that ends its effect must always run.
// It is the same aura if the rule's name and the script are the same: a premium module can have an aura of that name with another rule
function countOnce(s, rule) {
  const code = spelledOut(s.script);
  if (/args\.flags(?!\.penalty)|let leaders|allApplicableEffects|this\.effect\.delete/.test(code)) return s;
  const check = s.trigger === "dialog"
    ? `let once = "${s.label} (${hash(code).slice(0, 4)})";\nif (args.flags[once]) return;\nargs.flags[once] = true;`
    : "let same = effect => !effect.disabled && effect.system.scriptData?.some(s => s.script == this.script.script);\nif ([...this.actor.allApplicableEffects()].find(same) != this.effect) return;";
  const script = `// ${rule}: the same aura from two sources counts once\n${check}\n${code}`;
  return { ...s, script, id: padded(rule.replace(/[^A-Za-z]/g, ""), hash(`${s.label} ${script}`).slice(0, 4)) };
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

// A keyword is printed in capitals, and the premium modules name its effect "Dark Angels"
const effectName = (item) => (item.type !== "keyword" || item.name.startsWith("[") ? item.name
  : item.name.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (all, before, letter) => before + letter.toUpperCase()).replace(/ (Of|The)\b/g, (word) => word.toLowerCase()));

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
    if (transfer.keep) Object.assign(data.area, { duration: "instantaneous", keep: true });
  }
  if (transfer.target) data.type = "target";
  if (transfer.equip) data.equipTransfer = true;
  if (transfer.filter) data.filter = transfer.filter;
  if (transfer.includeSelf && transfer.area) data.area.aura = { transferred: true };
  // "ally: NECRON & CANOPTEK" and "enemy: PSYKER": who it affects. "any" is everyone on that side
  // "name" narrows it to actors whose name matches a pattern
  const side = transfer.ally ?? transfer.enemy;
  if (side) {
    const known = side.replace(/\[[A-Z ]+\]/g, (placeholder) => PLACEHOLDERS[placeholder] ?? placeholder);
    const lacks = side === "any" ? [] : known.split("&").map((k) => `!this.actor.hasKeyword(${keywords(k)})`);
    if (transfer.name) lacks.unshift(`!/${transfer.name}/i.test(this.actor.name)`);
    data.filter = `return ${[...lacks, `${transfer.ally ? "!" : ""}this.actor.sameSideAs(this.effect.sourceActor)`].join(" || ")};`;
  }
  return data;
}

// An aura does not reach its owner. If the text includes them, "own" makes the second effect that they need, with the same name, as
// the premium modules do
const includesOwner = (def) => Boolean(def.transfer?.aura && def.transfer.includeSelf);

function buildEffect(definition, item, key, index, groups, own = false) {
  // {1} stands for what the first group in the rule's "text" matched
  const def = groups?.length > 1 ? JSON.parse(JSON.stringify(definition, (k, v) => (k !== "scripts" && typeof v === "string" ? v.replace(/\{(\d)\}/g, (_, n) => groups[n]) : v))) : definition;
  const conditions = list(def.condition ?? def.conditions).map(parseCondition);
  if (conditions.includes(null)) problems.push(`${key}: unknown condition in ${JSON.stringify(def.condition ?? def.conditions)}`);

  const scripts = list(def.scripts).flat().flatMap((s, i) => longForm(s, definition.name?.replace(/\s*\[.*\]/, "") ?? plain(effectName(item)).replace(/^[^:]*:\s*(?=\S)/, ""), `${key}${index}${i}`));
  if (def.inflicts) scripts.push({ trigger: "immediate", label: "Mortal Wounds", script: "$MortalFromName" });
  if (def.heals) scripts.push({ trigger: "immediate", label: "Heal", script: "$HealFromName" });
  if (def.immune) {
    const immune = JSON.stringify(list(def.immune));
    scripts.push({ trigger: "preUpdateDocument", label: "Condition Immunity", script: `if (args.type != "effect" || args.options.action != "create" || !${immune}.some(c => args.document.statuses.has(c))) return;\nthis.script.notification(\`Immune to \${args.document.name}\`);\nreturn false;` });
    // An immunity that arrives later also ends what is already there
    if (def.transfer) scripts.push({ trigger: "immediate", label: "Condition Immunity", script: `for (let condition of ${immune}) await this.actor.hasCondition(condition)?.delete();` });
  }
  if (def.until) scripts.push({ trigger: "updateCombat", label: "Ends on the Source's Next Turn", script: "$UntilSourceTurn" });
  const aura = Boolean(def.transfer?.aura);
  if (aura && def.changes) scripts.unshift(changesAsScript(def.changes));
  const rule = plain(def.name ?? effectName(item)).replace(/ \((?:Aura|variant)\)$/, "");
  const scriptData = scripts.map((s) => (aura ? countOnce(s, rule) : s)).map((s, i) => {
    const at = `${index}${i}`;
    const options = { hideScript: script(s.hide, key, `${at}h`), activateScript: script(s.activate, key, `${at}a`), submissionScript: script(s.submission, key, `${at}s`) };
    if (s.targeter) options.targeter = true;
    for (const name of Object.keys(options)) if (!options[name]) delete options[name];
    return { label: s.label, trigger: s.trigger, script: s.id ? addScript(s.id, s.script, key) : script(s.script, key, `${at}m`), options };
  });

  // The system drops a condition's number when an effect applies it, so add the condition directly.
  // An effect that does nothing else is not created
  const lasting = Boolean(def.changes) || scriptData.some((s) => s.trigger !== "immediate");
  if (conditions.length) {
    const lines = conditions.map((c) => `await this.actor.addCondition("${c.id}"${c.value ? `, {"${SYSTEM}": {value: ${c.value}}}` : ""});`);
    scriptData.unshift({ label: "Add Condition", trigger: "immediate", script: [...lines, ...(lasting ? [] : ["return false;"])].join("\n"), options: {} });
  }

  const transfer = transferData(own ? "document" : def.transfer);
  if (own && def.transfer.equip) transfer.equipTransfer = true;
  // A one-off effect must not be applied again each time a token moves inside its area
  if (!lasting && transfer.type === "area") transfer.area.duration = "instantaneous";
  if (!lasting && transfer.type === "aura") problems.push(`${key}: an aura needs a script other than "immediate", or it repeats`);
  if (def.avoid) transfer.avoidTest = def.avoid;
  // Using an ability or power shows its effects on a chat card. Armour, gear and talents get a button on the sheet as well
  if (["armour", "gear", "talent"].includes(item.type) && ["target", "area"].includes(transfer.type) && def.transfer.button !== false) transfer.testIndependent = true;

  const effect = {
    _id: hash(`${item._id}.${key}.${index}${own ? ".own" : ""}`),
    name: def.name ?? (def.inflicts ? `Mortal Wounds [${def.inflicts}]` : def.heals ? `Heal [${def.heals}]` : conditions.length && !lasting ? conditions.map((c) => c.name).join(" and ") : effectName(item)),
    img: conditions.length && !lasting ? `${ICONS}/${conditions[0].id}.svg` : item.img,
    type: "base",
    system: { transferData: transfer, scriptData },
    disabled: def.disabled ?? false,
    transfer: true,
    statuses: [],
    flags: { [MODULE]: { automation: key } },
  };
  if (def.description) effect.description = def.description;
  if (def.changes && !aura) effect.system.changes = def.changes.map(([path, type, value]) => ({ key: path, type, value, phase: "initial", priority: null }));
  return effect;
}

// ---------------------------------------------------------------- Apply

function merge(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === "object" && !Array.isArray(value)) target[key] = merge({ ...(target[key] ?? {}) }, value);
    else target[key] = value;
  }
  return target;
}

function matches(rule, item, owner, folder, name, text) {
  const actor = owner?.name;
  if (rule.folders && !rule.folders.test(folder)) return false;
  if (rule.names.length && !rule.names.includes(name)) return false;
  if (rule.match && !new RegExp(rule.match, "i").test(plain(item.name))) return false;
  if (rule.ability && item.system?.abilityType !== rule.ability) return false;
  if (rule.types ? !rule.types.includes(item.type) : item.type === "keyword") return false;
  if (rule.items && actor) return false;
  if (rule.only && !list(rule.only).includes(actor)) return false;
  if (rule.skipActors?.includes(actor)) return false;
  const worn = [item, ...(owner?.items.filter((i) => i.system.equipped) ?? [])].filter((i) => i.type === "armour");
  if (rule.unlessArmour && worn.some((i) => i.system.traits?.some((t) => t.name === rule.unlessArmour))) return false;
  if (rule.text && !new RegExp(rule.text, "i").test(text)) return false;
  return !(rule.skip && new RegExp(rule.skip, "i").test(text));
}

// Using one of these costs the Ruin its text asks for, unless one of its scripts already spends it
function ruinCost(item, name, text, made) {
  if (item.type !== "ability" || item.system.abilityType === "determination" || item.system.cost) return;
  if (made.some((e) => e.system.scriptData.some((s) => s.options.submissionScript))) return;
  const cost = text.match(/spend(?:s|ing)? (\d) Ruin/i)?.[1];
  if (cost) item.system.cost = Number(cost);
}

// "suffer 13 +3ED damage, AP -2, Mortal (1)" on a psychic power becomes its damage, and so does
// "Riptide explosion 14 +6ED / AP -3 / Blast (12)" on an ability
function printedDamage(item, name, text) {
  const plainText = text.replace(/[−–]/g, "-");
  const profile = "(\\d+) ?\\+ ?(\\d+) ?ED(?: damage)?(?:,? ?/? ?AP ?-?(\\d+))?";
  const printed = item.type === "psychicPower" ? plainText.match(new RegExp(`suffers? (?:a hit (?:of|dealing) )?${profile}`, "i"))
    : item.type === "ability" && (item.system.abilityType === "annihilation" || /explosion|artillery/i.test(`${item.name} ${text}`)) && plainText.match(new RegExp(profile, "i"));
  if (!printed || item.system.damage?.base) return;
  merge(item.system, { damage: { enabled: true, base: Number(printed[1]), ed: { base: Number(printed[2]) }, ap: { base: 0 - Number(printed[3] ?? 0) } } });
  const traits = (item.system.traits ??= []);
  for (const [, trait, rating] of plainText.matchAll(/\b(Mortal|Blast|Inflict) \(([^()]+)\)/gi)) {
    if (traits.some((t) => t.name === trait.toLowerCase())) continue;
    traits.push({ name: trait.toLowerCase(), rating: rating.replace(/^d/i, "1d").replace("Pinning", "Pinned").replace(/(\d)-\d$/, "$1") });
  }
  damagePowers.push(item.name);
}
const damagePowers = [];

// What an ability does to the same recipient is one effect with several scripts, named after the ability.
// Choices stay apart: effects applied to targets, and effects that start switched off
function mergeEffects(made, item) {
  const merged = [];
  for (const effect of made) {
    const { transferData, scriptData, changes = [] } = effect.system;
    const into = !effect.disabled && ["document", "aura"].includes(transferData.type)
      && merged.find((e) => !e.disabled && JSON.stringify(e.system.transferData) === JSON.stringify(transferData));
    if (!into) {
      merged.push(effect);
      continue;
    }
    into.name = effectName(item);
    into.img = item.img;
    into.system.scriptData.push(...scriptData);
    if (changes.length) into.system.changes = [...(into.system.changes ?? []), ...changes];
    if (into.flags[MODULE].automation !== effect.flags[MODULE].automation) into.flags[MODULE].automation += `, ${effect.flags[MODULE].automation}`;
    if (into.system.scriptData.some((s) => /effect\.specifier/.test(library[s.script.slice(8, 24)]))) problems.push(`${into.flags[MODULE].automation} on ${item.name}: a script reads the effect's name, so give these rules one effect`);
  }
  return merged;
}

// The Conditions of the Inflict trait, one effect each, as the premium modules build them. A Flamer counts as Inflict (On Fire)
function inflictEffects(item, burns) {
  const traits = Array.isArray(item.system.traits) ? item.system.traits : [];
  const rating = (name) => traits.find((t) => t.name === name)?.rating ?? "";
  const conditions = rating("inflict").split(",").filter((text) => text.trim()).map(parseCondition);
  if (conditions.includes(null)) problems.push(`${item.name}: unknown condition in Inflict (${rating("inflict")})`);
  if (burns && traits.some((t) => t.name === "flamer") && !conditions.some((c) => c.id === "onfire")) conditions.push(parseCondition("On Fire"));

  // Damage effects follow damage. A weapon that deals none, such as a Webber, offers its Condition on a hit
  const { base, dice, ed } = item.system.damage ?? {};
  const type = item.type === "weapon" && !base && !dice && !ed?.base && !ed?.dice ? "target" : "damage";
  return conditions.map((c, index) => ({
    _id: hash(`${item._id}.Inflict.${index}`),
    name: c.name,
    img: `${ICONS}/${c.id}.svg`,
    type: "base",
    // The system drops the number of a Condition that an effect applies. The filter runs just before that, and what it returns replaces the effect
    system: { transferData: { type, documentType: "Actor", ...(c.value && { filter: `if (args.documentName == "Actor") return args.addCondition("${c.id}", {"${SYSTEM}": {value: ${c.value}}}).then(() => true);` }) }, scriptData: [] },
    disabled: false,
    transfer: true,
    statuses: [c.id],
    flags: { [MODULE]: { automation: "Inflict" } },
  }));
}

function automate(item, owner, folder, keyPrefix) {
  const kept = (item.effects ?? []).filter((e) => !e.flags?.[MODULE]?.automation);
  const text = plain(`${item.system?.description ?? ""} ${item.system?.effect ?? ""}`);
  const name = simple(item.name);
  const made = [];

  for (const rule of Object.values(rules)) {
    if (!matches(rule, item, owner, folder, name, text)) continue;
    rule.used++;
    if (rule.set) merge(item.system, structuredClone(rule.set));
    if (rule.mortal) merge(item.system, { damage: { enabled: true, otherDamage: { mortal: rule.mortal, wounds: "0", shock: "0" } } });
    const groups = rule.text ? text.match(new RegExp(rule.text, "i")) : null;
    list(rule.effects).forEach((def, index) => {
      made.push(buildEffect(def, item, rule.key, index, groups));
      if (includesOwner(def)) made.push(buildEffect(def, item, rule.key, index, groups, true));
    });
  }
  ruinCost(item, name, text, made);
  printedDamage(item, name, text);

  // Fear and Terror battlecries carry the Test their text asks for
  const fear = (item.type === "ability" || /^Fearsome|^Horrifying/.test(item.name)) && text.match(/DN ?(\d+) (Fear|Terror) Test/i);
  if (fear) {
    item.system.test = { self: false, dn: Number(fear[1]), type: "resolve", specification: fear[2].toLowerCase() };
    fearTests++;
  }

  const before = item.effects ?? [];
  // Plague Weapons that are Flamers poison instead of burning
  const burns = name !== "vomitryx" && !owner?.items.some((i) => i.name === "Plague Weapons");
  const merged = [...mergeEffects(made, item), ...inflictEffects(item, burns)];
  item.effects = [...kept, ...merged.map((e) => ({ ...e, _key: `${keyPrefix}.${e._id}` }))];
  if (!before.length && !item.effects.length) return 0;
  return merged.length;
}

let fearTests = 0;
let effects = 0;
let written = 0;
const module = JSON.parse(await readFile(join(root, "module.json"), "utf8"));
for (const pack of module.packs) {
  const dir = join(root, "src", "packs", pack.name);
  const folders = {};
  for (const file of (await readdir(dir)).filter((f) => f.startsWith("_Folder_"))) {
    const folder = yaml.load(await readFile(join(dir, file), "utf8"));
    folders[folder._id] = folder;
  }
  const topFolder = (id) => (folders[id]?.folder ? topFolder(folders[id].folder) : (folders[id]?.name ?? ""));
  for (const file of (await readdir(dir)).filter((f) => f.endsWith(".yml") && !f.startsWith("_Folder_"))) {
    const path = join(dir, file);
    const source = await readFile(path, "utf8");
    const doc = yaml.load(source);
    if (pack.type === "Item") effects += automate(doc, null, topFolder(doc.folder), `!items.effects!${doc._id}`);
    else for (const item of doc.items ?? []) effects += automate(item, doc, topFolder(doc.folder), `!actors.items.effects!${doc._id}.${item._id}`);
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

if (damagePowers.length) console.log("powers given damage:", [...new Set(damagePowers)].join(", "));
console.log(`${effects} effects from ${Object.keys(rules).length} rules and ${entries.length} scripts, ${fearTests} Fear or Terror tests; ${written} sources changed`);
if (process.argv.includes("--list")) for (const r of Object.values(rules)) console.log(`${String(r.used).padStart(4)}  ${r.key}`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n  - ${problems.join("\n  - ")}`);
  process.exit(1);
}
