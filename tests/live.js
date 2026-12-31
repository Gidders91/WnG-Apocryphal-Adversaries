// The same check as "npm run report", but in Foundry: loads every Threat and prepares each of its tests, first
// as the dialog opens and then with each option ticked. A printed Threat fires the weapons of every vehicle.
// It also looks for pictures that do not exist. It rolls nothing, saves nothing and opens no window.
//
//   1. npm run report      writes tests/expected.json, the numbers to compare with
//   2. In a test world, target a token that is not a Threat's own, and run in the browser console:
//      await (await import("/modules/wng-apocryphal-adversaries/tests/live.js")).default()
const MODULE = "wng-apocryphal-adversaries";
const STATISTICS = ["defence", "resilience", "resolve", "conviction", "passiveAwareness"];

// Every number in the dialog's fields that is not a number
const broken = (fields, path = "") => Object.entries(fields ?? {}).flatMap(([key, value]) =>
  value && typeof value === "object" ? broken(value, `${path}${key}.`) : Number.isNaN(value) ? [path + key] : []);

// Every picture of an entry: its own, its token's, and those of its items and effects
const pictures = ({ img, prototypeToken, items = [], effects = [] }) =>
  [img, prototypeToken?.texture?.src, ...[...items, ...effects].flatMap(pictures)].filter(Boolean);

// "only" limits the check to Threats with that text in their name
export default async function check(only = "") {
  const expected = await (await fetch(`/modules/${MODULE}/tests/expected.json`)).json();
  const problems = new Set();
  const found = {}; // the pictures already looked for
  let where = "loading";
  const report = (text) => problems.add(`${where}: ${text}`);

  // The system catches most script errors and writes them to the console
  const { error } = console;
  console.error = (...args) => { report(args.map((a) => a?.message ?? a).filter((a) => typeof a === "string").join(" ").slice(0, 300)); error(...args); };
  const rejected = (event) => report(event.reason?.message ?? event.reason);
  window.addEventListener("unhandledrejection", rejected);

  try {
    for (const [name, count] of Object.entries(expected.packs)) {
      const pack = game.packs.get(`${MODULE}.${name}`);
      where = name;
      const documents = await pack.getDocuments();
      if (documents.length !== count) report(`${documents.length} of ${count} loaded`);
      for (const document of documents) {
        where = document.name;
        if (!document.name.includes(only)) continue;
        for (const [, id] of JSON.stringify(document.toObject()).matchAll(/\[Script\.(\w{16})\]/g)) {
          if (!game.wng.config.effectScripts[id]) report(`script ${id} does not exist`);
        }
        for (const path of new Set(pictures(document.toObject()))) {
          found[path] ??= (await fetch(foundry.utils.getRoute(path), { method: "HEAD" })).ok;
          if (!found[path]) report(`picture ${path} does not exist`);
        }
        if (document.type === "threat") await checkThreat(document, expected.threats[document.id]);
        if (document.type === "vehicle") await checkVehicle(document, expected.vehicles[document.id]);
      }
    }
  } finally {
    console.error = error;
    window.removeEventListener("unhandledrejection", rejected);
  }
  console.log(problems.size ? [...problems].join("\n") : "No problems found");
  return [...problems];

  function compare(found, numbers) {
    for (const [key, value] of Object.entries(found)) if (value !== numbers[key]) report(`${key} is ${value}, expected ${numbers[key]}`);
  }

  async function checkThreat(actor, numbers) {
    compare(Object.fromEntries(STATISTICS.map((key) => [key, actor.system.combat[key].total])), numbers);
    const determination = numbers.determination + numbers.tierDice * game.settings.get("wrath-and-glory", "tier");
    await checkTests(actor, actor.name, [
      ["Determination", () => actor.setupGenericTest("determination"), ({ fields }) => compare({ dice: fields.pool }, { dice: determination })],
      ["Fear", () => actor.setupGenericTest("fear")],
      ["Corruption", () => actor.setupGenericTest("corruption")],
      ...actor.itemTypes.weapon.map((i) => [i.name, () => actor.setupWeaponTest(i)]),
      ...actor.itemTypes.psychicPower.map((i) => [i.name, () => actor.setupPowerTest(i)]),
    ]);
  }

  async function checkVehicle(document, numbers) {
    const crew = await document.collection.getDocument(expected.crew);
    const vehicle = document.clone({}, { keepId: true });
    vehicle.system.complement.list.push({ type: "pilot", document: crew });
    vehicle.system.computeDerived(); // again, now that it has a pilot

    const { combat, mnvr } = vehicle.system;
    compare({ defence: combat.defence.total, resilience: combat.resilience.total, wounds: combat.wounds.max, speed: combat.speed, fly: combat.fly, mnvr }, numbers);
    for (const s of vehicle.getScripts("dialog", (s) => !s.options?.targeter)) report(`"${s.Label}" is on the vehicle, so whoever fires is never offered it`);

    if (vehicle.itemTypes.weapon.length !== Object.keys(numbers.weapons).length) report(`${vehicle.itemTypes.weapon.length} weapons`);
    const printed = (weapon) => ({ fields }) => {
      const { short, medium, long, melee } = weapon.system.range;
      compare({ pool: fields.pool, damage: fields.damage, ed: fields.ed.value, ap: fields.ap.value, salvo: weapon.system.salvo ?? 0, short, medium, long, melee }, numbers.weapons[weapon.id]);
    };
    // The target's size, Toughness and the like change the profile, so compare it without one
    await checkTests(crew, vehicle.name, vehicle.itemTypes.weapon.flatMap((weapon) => [
      [`${weapon.name} without a target`, () => crew.setupWeaponTest(weapon, { skipTargets: true }), printed(weapon)],
      [weapon.name, () => crew.setupWeaponTest(weapon)],
    ]));
  }

  function checkFields({ fields, weapon }) {
    for (const field of broken(fields)) report(`${field} is not a number`);
    if (weapon && fields.difficulty < 1) report(`the DN is ${fields.difficulty}`);
  }

  // Each test is its name, how to open it, and what to check in the dialog as it opens
  async function checkTests(actor, title, tests) {
    // Stop where the system would open the dialog, and hand it over instead
    actor._setupTest = async (Dialog, Test, data, context, options) => {
      const setup = await Dialog.setupData(data, actor, context, options);
      return new Dialog(setup.data, setup.fields, setup.context);
    };
    for (const [name, open, verify] of tests) {
      where = `${title}, ${name}`;
      try {
        const dialog = await open();
        await dialog._prepareContext({});
        checkFields(dialog);
        verify?.(dialog);

        const offered = dialog.data.scripts.flatMap((s, index) => (s.isHidden || s.isActive ? [] : [index]));
        for (const index of offered) {
          where = `${title}, ${name}, ${dialog.data.scripts[index].Label}`;
          dialog.selectedScripts = [index];
          await dialog._prepareContext({});
          checkFields(dialog);
        }
      } catch (problem) {
        report(problem.message);
      }
    }
  }
}
