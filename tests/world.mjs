// A small stand-in for Foundry and the W&G system: enough for every script to run, not a copy of either.
// "log" collects what the scripts did, such as damage dealt or Ruin gained.
import { library } from "./packs.mjs";

export let log = [];
export const clearLog = () => (log = []);

const ATTRIBUTES = ["strength", "toughness", "agility", "initiative", "willpower", "intellect", "fellowship"];
const SKILLS = {
  athletics: "strength", awareness: "intellect", ballisticSkill: "agility", cunning: "fellowship", deception: "fellowship", insight: "fellowship",
  intimidation: "willpower", investigation: "intellect", leadership: "willpower", medicae: "intellect", persuasion: "fellowship", pilot: "agility",
  psychicMastery: "willpower", scholar: "intellect", stealth: "agility", survival: "willpower", tech: "intellect", weaponSkill: "initiative",
};
const DICE = [1, 3, 5, 6, 6].map((result, index) => ({ result, isWrath: index === 0, value: 0, img: "wrath-6" }));

const value = (total) => ({ total, bonus: 0, rating: total, base: 0 });
const fill = (keys, make) => Object.fromEntries(keys.map((key) => [key, make()]));
const notNumber = (n) => typeof n === "number" && Number.isNaN(n);
const collection = (list) => Object.assign([...list], { contents: list, getName: (name) => list.find((i) => i.name === name), has: (id) => list.some((i) => i.id === id) });

class Roll {
  constructor(formula) {
    this.formula = String(formula);
    if (/undefined|NaN|null/.test(this.formula)) throw new Error(`bad formula: ${formula}`);
  }
  async evaluate() {
    this.total = 3;
    this.dice = [{ results: [{ result: 6, value: 2 }] }];
    return this;
  }
  async roll() { return this.evaluate(); }
  async toMessage() { log.push(`roll ${this.formula}`); }
}

export const token = (actor) => ({
  actor, name: actor.name, x: 0, y: 0, center: { x: 0, y: 0 },
  document: { name: actor.name, uuid: `Token.${actor.name}`, id: actor.id, disposition: actor.side, actor, x: 0, y: 0, getFlag() {} },
});

export function createActor(name, { type = "threat", keywords = [], side = 1 } = {}) {
  const say = (text) => log.push(`${name} ${text}`);
  const actor = {
    name, type, side, isOwner: true, id: name, uuid: `Actor.${name}`, flags: {}, statuses: new Set(),
    items: collection([]), effects: collection([]), appliedEffects: [],
    itemTypes: { weapon: [], armour: [], talent: [], ability: [], keyword: keywords.map((k) => ({ name: k, system: { group: "" } })) },
    system: {
      attributes: fill(ATTRIBUTES, () => value(5)),
      skills: Object.fromEntries(Object.entries(SKILLS).map(([skill, attribute]) => [skill, { ...value(6), rating: 1, attribute }])),
      combat: {
        wounds: { value: 4, max: 10, bonus: 0 }, shock: { value: 2, max: 5, bonus: 0 },
        resolve: value(4), conviction: value(5), defence: value(3), determination: value(5), passiveAwareness: value(3),
        resilience: { ...value(9), armour: 3, invulnerable: false }, speed: 6, fly: 0, stealth: 0, size: "average",
      },
      mob: { value: 0 }, resources: { ruin: 1 }, advances: { tier: 3, rank: 1 },
    },
    get mob() { return this.system.mob.value; },
    get isMob() { return this.system.mob.value > 0; },
    keywords: new Set(keywords),
    hasKeyword: (wanted) => [wanted].flat().some((k) => actor.keywords.has(k)),
    sharesKeywordGroup: () => true,
    sameSideAs: (other) => other?.side === side,
    getActiveTokens: () => [token(actor)],
    getScripts: () => [],
    hasCondition: (id) => (actor.statuses.has(id) ? { name: id, async delete() { say(`loses ${id}`); }, system: { condition: {} } } : null),
    async addCondition(id, flags) { say(`gains ${id}${flags ? ` ${JSON.stringify(flags)}` : ""}`); },
    async removeCondition(id) { say(`loses ${id}`); },
    async applyDamage(damage, options) {
      if (typeof damage !== "number" || notNumber(damage) || Object.values(options ?? {}).some(notNumber)) throw new Error("damage is not a number");
      say(`takes ${damage} damage ${JSON.stringify(options)}`);
      return { wounds: options?.mortal || damage, breakdown: [], message: "" };
    },
    async applyHealing(amounts, options) {
      if (!options) throw new Error("applyHealing needs a second argument");
      if (type === "vehicle") throw new Error("applyHealing does not work on vehicles");
      say(`heals ${JSON.stringify(amounts)}`);
    },
    async applyEffect({ effects = [], effectData = [] }) {
      const applied = effects.concat(effectData);
      if (applied.some((e) => !e)) throw new Error("applied an effect that does not exist");
      say(`gets ${applied.map((e) => e.name)}`);
    },
    async addEffectItems(uuid) {
      if (!uuid) throw new Error("no uuid for the item to add");
      say(`gets item ${uuid}`);
    },
    async update(changes) { say(`update ${JSON.stringify(changes)}`); },
    async createEmbeddedDocuments(kind, data) { say(`creates ${data.map((d) => d.name)}`); return data; },
    async deleteEmbeddedDocuments() {},
    async spend() { return true; },
    async setFlag() {}, getFlag() {},
    async setupGenericTest(kind) { say(`tests ${kind}`); return { result: { isSuccess: false } }; },
    async setupSkillTest(skill) { say(`tests ${JSON.stringify(skill)}`); return { result: { isSuccess: true } }; },
    async setupAttributeTest(attribute) { say(`tests ${JSON.stringify(attribute)}`); return { result: { isSuccess: false } }; },
  };
  return actor;
}

export function createTraits(list) {
  const traits = list.map((t) => (typeof t === "string" ? { name: t } : { ...t }));
  return {
    list: traits,
    has: (name) => traits.find((t) => t.name === name),
    add(more) {
      for (const trait of more) {
        const existing = traits.find((t) => t.name === trait.name);
        if (existing) existing.rating = Number(existing.rating || 0) + Number(trait.rating);
        else traits.push(trait);
      }
    },
  };
}

export function createWeapon(kind, name = "Weapon", traitList = []) {
  const profile = () => ({ base: 2, bonus: 0 });
  const traits = createTraits(traitList);
  const weapon = {
    name, type: "weapon", isMelee: kind === "melee", isRanged: kind === "ranged", equipped: true,
    system: {
      traits, isMelee: kind === "melee", isRanged: kind === "ranged", isEquipped: true, category: kind, salvo: 2,
      attack: { base: 0, bonus: 0 }, damage: { base: 8, bonus: 0, ed: profile(), ap: { base: -1, bonus: 0 } },
      range: kind === "melee" ? { melee: 1 } : { short: 12, medium: 24, long: 36 },
    },
    get traitList() { return Object.fromEntries(traits.list.map((t) => [t.name, t])); },
    hasKeyword: () => true, damageEffects: [],
  };
  weapon._source = { system: { traits: { list: structuredClone(traits.list) } } };
  return weapon;
}

// A dialog runs its scripts before it adds the weapon's damage, ED and AP, so those start at 0
export const createFields = (changes = {}) => ({
  pool: 8, difficulty: 3, wrath: 1, icons: 0, damage: 0, ed: { value: 0, dice: "" }, ap: { value: 0, dice: "" },
  damageDice: { values: { ones: 0, twos: 0, threes: 0, fours: 1, fives: 1, sixes: 2 }, addValue: 0 },
  range: "medium", distance: 5, aim: false, charging: false, salvo: "", calledShot: { size: "" }, ignoreShock: false, ...changes,
});

// An attacker and a target, made so that as many rules as possible apply. "kind" is the test being made
export function createWorld(kind) {
  const chaos = ["DAEMON", "TZEENTCH", "DEATH GUARD", "CHAOS", "DAEMONKIN"];
  const source = createActor("Source", { keywords: ["ORK", "GOFF", "T’AU SEPT", ...chaos] });
  const attacker = createActor("Attacker", { keywords: ["ORK", "GOFF", "BEAST SNAGGA", "VEHICLE", "T’AU SEPT", ...chaos] });
  const target = createActor("Target", { type: kind === "vehicle" ? "vehicle" : "agent", keywords: ["PSYKER", "MONSTER", "IMPERIUM", "T’AU SEPT", ...chaos], side: 2 });
  source.system.mob.value = 10;
  source.itemTypes.talent = [];
  if (kind === "vehicle") {
    // As in the system, vehicles have no Tier, Mob or Resolve
    delete target.system.advances;
    delete target.system.mob;
    delete target.system.combat.resolve;
  }
  if (kind === "skill") target.statuses.add("fear");
  else if (kind !== "attribute") {
    attacker.statuses.add("wounded").add("all-out-attack");
    target.statuses.add("halfCover");
  }
  const weapon = {
    melee: () => createWeapon("melee", "Pulse Rifle Choppa", ["brutal", { name: "unwieldy", rating: 1 }]),
    ranged: () => createWeapon("ranged", "Pulse Rifle Shotgun (Executioner Shell)", [{ name: "blast", rating: "2d3" }, "spread"]),
  }[kind === "vehicle" ? "ranged" : kind]?.();
  const power = kind === "power" ? { name: "Smite", type: "psychicPower", system: { discipline: "Universal", traits: createTraits([]) } } : undefined;
  return { source, attacker, target, weapon, power };
}

// Foundry's globals, as seen by the scripts in that world
export function installFoundry({ source, attacker, target }) {
  const near = [attacker, target, source].map(token);
  const dialog = { async wait() { return "ok"; }, async confirm() { return true; }, async prompt() { return 1; } };
  const entries = [{ name: "KRIEG", type: "keyword", folder: "f", system: { group: "REGIMENT" } }, { name: "Pyromaniacs", type: "talent", folder: "f" }]
    .map((entry) => ({ ...entry, uuid: `uuid.${entry.name}`, toObject: () => entry }));
  Object.assign(globalThis, {
    Roll,
    foundry: {
      utils: {
        deepClone: structuredClone, mergeObject: Object.assign, randomID: () => "x".repeat(16), setProperty() {},
        isEmpty: (o) => !Object.keys(o ?? {}).length, getProperty: (o, path) => path.split(".").reduce((at, key) => at?.[key], o),
      },
      applications: { api: { Dialog: dialog, DialogV2: dialog } },
    },
    ui: { notifications: { info: (m) => log.push(`note ${m}`), warn: (m) => log.push(`warn ${m}`), error(m) { throw new Error(m); } } },
    Hooks: { on() {}, once: (hook, callback) => { Promise.resolve().then(() => callback({}, {}, {})); } },
    ChatMessage: { getSpeaker: () => ({}), async create(data) { log.push(`chat ${String(data.content).slice(0, 80)}`); } },
    Item: { implementation: { async create(data) { log.push(`creates ${data.name}`); } } },
    ItemDialog: { async create(list) { return list.slice(0, 1); } },
    ValueDialog: { async create() { return 1; } },
    CONST: { TOKEN_DISPOSITIONS: {} },
    CONFIG: {},
    warhammer: { apps: { SocketHandlers: { register() {}, async call(name) { log.push(`socket ${name}`); } } }, utility: {} },
    canvas: {
      grid: { size: 100, distance: 1, measurePath: () => ({ distance: 3 }) },
      tokens: { placeables: near, controlled: [near[0]] },
      scene: {
        uuid: "Scene.x", tokens: near.map((t) => t.document), getFlag: () => 2,
        async setFlag(scope, key, flag) { if (notNumber(flag)) throw new Error("flag is not a number"); },
      },
    },
    fromUuid: async () => target,
    fromUuidSync: () => target,
    game: {
      user: { id: "u", isGM: true, isUniqueGM: true, targets: new Set([token(target)]) },
      users: { activeGM: { isSelf: true } },
      combat: { id: "c", round: 3, turn: 1, combatant: { actor: source }, combatants: [{ actor: source }, { actor: target }] },
      settings: { get: (scope, key) => ({ tier: 3, ruin: 4 })[key] ?? 0 },
      wng: {
        config: {},
        RuinGloryCounter: { changeCounter(n, counter) { if (typeof n !== "number" || notNumber(n)) throw new Error("Ruin is not a number"); log.push(`${counter} ${n}`); } },
      },
      // In W&G 8.3.0 this throws. Scripts use RuinGloryCounter
      counter: { ruin: 3, glory: 2, async change() { throw new Error("game.counter.change does not work"); } },
      messages: { get: () => ({ system: { damage: { result: { ed: 4 } }, test: {} } }) },
      packs: { get: () => ({ folders: { getName: () => ({ id: "f" }) }, index: { getName: (name) => ({ uuid: `uuid.${name}` }), filter: (test) => entries.filter(test) }, getIndex: async () => entries }) },
      items: collection([]), actors: collection([]), i18n: { localize: (x) => x, format: (x) => x },
    },
  });
}

// Every flag a dialog option can leave on a test, so that what depends on it runs as well
const flags = Object.fromEntries(Object.values(library).flatMap((c) => [...c.matchAll(/context\.flags\.(\w+)/g)]).map(([, flag]) => [flag, true]));

// What the system hands to a script, by its trigger
export function createArgs(trigger, kind, { source, attacker, target, weapon, power }) {
  const item = weapon ?? power;
  const modifiers = Object.fromEntries(["damage", "ed", "ap", "wounds", "mortal", "shock", "resilience"].map((key) => [key, []]));
  const test = {
    actor: attacker, item, weapon, power, targetTokens: [token(target)], determination: kind === "determination", data: {},
    testData: { edit: { pool: 0, icons: 0, wrath: 0 }, salvo: "", shifted: {} },
    context: { flags: { ...flags, painTokens: ["Tormentor's Majesty"] }, targets: [], multi: kind === "melee" ? 2 : 0, rollClass: kind === "melee" ? "ResolveTest" : "WeaponTest" },
    result: {
      dice: structuredClone(DICE), allDice: DICE, shifted: [1], range: "short", charging: true, aim: true, dn: 3, success: 3, isSuccess: true,
      isWrathCritical: true, isWrathComplication: true, text: {}, blast: 0, EDBonus: 2, potency: {},
    },
    async edit(changes) { log.push(`edit ${JSON.stringify(changes)}`); },
    async rollDamage() {}, async sendToChat() {},
  };
  const damageRoll = { result: { dice: DICE, ed: 4, total: 12, rolledValue: 5 }, damageData: { dice: structuredClone(DICE) }, source: {}, context: {} };

  if (trigger === "dialog") {
    const [skill, attribute] = {
      melee: ["weaponSkill", "initiative"], ranged: ["ballisticSkill", "agility"], vehicle: ["ballisticSkill", "agility"], power: ["psychicMastery", "willpower"],
      skill: ["stealth", "agility"], intimidation: ["intimidation", "willpower"], awareness: ["awareness", "intellect"], pilot: ["pilot", "agility"],
      attribute: [undefined, "willpower"], strength: [undefined, "strength"],
    }[kind] ?? [];
    const is = (name) => kind === name;
    return {
      actor: attacker, target, targets: [token(target)], weapon, power, skill, attribute, flags: {}, data: { item },
      fields: createFields({ charging: true, range: is("ranged") ? "short" : "medium" }), initialFields: createFields(),
      context: { multi: is("melee") || is("ranged") ? 2 : 0, flags: {}, message: "m", resolve: is("resolve"), conviction: is("conviction"), determination: is("determination") },
      // The system's own "tier" fails against vehicles, so this does too
      get tier() { return target.system.advances.tier; },
    };
  }
  if (/computeDamage/i.test(trigger)) return { damage: {}, roll: damageRoll, test, modifiers };
  if (/(take|apply)Damage/i.test(trigger)) {
    return {
      actor: target, test, damageRoll, modifiers, damage: 12, ap: 1, wounds: 12, shock: 1, mortal: 1, updateObj: {},
      resilience: { total: 9, armour: 3 }, allowDetermination: true, mortalDetermination: false,
      report: { breakdown: [], wounds: 3, determination: { testData: { wounds: 2 }, result: { success: 4, dice: DICE, wounds: 1, shock: 1 } } },
    };
  }
  if (trigger === "targeted") return { test };
  if (/^(preR|r)oll|shiftDice/.test(trigger)) return test;
  if (/prepareOwnedItem/.test(trigger)) return { item: item ?? { type: "gear", system: {} } };
  if (/Combat|Round|Turn/.test(trigger)) return { combat: { combatant: { actor: source }, combatants: [{ actor: source }, { actor: target }], round: 3, turn: 1 }, combatant: { actor: source }, update: { turn: 1 }, options: { direction: 1 } };
  return { data: {}, options: {}, user: "u" };
}

// "this" inside a script
export function createContext(effect, item, actor, source, { label, script: code } = {}) {
  const own = {
    name: effect.name, flags: effect.flags ?? {}, item, actor, sourceActor: source, sourceItem: item,
    specifier: effect.name.match(/[[(](.*?)[\])]/)?.[1] ?? "", system: { transferData: {}, scriptData: effect.system.scriptData, condition: {} },
    sourceTest: { result: { EDBonus: 2, potency: {}, potencyValue: 1 }, actor: source },
    toObject: () => structuredClone(effect),
    async delete() { log.push("effect ends"); }, async update(changes) { log.push(`effect update ${JSON.stringify(changes)}`); }, async setFlag() {}, async unsetFlag() {}, getFlag() {}, updateSource() {},
  };
  // A real actor carries other effects too. A script that forgets this once blocked all damage near a Death Guard Threat
  actor.allApplicableEffects = function* () {
    yield { name: "Some Other Effect", sourceActor: undefined, system: {}, flags: {}, statuses: new Set() };
    yield { name: "Another Effect", sourceActor: source, system: {}, flags: {}, statuses: new Set() };
    yield own;
  };
  actor.getScripts = (trigger) => effect.system.scriptData.filter((s) => s.trigger === trigger).map((s) => ({ label: s.label, effect: own }));
  const say = (text) => {
    if (/undefined|NaN|\[object/.test(text)) throw new Error(`bad text: ${text}`);
    log.push(text);
  };
  const script = { label, script: code, actor, effect: own, message: say, notification: say, getChatData: () => ({}), async dialog() { return true; }, async roll() { return 3; } };
  return { actor, item, effect: own, script };
}
